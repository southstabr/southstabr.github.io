import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("Finance tokens are issued only after HUB identity and entitlement checks", () => {
  assert.match(api, /async function createFinanceToken\(req,origin\)/);
  assert.match(api, /const user=await identity\(req\)/);
  assert.match(api, /userHasProductEntitlement\(user\.id,"FINANCE"\)/);
  assert.match(api, /path==="\/finance\/token"/);
});

test("Finance access tokens are opaque, random, hashed at rest and expire in five minutes", () => {
  assert.match(api, /const token=randomBytes\(32\)\.toString\("base64url"\)/);
  assert.match(api, /INSERT INTO public\.finance_access_tokens\(token_hash,user_id,session_id,scope,expires_at\)/);
  assert.match(api, /digest\(token\)/);
  assert.match(api, /Date\.now\(\)\+5\*60\*1000/);
  assert.match(api, /scope:"finance:readwrite"/);
});

test("Worker token verification rechecks the session and current Finance entitlement", () => {
  assert.match(api, /async function verifyFinanceToken\(req,origin\)/);
  assert.match(api, /JOIN public\.sessions s ON s\.id=f\.session_id AND s\.user_id=f\.user_id/);
  assert.match(api, /s\.revoked_at IS NULL/);
  assert.match(api, /s\.expires_at>NOW\(\)/);
  assert.match(api, /userHasProductEntitlement\(row\.user_id,"FINANCE"\)/);
  assert.match(api, /path==="\/finance\/token\/verify"/);
});

test("logout immediately revokes short-lived Finance access tokens for the session", () => {
  assert.match(api, /DELETE FROM public\.finance_access_tokens WHERE session_id=\$1/);
  assert.match(api, /UPDATE public\.sessions SET revoked_at=NOW\(\) WHERE id=\$1/);
});

test("old MONETA entitlement requests are mapped to the canonical Finance system", () => {
  assert.match(api, /requestedSystemCode === "MONETA" \? "FINANCE"/);
  assert.match(api, /code==="MONETA"\?"FINANCE":code/);
});
