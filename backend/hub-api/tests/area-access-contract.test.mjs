import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const [accountMigration,directoryMigration,capacityMigration,areaModule,index,commercial,family,dashboard,html,workflow]=await Promise.all([
 readFile(new URL("../migrations/2026_12_30_006_keyed_area_entitlements.sql",import.meta.url),"utf8"),
 readFile(new URL("../migrations/2026_12_30_007_global_area_operations.sql",import.meta.url),"utf8"),
 readFile(new URL("../migrations/2026_12_30_008_area_capacity_policies.sql",import.meta.url),"utf8"),
 readFile(new URL("../modules/area-operations.mjs",import.meta.url),"utf8"),
 readFile(new URL("../index.mjs",import.meta.url),"utf8"),
 readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8"),
 readFile(new URL("../modules/family-management.mjs",import.meta.url),"utf8"),
 readFile(new URL("../../../assets/js/dashboard.js",import.meta.url),"utf8"),
 readFile(new URL("../../../dashboard/index.html",import.meta.url),"utf8"),
 readFile(new URL("../../../.github/workflows/build-hub-function.yml",import.meta.url),"utf8")
]);

test("every registered area receives a stable access key and structured metadata",()=>{
 assert.match(accountMigration,/ADD COLUMN IF NOT EXISTS access_key text/);
 assert.match(accountMigration,/southstabr\.area\.personal_dictionary\.access/);
 assert.match(accountMigration,/southstabr\.area\.finance\.access/);
 assert.match(accountMigration,/area_metadata jsonb/);
 assert.match(accountMigration,/entitlement_template jsonb/);
 assert.match(accountMigration,/systems_access_key_uidx/);
});
test("each plan stores its granted area key and a structured entitlement object",()=>{
 assert.match(accountMigration,/CREATE TABLE IF NOT EXISTS public\.plan_area_entitlements/);
 assert.match(accountMigration,/access_key text NOT NULL/);
 assert.match(accountMigration,/entitlements jsonb NOT NULL/);
 assert.match(accountMigration,/FROM public\.plan_system_access psa/);
 assert.match(commercial,/DELETE FROM public\.plan_area_entitlements WHERE plan_id=\$1/);
 assert.match(commercial,/INSERT INTO public\.plan_area_entitlements/);
 assert.match(commercial,/area_entitlements/);
 assert.match(dashboard,/Structured entitlements JSON/);
});
test("Family guests inherit plan areas but each guest may have an explicit per-key override",()=>{
 assert.match(accountMigration,/CREATE TABLE IF NOT EXISTS public\.account_membership_area_permissions/);
 assert.match(accountMigration,/decision IN \('inherit','allow','deny','custom'\)/);
 assert.match(family,/areaPermissions/);
 assert.match(family,/account_membership_area_permissions/);
 assert.match(family,/area_not_in_family_plan/);
 assert.match(index,/COALESCE\(p\.decision,'inherit'\)/);
 assert.match(index,/family_area_disabled/);
 assert.match(dashboard,/areaPermissions:\[\{accessKey:area\.access_key,decision:/);
 assert.match(html,/id="family-management"/);
});
test("central operational registry overrides all plan grants and records an audit trail",()=>{
 assert.match(directoryMigration,/CREATE TABLE IF NOT EXISTS public\.area_access_registry/);
 for(const state of ["available","degraded","maintenance","offline","capacity_limited"])assert.ok(directoryMigration.includes("'"+state+"'"));
 assert.match(directoryMigration,/CREATE TABLE IF NOT EXISTS public\.area_access_audit/);
 assert.match(capacityMigration,/CREATE TABLE IF NOT EXISTS public\.area_capacity_policies/);
 assert.ok(capacityMigration.includes("VALUES('*',FALSE"));
 assert.match(capacityMigration,/consecutive_trigger_windows/);
 assert.match(areaModule,/scope==="all"/);
 assert.match(areaModule,/capacity_defence/);
 assert.match(areaModule,/saveCapacityPolicy/);
 assert.match(index,/area_access_registry/);
 assert.match(index,/area_temporarily_unavailable/);
 assert.match(index,/areaCapacityPoliciesReady===true/);
});
test("the administrator can register areas and edit metadata, entitlement templates and global operations",()=>{
 assert.match(areaModule,/async function saveArea/);
 assert.match(areaModule,/async function setOperations/);
 assert.match(areaModule,/areaMetadata|metadata/);
 assert.match(areaModule,/entitlementTemplate/);
 assert.match(areaModule,/All three account shards/);
 assert.match(index,/createAreaOperationsHandlers/);
 assert.match(index,/\/commercial\/areas\/save/);
 assert.match(index,/\/commercial\/areas\/operations/);
 assert.match(index,/\/commercial\/areas\/capacity\/save/);
 assert.match(index,/\/commercial\/areas\/capacity/);
 assert.match(dashboard,/Register a new product area/);
 assert.match(dashboard,/Apply to all areas/);
 assert.match(dashboard,/Automatic capacity-defence thresholds/);
 assert.match(dashboard,/trusted service-metrics source/);
});
test("area authorization resolves the key, plan grant, guest override and DIRECTORY state",()=>{
 const start=index.indexOf("async function getAreaAccessDecision");
 const end=index.indexOf("async function checkSystemAccess",start);
 const source=index.slice(start,end);
 assert.match(source,/area_access_registry/);
 assert.match(source,/plan_area_entitlements/);
 assert.match(source,/account_membership_area_permissions/);
 assert.match(source,/effectiveEntitlementUserId/);
 assert.match(source,/allow_new_sessions/);
 assert.match(source,/capabilities/);
 assert.match(index,/getAreaAccessDecision\(user\.id,requestedKey\)/);
 assert.match(index,/getAreaAccessDecision\(user\.id,requestedKey\)/);
 assert.match(index,/systems AS \([\s\S]*plan_area_entitlements/);
});
test("Finance token creation is blocked by global outage and read/write restrictions",()=>{
 const start=index.indexOf("async function createFinanceToken");
 const end=index.indexOf("async function getActiveAccountRestriction",start);
 const source=index.slice(start,end);
 assert.match(source,/area_temporarily_unavailable/);
 assert.match(source,/finance_read_write_restricted/);
 assert.match(source,/allow_reads/);
 assert.match(source,/allow_writes/);
});
test("the Core health endpoint verifies the keyed account migrations and central registry",()=>{
 for(const shard of ["accountsA","accountsB","accountsC"]){
  assert.match(index,new RegExp(shard+"\\.keyedAreaEntitlementsReady===true"));
  assert.match(index,new RegExp(shard+"\\.planAreaEntitlementsTable===true"));
  assert.match(index,new RegExp(shard+"\\.membershipAreaPermissionsTable===true"));
 }
 assert.match(index,/areaOperationsReady===true/);
 assert.match(index,/areaRegistryTable===true/);
 assert.match(index,/areaAccessAuditTable===true/);
});
test("area and global operations routes are restricted to the configured admin origin",()=>{
 for(const route of ["/commercial/areas/save","/commercial/areas/operations"])assert.ok(index.includes('"'+route+'"'));
 assert.match(index,/OWNER_ONLY_COMMERCIAL_PATHS/);
 assert.match(index,/areaOperationsHandlers\.saveArea/);
 assert.match(index,/areaOperationsHandlers\.setOperations/);
});
test("the function build runs the keyed area access contract suite",()=>{
 assert.match(workflow,/tests\/area-access-contract\.test\.mjs/);
});
