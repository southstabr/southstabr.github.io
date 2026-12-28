const endpoints = [
  {
    name: "HUB health",
    url: "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/health",
    expectedStatus: 200
  },
  {
    name: "HUB public plans",
    url: "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/plans",
    expectedStatus: 200
  },
  {
    name: "HUB unauthenticated session",
    url: "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/auth/me",
    expectedStatus: 401
  },
  {
    name: "Finance Worker health",
    url: "https://finance-api.southstabr-api.workers.dev/health",
    expectedStatus: 200
  }
];

const concurrencyLevels = [1, 5, 10, 20];
const samplesPerLevel = 20;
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
    const body = await response.text();
    const validBody = endpoint.name !== "HUB public plans" ||
      (response.ok && Array.isArray(JSON.parse(body).plans));
    return {
      elapsed,
      status: response.status,
      ok: response.status === endpoint.expectedStatus && validBody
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

console.log("SOUTHSTABR_READ_ONLY_LOAD_SMOKE", JSON.stringify({
  startedAt: new Date().toISOString(),
  concurrencyLevels,
  samplesPerLevel,
  maximumConcurrentRequests: Math.max(...concurrencyLevels),
  mode: "read-only; no account, payment or product data writes",
  results
}, null, 2));

const failures = results.filter(result => result.errors > 0);
if (failures.length) {
  throw new Error("Read-only load smoke detected request failures: " + JSON.stringify(failures));
}
