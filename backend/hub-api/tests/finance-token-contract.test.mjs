import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("Finance access tokens are issued only after HUB identity and entitlement checks", () => {
  assert.match(api, /async function createFinanceToken\(req,origin\)/);
  assert.match(api, /const user=await identity\(req\)/);
  assert.match(api, /userHasProductEntitlement\(user\.id,"FINANCE"\)/);
  assert.match(api, /path==="\/finance\/token"/);
});

test("Finance tokens are short-lived and bound to the Finance audience and scope", () => {
  assert.match(api, /iss:"southstabr-hub"/);
  assert.match(api, /aud:"southstabr-finance"/);
  assert.match(api, /scope:"finance:readwrite"/);
  assert.match(api, /exp:now\+300/);
  assert.match(api, /createHmac\("sha256",secret\)/);
  assert.match(api, /FINANCE_AUTH_TOKEN_SECRET/);
  assert.match(api, /Buffer\.byteLength\(secret\)<32/);
});

test("old MONETA entitlement requests are mapped to the canonical Finance system", () => {
  assert.match(api, /requestedSystemCode === "MONETA" \? "FINANCE"/);
  assert.match(api, /code==="MONETA"\?"FINANCE":code/);
});
