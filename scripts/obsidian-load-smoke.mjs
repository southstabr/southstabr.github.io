const endpoints = [
  {
    name: "Obsidian D1 #7 identity health",
    url: "https://southstabr-core-ingress.southstabr-api.workers.dev/health",
    expectedStatus: 200,
    validate(response, body) {
      return response.ok && body.service === "obsidian-core" &&
        body.scope === "d1_identity_and_session_ingress" &&
        body.ok === true && body.providers?.accounts === "ready" &&
        body.providers?.legacyCoreRoutes === "migration_pending";
    }
  },
  {
    name: "Obsidian D1 #7 public plans",
    url: "https://southstabr-core-ingress.southstabr-api.workers.dev/plans",
    expectedStatus: 200,
    validate(response, body) {
      return response.ok && Array.isArray(body.plans);
    }
  },
  {
    name: "Obsidian unauthenticated identity",
    url: "https://southstabr-core-ingress.southstabr-api.workers.dev/auth/me",
    expectedStatus: 401,
    validate(response) {
      return response.status === 401;
    }
  },
  {
    name: "Finance D1 health",
    url: "https://southstabr-finance-ingress.southstabr-api.workers.dev/health",
    expectedStatus: 200,
    validate(response, body) {
      return response.ok && body.ok === true && body.database === "connected";
    }
  }
];

const concurrencyLevels = [1, 2, 4];
const samplesPerLevel = 6;
const requestTimeoutMs = 10000;

function percentile(sorted, fraction) {
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
}

async function requestSample(endpoint) {
  const start = performance.now();
  try {
    const response = await fetch(endpoint.url, {
      method: "GET",
      cache: "no-store",
      headers: { "Cache-Control": "no-store" },
      signal: AbortSignal.timeout(requestTimeoutMs)
    });
    const elapsed = performance.now() - start;
    const raw = await response.text();
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; }
    catch { return { elapsed, status: response.status, ok: false, error: "invalid_json" }; }
    return {
      elapsed,
      status: response.status,
      ok: response.status === endpoint.expectedStatus && endpoint.validate(response, body)
    };
  } catch (error) {
    return {
      elapsed: performance.now() - start,
      status: 0,
      ok: false,
      error: error?.name || "request_error"
    };
  }
}

const results = [];
for (const endpoint of endpoints) {
  const warmup = await requestSample(endpoint);
  if (!warmup.ok) throw new Error(endpoint.name + " warm-up failed with HTTP " + warmup.status);

  for (const concurrency of concurrencyLevels) {
    const samples = [];
    const stageStart = performance.now();
    for (let offset = 0; offset < samplesPerLevel; offset += concurrency) {
      const count = Math.min(concurrency, samplesPerLevel - offset);
      const batch = await Promise.all(Array.from({ length: count }, () => requestSample(endpoint)));
      samples.push(...batch);
    }
    const durationMs = performance.now() - stageStart;
    const latencies = samples.map(sample => sample.elapsed).sort((a, b) => a - b);
    const statusCounts = {};
    for (const sample of samples) statusCounts[sample.status] = (statusCounts[sample.status] || 0) + 1;
    const successful = samples.filter(sample => sample.ok).length;
    results.push({
      endpoint: endpoint.name,
      concurrency,
      requests: samples.length,
      successful,
      errors: samples.length - successful,
      statusCounts,
      p50Ms: Number(percentile(latencies, 0.50)?.toFixed(2)),
      p95Ms: Number(percentile(latencies, 0.95)?.toFixed(2)),
      p99Ms: Number(percentile(latencies, 0.99)?.toFixed(2)),
      requestsPerSecond: Number((samples.length / (durationMs / 1000)).toFixed(2))
    });
  }
}

console.log("SOUTHSTABR_D1_READ_ONLY_LOAD_SMOKE", JSON.stringify({
  startedAt: new Date().toISOString(),
  concurrencyLevels,
  samplesPerLevel,
  maximumConcurrentRequests: Math.max(...concurrencyLevels),
  totalSampleRequests: results.reduce((sum, row) => sum + row.requests, 0) + endpoints.length,
  mode: "GET-only; no account, payment or product data writes; bounded manual production probe",
  results
}, null, 2));

const failures = results.filter(result => result.errors > 0);
if (failures.length) {
  throw new Error("Read-only load smoke detected request failures: " + JSON.stringify(failures));
}
