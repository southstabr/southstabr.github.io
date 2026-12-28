import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const accountsMigration = await readFile(new URL("../migrations/2026_12_28_007_retire_infinitepay_accounts.sql", import.meta.url), "utf8");
const directoryMigration = await readFile(new URL("../migrations/2026_12_28_007_retire_infinitepay_directory.sql", import.meta.url), "utf8");
const index = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const registration = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const renewal = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
const payments = await readFile(new URL("../modules/payment-flow.mjs", import.meta.url), "utf8");

test("the account databases reject new InfinitePay payments and webhook events without deleting history", () => {
  assert.match(accountsMigration, /payments_provider_no_infinitepay/);
  assert.match(accountsMigration, /payment_events_provider_no_infinitepay/);
  assert.match(accountsMigration, /NOT VALID/);
  assert.match(accountsMigration, /2026_12_28_007/);
});

test("the directory database rejects new InfinitePay mappings while preserving historical references", () => {
  assert.match(directoryMigration, /payment_directory_provider_no_infinitepay/);
  assert.match(directoryMigration, /NOT VALID/);
  assert.match(directoryMigration, /2026_12_28_007/);
});

test("all live payment routes use Stripe and contain no InfinitePay integration", () => {
  for (const source of [index, registration, renewal, payments]) {
    assert.doesNotMatch(source, /infinitepay/i);
  }
  assert.match(index, /path==="\/webhooks\/stripe"/);
  assert.match(registration, /buildStripePaymentLink/);
  assert.match(renewal, /buildStripePaymentLink/);
});
