import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const sharedHubClient = await readFile(new URL("../../../assets/js/shared/core-api.js", import.meta.url), "utf8");

test("health checks ACCOUNTS A, ACCOUNTS B and DIRECTORY independently", () => {
  assert.match(api, /accountPools\.A\.query\("SELECT current_database\(\) AS database_name/);
  assert.match(api, /accountPools\.B\.query\("SELECT current_database\(\) AS database_name/);
  assert.match(api, /to_regprocedure\('public\.subscription_has_valid_entitlement\(uuid\)'\)/g);
  assert.match(api, /directoryPool\.query\("SELECT current_database\(\) AS database_name/);
  assert.match(api, /activeShards===2/);
  assert.match(api, /accountsA,accountsB,directory/);
  assert.match(api, /databases:\{accountsA,accountsB,directory\}/);
});

test("health requires both account shards and the directory to be ready", () => {
  assert.match(api, /accountsA\.state==="connected"/);
  assert.match(api, /accountsA\.plansTableExists===true/);
  assert.match(api, /accountsA\.entitlementFunctionExists===true/);
  assert.match(api, /accountsB\.state==="connected"/);
  assert.match(api, /accountsB\.plansTableExists===true/);
  assert.match(api, /accountsB\.entitlementFunctionExists===true/);
  assert.match(api, /directory\.state==="connected"/);
  assert.match(api, /directory\.activeShards===2/);
  assert.match(api, /ok\?200:503,origin/);
});

test("Core API no longer stores Finance or Personal Dictionary workspaces in Neon", () => {
  assert.doesNotMatch(api, /contentPool|CONTENT_DATABASE_URL|content_documents|content_document_revisions/);
  assert.doesNotMatch(api, /\/content\/(?:moneta|dictionary)/);
});

test("successful sign-in and sign-out notify other tabs to lock account-bound products", () => {
  assert.match(sharedHubClient, /function publishSessionChange\(\)/);
  assert.match(sharedHubClient, /southstar\.auth-event\.v1/);
  assert.match(sharedHubClient, /new BroadcastChannel\("southstar-auth"\)/);
  assert.match(sharedHubClient, /path==="\/auth\/login"\|\|path==="\/auth\/logout"/);
});
