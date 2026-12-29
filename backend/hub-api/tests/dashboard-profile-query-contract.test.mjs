import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
const start=api.indexOf("async function me(req, origin) {");
const end=api.indexOf("\nasync function trackAccess(req, origin) {",start);
const me=api.slice(start,end);

test("dashboard profile aggregates subscription, access, systems, pending checkout and activity in one Neon round-trip",()=>{
  assert.ok(start>=0&&end>start);
  assert.equal((me.match(/pool\.query\(/g)||[]).length,1);
  assert.doesNotMatch(me,/preferred_language|preferred_theme|preferredLanguage|preferredTheme/);
  for(const contract of [
    "WITH owner AS",
    "subscription_row AS",
    "active_access AS",
    "systems AS",
    "pending_row AS",
    "activity_rows AS",
    "public.subscription_has_valid_entitlement",
    "public.account_memberships",
    "public.audit_log",
    "COALESCE((SELECT jsonb_agg"
  ])assert.ok(me.includes(contract),"Missing dashboard aggregate contract: "+contract);
});

test("dashboard aggregation still requires a verified session and does not cache account-private data",()=>{
  assert.match(me,/const token = sessionToken\(req\)/);
  assert.match(me,/const user = await identity\(req\)/);
  assert.match(me,/if \(!user\) return token\s+\? json\(\{error:"session_expired"/);
  assert.match(me,/: json\(\{error:"unauthorized"/);
  assert.match(api,/function json\([\s\S]*?"Cache-Control": "no-store"/);
});
