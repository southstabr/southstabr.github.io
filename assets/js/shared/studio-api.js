export const STUDIO_API_BASE = "https://southstabr-studio-ingress.southstabr-api.workers.dev";
const ACCESS_PATH = "/access/check";

export class StudioRequestError extends Error {
  constructor(message, status, code, data = {}) {
    super(message);
    this.name = "StudioRequestError";
    this.status = status;
    this.code = code;
    this.data = data && typeof data === "object" ? data : {};
  }
}

function signal(type) {
  try { window.dispatchEvent(new CustomEvent(type)); } catch {}
}

export async function studioRequest(path, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  if (path !== ACCESS_PATH || method !== "POST") {
    throw new StudioRequestError("Studio only exposes its registered membership-check operation.", 405, "studio_route_not_allowed");
  }
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 20000);
  signal("southstar:request-pending");
  try {
    let response;
    try {
      response = await fetch(STUDIO_API_BASE + ACCESS_PATH, {
        ...options,
        method,
        headers,
        credentials: "include",
        cache: "no-store",
        signal: options.signal || controller.signal
      });
    } catch (error) {
      if (timedOut) throw new StudioRequestError("Studio access verification timed out. Retry after the connection recovers.", 0, "request_timeout");
      if (error?.name === "AbortError") throw new StudioRequestError("Studio access verification was cancelled.", 0, "request_aborted");
      throw new StudioRequestError("Studio could not reach the central access service.", 0, "network_unavailable");
    }
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      const code = data.error || "studio_request_failed";
      const message = data.message || "Studio could not verify Personal Dictionary access.";
      throw new StudioRequestError(message, response.status, code, data);
    }
    if (typeof data.authorized !== "boolean") {
      throw new StudioRequestError("Obsidian returned an invalid Studio access decision.", 502, "invalid_access_decision", data);
    }
    signal("southstar:auth-verified");
    return data;
  } finally {
    window.clearTimeout(timer);
    signal("southstar:request-settled");
  }
}

if (typeof window !== "undefined") {
  window.SouthstabrStudioAPI = Object.freeze({
    request: studioRequest,
    baseUrl: STUDIO_API_BASE
  });
}
