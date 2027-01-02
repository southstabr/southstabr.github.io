const GLOBAL_SCOPES = new Set([
  "global",
  "identity_and_authorization_gateway",
  "identity_and_data"
]);

export function isGlobalAvailabilityResponse(response, data = {}) {
  // Capacity refusals are always operation-scoped. Even an old response
  // carrying an unavailable header must not turn HTTP 429 into a full-page gate.
  if (response?.status !== 503) return false;
  const scope = String(
    data?.availability?.scope ||
    response?.headers?.get?.("x-southstabr-availability-scope") ||
    ""
  );
  const bodyUnavailable = data?.availability?.status === "unavailable";
  const headerUnavailable = response?.headers?.get?.("x-southstabr-availability") === "unavailable";
  return (bodyUnavailable || headerUnavailable) && GLOBAL_SCOPES.has(scope);
}
