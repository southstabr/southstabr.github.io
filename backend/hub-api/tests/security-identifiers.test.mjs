import test from "node:test";
import assert from "node:assert/strict";
import { loginAttemptKey } from "../modules/security-identifiers.mjs";
test("login rate-limit key is deterministic and does not expose identity data", () => {
  const first = loginAttemptKey("Sample.User", "203.0.113.5");
  assert.equal(first, loginAttemptKey("sample.user", "203.0.113.5"));
  assert.notEqual(first, loginAttemptKey("sample.user", "203.0.113.6"));
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.ok(!first.includes("Sample"));
});
