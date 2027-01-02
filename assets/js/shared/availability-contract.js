const GLOBAL_SCOPES = new Set([
  "global",
  "identity_and_authorization_gateway",
  "identity_and_data"
]);

const GLOBAL_FAILURE_CODES = new Set([
  "AUTHORIZATION_UNAVAILABLE",
  "DECISION_TIMEOUT",
  "COORDINATOR_TIMEOUT",
  "COORDINATOR_UNAVAILABLE",
  "COORDINATOR_TRANSPORT_FAILED",
  "DURABLE_OBJECT_DAILY_ROW_LIMIT_REACHED",
  "ACCOUNT_SESSION_PROVIDER_UNAVAILABLE",
  "central_gateway_unavailable",
  "authorization_unavailable",
  "decision_timeout",
  "coordinator_timeout",
  "coordinator_unavailable"
]);

export function isGlobalAvailabilityResponse(response, data = {}) {
  const code = String(data?.error || data?.reason || "");
  const scope = String(
    data?.availability?.scope ||
    response?.headers?.get?.("x-southstabr-availability-scope") ||
    ""
  );
  const explicitUnavailable = data?.availability?.status === "unavailable" ||
    response?.headers?.get?.("x-southstabr-availability") === "unavailable";
  if (explicitUnavailable && GLOBAL_SCOPES.has(scope)) return true;
  // Backward compatibility is limited to known global failures on 503.
  // HTTP 429 and resource-local provider errors never imply a global outage.
  return response?.status === 503 && GLOBAL_FAILURE_CODES.has(code);
}
