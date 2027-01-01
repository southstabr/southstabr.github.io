import test from "node:test";
import assert from "node:assert/strict";
import { SESSION_COOKIE_NAME, readSessionCookie, buildSessionCookie, clearSessionCookie } from "../modules/session-cookie.mjs";

const token = "A".repeat(43);

test("session cookie is HttpOnly, Secure, partitioned and persistent",()=>{
  const cookie=buildSessionCookie(token,34560000);
  assert.match(cookie,new RegExp("^"+SESSION_COOKIE_NAME+"="));
  for(const flag of ["Path=/","Max-Age=34560000","Secure","HttpOnly","SameSite=None","Partitioned"]) assert.ok(cookie.includes(flag));
});

test("cookie reader extracts only a valid opaque token",()=>{
  assert.equal(readSessionCookie("other=value; "+SESSION_COOKIE_NAME+"="+token),token);
  assert.equal(readSessionCookie(SESSION_COOKIE_NAME+"=not-a-token"),null);
  assert.equal(readSessionCookie("other="+token),null);
  assert.equal(readSessionCookie(null),null);
});

test("logout cookie expires the partitioned session",()=>{
  const cookie=clearSessionCookie();
  assert.ok(cookie.includes("Max-Age=0"));
  assert.ok(cookie.includes("HttpOnly"));
  assert.ok(cookie.includes("Partitioned"));
});
