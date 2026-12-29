import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const migrationSource = await readFile(new URL("../migrations/2026_12_28_001_stripe_essential_gate.sql", import.meta.url), "utf8");
const areaMigrationSource = await readFile(new URL("../migrations/2026_12_29_001_reduce_plan_area_limits.sql", import.meta.url), "utf8");
const registrationSource = await readFile(new URL("../../../assets/js/register/plans.js", import.meta.url), "utf8");
const backendRegistrationSource = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const renewalSource = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
const registrationHtml = await readFile(new URL("../../../register/index.html", import.meta.url), "utf8");
test("the five current plans are retained and only Essential is purchasable", () => {
  for (const code of ["essential-monthly","plus-monthly","premium-monthly","family-premium-monthly","family-advanced-monthly"]) assert.ok(migrationSource.includes(code), "missing plan " + code);
  assert.match(migrationSource, /is_purchasable = \(code = 'essential-monthly'\)/);
  assert.match(migrationSource, /family-ultimate-monthly/);
  assert.match(indexSource, /p\.is_purchasable/);
  assert.match(indexSource, /WHERE p\.is_active=TRUE AND p\.code IN \('essential-monthly','plus-monthly','premium-monthly','family-premium-monthly','family-advanced-monthly'\)/);
  assert.match(indexSource, /30 AS access_days,'one_time' AS payment_mode/);
});
test("registration displays five plans and blocks the four unavailable choices", () => {
  assert.match(registrationSource, /loadedPlans\.length !== 5/);
  assert.match(registrationSource, /const PLAN_PRICES = Object\.freeze/);
  assert.match(registrationSource, /PUBLIC_PLAN_CODES\.some\(code => !uniqueCodes\.has\(code\)\)/);
  assert.match(registrationSource, /selectedIndex = loadedPlans\.findIndex\(plan => plan\.code === "essential-monthly"\)/);
  assert.match(registrationSource, /plan\.is_purchasable/);
  assert.match(backendRegistrationSource, /plan\.is_purchasable/);
  assert.match(backendRegistrationSource, /plan\.code !== "essential-monthly"/);
  assert.match(renewalSource, /plan\.is_purchasable/);
  assert.match(renewalSource, /plan\.code !== "essential-monthly"/);
  assert.match(registrationSource, /NOT AVAILABLE YET/);
  assert.match(registrationSource, /continueButton\.disabled = isTransitioning \|\| !selectedPlan \|\| selectedPlan\.is_purchasable !== true/);
  assert.doesNotMatch(registrationSource, /family-ultimate-monthly/);
  assert.match(registrationHtml, /five current memberships/);
  assert.doesNotMatch(registrationHtml, /six monthly memberships/);
});

test("Premium and all Family plans use the reduced area limits", () => {
  assert.match(areaMigrationSource, /Full individual access to all 20 individual Southstabr areas/);
  assert.match(areaMigrationSource, /25 Southstabr areas, including 20 shared individual areas and 5 Family-exclusive areas/);
  for (const code of ["premium-monthly","family-premium-monthly","family-advanced-monthly","family-ultimate-monthly"]) {
    assert.ok(areaMigrationSource.includes("'" + code + "'"), "missing area update for " + code);
  }
  assert.match(areaMigrationSource, /'premium-monthly','areas\.total_limit',20/);
  assert.match(areaMigrationSource, /'premium-monthly','areas\.individual_limit',20/);
  assert.match(areaMigrationSource, /'family-premium-monthly','areas\.total_limit',25/);
  assert.match(areaMigrationSource, /'family-advanced-monthly','areas\.total_limit',25/);
  assert.match(areaMigrationSource, /'family-ultimate-monthly','areas\.total_limit',25/);
  assert.match(areaMigrationSource, /'family-premium-monthly','areas\.individual_limit',20/);
  assert.match(areaMigrationSource, /'family-advanced-monthly','areas\.individual_limit',20/);
  assert.match(areaMigrationSource, /'family-ultimate-monthly','areas\.individual_limit',20/);
  assert.match(areaMigrationSource, /'family-premium-monthly','areas\.family_exclusive_limit',5/);
  assert.match(areaMigrationSource, /'family-advanced-monthly','areas\.family_exclusive_limit',5/);
  assert.match(areaMigrationSource, /'family-ultimate-monthly','areas\.family_exclusive_limit',5/);
});
