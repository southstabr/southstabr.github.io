import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const renewalSource = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
const migrationSource = await readFile(new URL("../migrations/2026_12_25_003_subscription_grants.sql", import.meta.url), "utf8");

test("one database entitlement rule recognises paid payments and live non-revoked grants", () => {
  assert.match(migrationSource, /CREATE OR REPLACE FUNCTION public\.subscription_has_valid_entitlement/);
  assert.match(migrationSource, /pay\.status = 'approved'/);
  assert.match(migrationSource, /grant_record\.revoked_at IS NULL/);
  assert.match(migrationSource, /grant_record\.starts_at <= NOW\(\)/);
  assert.match(migrationSource, /grant_record\.ends_at > NOW\(\)/);
});

test("complimentary grants never masquerade as provider payments", () => {
  assert.match(migrationSource, /CREATE TABLE IF NOT EXISTS public\.subscription_grants/);
  assert.match(migrationSource, /UNIQUE \(subscription_id\)/);
  assert.doesNotMatch(migrationSource, /INSERT INTO public\.payments/);
});

test("all Core product access and profile queries use the shared entitlement rule", () => {
  const calls = [...indexSource.matchAll(/subscription_has_valid_entitlement\(sub\.id\)/g)].length;
  assert.ok(calls >= 4, "all protected product and profile queries must use the shared entitlement rule");
  const featureQueries = [...indexSource.matchAll(/jsonb_object_agg\(f\.feature_code,f\.feature_value\)/g)].length;
  assert.equal(featureQueries, 3, "plans, authenticated profiles and product access must expose the database-backed feature catalogue");
  assert.equal([...indexSource.matchAll(/f\.product_code IN \('CORE','HUB'\)/g)].length, 3, "all feature readers accept canonical Core and legacy HUB during migration");
  assert.match(indexSource, /entitlements:decision\.entitlements/);
  assert.match(indexSource, /features:decision\.features/);
  assert.match(indexSource, /async function getAreaAccessDecision/);
  assert.match(indexSource, /plan_area_entitlements/);
  assert.match(indexSource, /area_access_registry/);
  assert.match(indexSource, /AS current_plan_price_cents/);
});

test("renewal blocks while a valid complimentary or paid entitlement remains active", () => {
  assert.match(renewalSource, /subscription_has_valid_entitlement\(sub\.id\)/);
  assert.doesNotMatch(renewalSource, /EXISTS \(SELECT 1 FROM public\.payments pay WHERE pay\.subscription_id=sub\.id AND pay\.status='approved'\)/);
});

test("the account profile identifies an active complimentary grant for its dashboard copy", () => {
  assert.match(indexSource, /grant_record\.grant_type/);
  assert.match(indexSource, /grant_record\.ends_at AS grant_ends_at/);
});


test("a complimentary grant can expose entitled systems without requiring a payment join", () => {
  const systemsQuery = indexSource.match(/systems AS \([\s\S]*?GROUP BY s\.code,s\.name/);
  assert.ok(systemsQuery);
  assert.doesNotMatch(systemsQuery[0], /JOIN public\.payments/);
  assert.match(systemsQuery[0], /subscription_has_valid_entitlement\(sub\.id\)/);
});
