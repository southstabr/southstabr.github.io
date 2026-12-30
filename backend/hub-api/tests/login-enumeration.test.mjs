import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("login runs a scrypt verification even when the username is absent",()=>{
  assert.match(source,/DUMMY_PASSWORD_HASH/);
  assert.match(source,/passwordMatches\(password,user\?\.password_hash \|\| DUMMY_PASSWORD_HASH\)/);
  assert.match(source,/timingSafeEqual/);
});

test("login rate-limit state is returned by its upsert without a second SELECT",()=>{
  const start=source.indexOf("async function loginRateLimitState(key)");
  const end=source.indexOf("\nasync function recordLoginFailure",start);
  const fn=source.slice(start,end);
  assert.equal((fn.match(/pool\.query\(/g)||[]).length,1);
  assert.match(fn,/ON CONFLICT\(attempt_key\) DO UPDATE/);
  assert.match(fn,/RETURNING failures,blocked_until/);
  assert.doesNotMatch(fn,/SELECT failures,blocked_until/);
});
test("successful login selects the account type returned to the client",()=>{
  const start=source.indexOf("async function login(req, origin)");
  const end=source.indexOf("\\nasync function createRecoveryCode",start);
  const fn=source.slice(start,end);
  assert.match(fn,/SELECT id,username,password_hash,role,status,account_type FROM public\\.users/);
  assert.match(fn,/accountType:user\\.account_type/);
});
