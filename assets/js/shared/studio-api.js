import { coreRequest, CORE_API_BASE } from "./core-api.js?v=southstabr-core-api-v19";

export const STUDIO_API_BASE = CORE_API_BASE;
const ACCESS_PATH = "/access/check";

export async function studioRequest(path, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  if (path !== ACCESS_PATH || method !== "POST") {
    throw new TypeError("Studio only exposes its registered membership-check operation.");
  }
  return coreRequest(ACCESS_PATH, {
    ...options,
    method: "POST",
    credentials: "include",
    cache: "no-store"
  });
}

if (typeof window !== "undefined") {
  window.SouthstabrStudioAPI = Object.freeze({
    request: studioRequest,
    baseUrl: STUDIO_API_BASE
  });
}
