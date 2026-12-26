import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const migrationSource = await readFile(new URL("../migrations/2026_12_26_001_plan_catalogue.sql", import.meta.url), "utf8");
const registrationSource = await readFile(new URL("../../../assets/js/register/plans.js", import.meta.url), "utf8");
const renewalSource = await readFile(new URL("../../../assets/js/renewal.js", import.meta.url), "utf8");
const dashboardSource = await readFile(new URL("../../../assets/js/dashboard.js", import.meta.url), "utf8");

const catalogue = [
  ["essential-monthly", 1500, 4, 4, 0, 0],
  ["start-monthly", 2500, 10, 10, 0, 0],
  ["professional-monthly", 4000, 30, 30, 0, 0],
  ["family-essential-monthly", 4500, 35, 30, 5, 1],
  ["family-advanced-monthly", 5000, 35, 30, 5, 2],
  ["family-ultimate-monthly", 6500, 35, 30, 5, 5]
];

test("the migration defines exactly the six intended membership tiers and current prices", () => {
  assert.equal(catalogue.length, 6);
  for (const [code, price] of catalogue) {
    assert.ok(migrationSource.includes(code), "missing plan: " + code);
    assert.ok(migrationSource.includes(String(price)), "missing price for: " + code);
  }
  assert.match(migrationSource, /price_cents=1500/);
  assert.match(migrationSource, /price_cents=2500/);
  assert.match(migrationSource, /professional-monthly.*4000/);
  assert.match(migrationSource, /price_cents=4500/);
  assert.match(migrationSource, /price_cents=5000/);
  assert.match(migrationSource, /price_cents=6500/);
});

test("the migration stores area and guest limits as database-backed plan features", () => {
  assert.match(migrationSource, /areas\.total_limit/);
  assert.match(migrationSource, /areas\.individual_limit/);
  assert.match(migrationSource, /areas\.family_exclusive_limit/);
  assert.match(migrationSource, /family\.extra_guest_accounts/);
  assert.match(migrationSource, /family_seats=1/);
  assert.match(migrationSource, /family_seats=2/);
  assert.match(migrationSource, /family_seats=5/);
});

test("the public plan endpoint reads the feature catalogue from PostgreSQL", () => {
  assert.match(indexSource, /public\.plan_feature_values/);
  assert.match(indexSource, /jsonb_object_agg\(f\.feature_code,f\.feature_value\)/);
  assert.match(indexSource, /return json\(\{ plans: result\.rows \}/);
});

test("registration, renewal and the dashboard consume plan entitlements from the API", () => {
  assert.match(registrationSource, /plan\.features/);
  assert.match(registrationSource, /areas\.total_limit/);
  assert.match(renewalSource, /plan\.features/);
  assert.match(renewalSource, /areas\.total_limit/);
  assert.match(dashboardSource, /subscription\.features/);
  assert.match(dashboardSource, /current_plan_price_cents/);
});
