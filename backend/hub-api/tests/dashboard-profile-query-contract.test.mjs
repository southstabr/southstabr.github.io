import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
const start=api.indexOf("async function me(req, origin) {");
const end=api.indexOf("\nasync function trackAccess(req, origin) {",start);
const me=api.slice(start,end);
test("dashboard profile aggregates membership, access, Family context, charges and activity in one query",()=>{
 assert.ok(start>=0&&end>start);
 assert.equal((me.match(/pool\.query\(/g)||[]).length,1);
 assert.doesNotMatch(me,/preferred_language|preferred_theme|preferredLanguage|preferredTheme/);
 for(const contract of ["WITH owner AS","subscription_row AS","active_access AS","systems AS","pending_row AS","activity_rows AS","account_row AS","account_type","public.account_profiles","public_profile_id","account_warnings","account_charges","public.subscription_has_valid_entitlement","public.account_memberships","public.audit_log"])assert.ok(me.includes(contract),"Missing dashboard aggregate contract: "+contract);
 assert.match(me,/profile:\{/);
 assert.match(me,/publicId:profileRow\.public_profile_id/);
 assert.match(me,/account:\{/);
 assert.match(me,/guestCount/);
 assert.match(me,/pendingChargeCount/);
});
test("dashboard aggregation requires a verified session and keeps private responses uncached",()=>{
 assert.match(me,/const token = sessionToken\(req\)/);
 assert.match(me,/const user = await identity\(req\)/);
 assert.match(me,/error:"session_expired"/);
 assert.match(me,/error:"unauthorized"/);
 assert.match(api,/function json\([\s\S]*?"Cache-Control": "no-store"/);
});

const dashboard=await readFile(new URL("../../../assets/js/dashboard.js",import.meta.url),"utf8");
test("Dashboard marks account storage complete only when all account integrity constraints are verified",()=>{
 for(const marker of ["accountIntegrityMigration===true","familyMembershipRequired===true","guestPermissionsConstrained===true"])assert.ok(dashboard.includes(marker),"Missing dashboard health requirement: "+marker);
});
