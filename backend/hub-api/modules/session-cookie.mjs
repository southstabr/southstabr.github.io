export const SESSION_COOKIE_NAME = "__Host-southstar_hub_session";

export function readSessionCookie(cookieHeader) {
  if (typeof cookieHeader !== "string" || !cookieHeader) return null;
  for (const segment of cookieHeader.split(";")) {
    const separator = segment.indexOf("=");
    if (separator < 0) continue;
    const name = segment.slice(0,separator).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    const value = segment.slice(separator+1).trim();
    return /^[A-Za-z0-9_-]{40,100}$/.test(value) ? value : null;
  }
  return null;
}

export function buildSessionCookie(token, maxAgeSeconds) {
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(String(token)) || !Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 1) {
    throw new TypeError("A valid opaque session token and positive lifetime are required.");
  }
  return SESSION_COOKIE_NAME+"="+token+"; Path=/; Max-Age="+maxAgeSeconds+"; Secure; HttpOnly; SameSite=None; Partitioned";
}

export function clearSessionCookie() {
  return SESSION_COOKIE_NAME+"=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=None; Partitioned";
}
