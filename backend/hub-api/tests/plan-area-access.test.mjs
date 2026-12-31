import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const migration=await readFile(new URL("../migrations/2026_12_30_003_two_area_plan_access.sql",import.meta.url),"utf8");
const keyedMigration=await readFile(new URL("../migrations/2026_12_30_006_keyed_area_entitlements.sql",import.meta.url),"utf8");
const renameAccountsMigration=await readFile(new URL("../migrations/2026_12_31_001_personal_dictionary_system_code_accounts.sql",import.meta.url),"utf8");
const renameDirectoryMigration=await readFile(new URL("../migrations/2026_12_31_002_personal_dictionary_system_code_directory.sql",import.meta.url),"utf8");
const operationsMigration=await readFile(new URL("../migrations/2026_12_30_007_global_area_operations.sql",import.meta.url),"utf8");
const capacityMigration=await readFile(new URL("../migrations/2026_12_30_008_area_capacity_policies.sql",import.meta.url),"utf8");
const stripeMigration=await readFile(new URL("../migrations/2026_12_30_005_stripe_plan_catalogue.sql",import.meta.url),"utf8");
const socialMigration=await readFile(new URL("../migrations/2026_12_30_004_social_friend_entitlement.sql",import.meta.url),"utf8");
const commercial=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
const dashboard=await readFile(new URL("../../../assets/js/dashboard.js",import.meta.url),"utf8");
const index=await readFile(new URL("../index.mjs",import.meta.url),"utf8");

test("all plans grant only Personal Dictionary and Finance until the administrator selects more areas",()=>{
 for(const code of ["essential-monthly","plus-monthly","premium-monthly","family-premium-monthly","family-advanced-monthly","family-ultimate-monthly"])assert.ok(migration.includes(code));
 assert.match(migration,/areas\.total_limit',2/);
 assert.match(migration,/areas\.individual_limit',2/);
 assert.match(migration,/areas\.family_exclusive_limit',0/);
});
test("administrator chooses active product areas rather than a stale hard-coded area quota",()=>{
 assert.match(commercial,/includedSystems/);
 assert.match(commercial,/DELETE FROM public\.plan_system_access WHERE plan_id=\$1/);
 assert.match(commercial,/INSERT INTO public\.plan_system_access/);
 assert.match(commercial,/const areasLimit=includedSystems\.length/);
 assert.match(commercial,/systemCatalog:/);
 assert.match(dashboard,/Area access keys included in this plan/);
 assert.match(dashboard,/includedRows\.filter\(item=>item\.input\.checked\)/);
});

test("current plans map to the verified active one-time Stripe prices",()=>{
 for(const code of ["essential-monthly","plus-monthly","premium-monthly","family-premium-monthly","family-advanced-monthly"])assert.match(stripeMigration,new RegExp(code));
 assert.match(stripeMigration,/prod_VtUsNhqXnqXZNx/);
 assert.match(stripeMigration,/price_1UsPdvRjnjJqSnyYz3toWhsq/);
 assert.match(stripeMigration,/price_1UsPdyRjnjJqSnyYbqS6DA0L/);
 assert.match(stripeMigration,/price_1UriNtRjnjJqSnyYTeC45XLZ/);
 assert.match(stripeMigration,/price_1UriOiRjnjJqSnyYGZ6PJ3tm/);
});
test("friendship feature is included for Plus and Premium only",()=>{
 assert.match(socialMigration, /'essential-monthly',FALSE/);
 assert.match(socialMigration, /'plus-monthly',TRUE/);
 assert.match(socialMigration, /'premium-monthly',TRUE/);
 assert.match(socialMigration, /'family-premium-monthly',FALSE/);
 assert.match(socialMigration, /'family-advanced-monthly',FALSE/);
});
test("keyed access migration gives Personal Dictionary and Finance stable access keys",()=>{
 assert.match(keyedMigration,/southstabr\.area\.personal_dictionary\.access/);
 assert.match(keyedMigration,/southstabr\.area\.finance\.access/);
 assert.match(keyedMigration,/plan_area_entitlements/);
 assert.match(keyedMigration,/account_membership_area_permissions/);
 assert.ok(renameAccountsMigration.includes("SET code='PERSONAL_DICTIONARY'"));
 assert.ok(renameAccountsMigration.includes("southstabr.area.personal_dictionary.access"));
 assert.ok(renameDirectoryMigration.includes("SET system_code='PERSONAL_DICTIONARY'"));
 assert.ok(renameDirectoryMigration.includes("southstabr.area.personal_dictionary.access"));
});
test("operational states and global capacity policies are stored centrally and disabled by default",()=>{
 for(const state of ["available","degraded","maintenance","offline","capacity_limited"])assert.ok(operationsMigration.includes("'"+state+"'"));
 assert.match(operationsMigration,/area_access_registry/);
 assert.match(operationsMigration,/area_access_audit/);
 assert.ok(capacityMigration.includes("scope_key='*'"));
 assert.ok(capacityMigration.includes("VALUES('*',FALSE"));
 assert.match(capacityMigration,/consecutive_trigger_windows/);
 assert.match(capacityMigration,/consecutive_recovery_windows/);
});
test("public plan catalogue exposes the live product area list",()=>{
 assert.match(index,/AS system_codes/);
});
