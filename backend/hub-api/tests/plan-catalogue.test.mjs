import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const migrationSource = await readFile(new URL("../migrations/2026_12_28_001_stripe_essential_gate.sql", import.meta.url), "utf8");
test("the five current plans are retained and only Essential is purchasable", () => {
  for (const code of ["essential-monthly","plus-monthly","premium-monthly","family-premium-monthly","family-advanced-monthly"]) {
    assert.ok(migrationSource.includes(code), "missing plan " + code);
  }
  assert.match(migrationSource, /is_purchasable = \(code = 'essential-monthly'\)/);
  assert.match(migrationSource, /family-ultimate-monthly/);
  assert.match(indexSource, /p\.is_purchasable/);
  assert.match(indexSource, /30 AS access_days,'one_time' AS payment_mode/);
});
