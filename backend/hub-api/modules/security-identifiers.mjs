import { createHash } from "node:crypto";

export function loginAttemptKey(username, address) {
  const normalized = String(username || "").trim().toLowerCase();
  const client = String(address || "unknown").trim().slice(0, 100);
  return createHash("sha256").update(normalized + "\0" + client).digest("hex");
}

export function deviceIdentityKey(value) {
  const identifier=String(value||"").trim().toLowerCase();
  if(!/^[a-f0-9]{64}$/.test(identifier))return null;
  return createHash("sha256").update("device:"+identifier).digest("hex");
}
