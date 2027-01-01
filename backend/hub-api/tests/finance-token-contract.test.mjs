import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("Finance tokens are issued only after HUB identity and entitlement checks", () => {
  assert.match(api, /async function createFinanceToken\(req,origin\)/);
  assert.match(api, /const user=await identity\(req\)/);
  assert.match(api, /getAreaAccessDecision\(user\.id,requestedKey\)/);
  assert.match(api, /requestedKey!=="southstabr\.area\.finance\.access"/);
  assert.match(api, /body=await bodyOf\(req\)/);
  assert.match(api, /financeDecision\.operations\?\.policy\?\.allow_reads/);
  assert.match(api, /financeDecision\.operations\?\.policy\?\.allow_writes/);
  assert.match(api, /path==="\/finance\/token"/);
});

test("Finance access tokens are short-lived HS256 JWTs signed only by the HUB", () => {
  assert.match(api, /const AUTH_TOKEN_SECRET = process\.env\.AUTH_TOKEN_SECRET/);
  assert.match(api, /FINANCE_TOKEN_LIFETIME_SECONDS = 120/);
  assert.match(api, /createHmac\("sha256",AUTH_TOKEN_SECRET\)/);
  assert.match(api, /iss:"southstabr-hub",aud:"southstabr-finance"/);
  assert.match(api, /scope:"finance:readwrite",area_access_key:requestedKey/);
  assert.match(api, /const tokenAreaKey=claims\.area_access_key\|\|"southstabr\.area\.finance\.access"/);
  assert.match(api, /tokenAreaKey!=="southstabr\.area\.finance\.access"/);
  assert.match(api, /sid:user\.session_id/);
  assert.doesNotMatch(api, /INSERT INTO public\.finance_access_tokens\(token_hash,user_id,session_id,scope,expires_at\)/);
  assert.doesNotMatch(api, /INSERT INTO public\.finance_token_directory\(token_hash,user_id,shard_id,expires_at\)/);
});

test("legacy opaque Finance tokens remain verifiable during the transition window", () => {
  assert.match(api, /async function verifyFinanceToken\(req,origin\)/);
  assert.match(api, /JOIN public\.sessions s ON s\.id=f\.session_id AND s\.user_id=f\.user_id/);
  assert.match(api, /s\.revoked_at IS NULL/);
  assert.match(api, /s\.expires_at>NOW\(\)/);
  assert.match(api, /getAreaAccessDecision\(row\.user_id,"southstabr\.area\.finance\.access"\)/);
  assert.match(api, /if\(!unavailable\)[\s\S]*DELETE FROM public\.finance_access_tokens/);
  assert.match(api, /path==="\/finance\/token\/verify"/);
});

test("Finance temporary outages block new tokens without deleting an existing paid entitlement",()=>{
 assert.match(api,/error:unavailable\?"area_temporarily_unavailable"/);
 assert.match(api,/finance_read_write_restricted/);
 assert.match(api,/reason:"area_temporarily_unavailable"/);
 assert.match(api,/if\(!unavailable\)[\s\S]*finance_access_tokens/);
 assert.match(api,/family_area_disabled/);
});
test("Finance outages deny requests without revoking the paid area entitlement",()=>{
 assert.match(api,/error:unavailable\?"area_temporarily_unavailable"/);
 assert.match(api,/finance_read_write_restricted/);
 assert.match(api,/reason:"area_temporarily_unavailable"/);
 assert.match(api,/familyDisabled\?financeDecision\.reason/);
});
test("logout immediately revokes the session and clears the directory routing cache", () => {
  assert.match(api, /UPDATE public\.sessions SET revoked_at=NOW\(\) WHERE id=\$1/);
  assert.match(api, /UPDATE public\.session_directory SET revoked_at=NOW\(\) WHERE token_hash=\$1/);
  assert.match(api, /forgetDirectorySession\(token\)/);
});

test("DIRECTORY session routing is reused briefly while ACCOUNTS still verifies every identity", () => {
  assert.match(api, /DIRECTORY_SESSION_CACHE_TTL_MS = 10_000/);
  assert.match(api, /SELECT sd\.user_id,sd\.shard_id,sd\.expires_at FROM public\.session_directory sd JOIN public\.account_directory ad ON ad\.user_id=sd\.user_id AND ad\.account_status='active'/);
  assert.match(api, /return \{shardId:cached\.shardId,userId:cached\.userId,reservationId:null\}/);
  assert.match(api, /WHERE s\.token_hash=\$1 AND s\.user_id=\$2 AND s\.revoked_at IS NULL/);
  assert.match(api, /u\.status='active'/);
});

test("authenticated session renewal avoids frequent writes while maintaining the long-lived rolling window", () => {
  assert.match(api, /expires_at<NOW\(\)\+INTERVAL '30 days'/);
  assert.match(api, /const SESSION_DAYS = 400;/);
});

test("old MONETA entitlement requests are mapped to the canonical Finance system", () => {
  assert.match(api, /identifier\.toUpperCase\(\)==="MONETA"\?"FINANCE"/);
  assert.match(api, /code==="MONETA"\?"FINANCE":code/);
});
