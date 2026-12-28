import { createHash } from "node:crypto";

export function loginAttemptKey(username, address) {
  const normalized = String(username || "").trim().toLowerCase();
  const client = String(address || "unknown").trim().slice(0, 100);
  return createHash("sha256").update(normalized + "\0" + client).digest("hex");
}
