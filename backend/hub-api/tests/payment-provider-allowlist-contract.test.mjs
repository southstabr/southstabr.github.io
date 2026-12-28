import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const accountsMigration = await readFile(new URL("../migrations/2026_12_28_007_payment_provider_guard_accounts.sql", import.meta.url), "utf8");
const directoryMigration = await readFile(new URL("../migrations/2026_12_28_007_payment_provider_guard_directory.sql", import.meta.url), "utf8");
const index = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const registration = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const renewal = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
const payments = await readFile(new URL("../modules/payment-flow.mjs", import.meta.url), "utf8");

test("account payment and webhook tables accept only the active Stripe provider for new rows", () => {
  assert.match(accountsMigration, /CHECK \(provider = 'stripe'\) NOT VALID/);
  assert.match(accountsMigration, /payments_provider_stripe_only/);
  assert.match(accountsMigration, /payment_events_provider_stripe_only/);
  assert.match(accountsMigration, /2026_12_28_007/);
});

test("the central payment directory accepts only the active Stripe provider for new rows", () => {
  assert.match(directoryMigration, /CHECK \(provider = 'stripe'\) NOT VALID/);
  assert.match(directoryMigration, /payment_directory_provider_stripe_only/);
  assert.match(directoryMigration, /2026_12_28_007/);
});

test("registration, renewal and webhook routes are wired to the sole current provider", () => {
  assert.ok(index.includes('path==="/webhooks/stripe"'));
  assert.match(registration, /buildStripePaymentLink/);
  assert.match(renewal, /buildStripePaymentLink/);
  assert.match(payments, /verifyStripeWebhookSignature/);
});
