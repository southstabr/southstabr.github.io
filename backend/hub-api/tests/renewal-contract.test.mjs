import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
test("renewal order creation serializes concurrent requests by locking the account", () => {
  const lock = source.indexOf("FOR UPDATE");
  const pending = source.indexOf("const pendingResult");
  const insert = source.indexOf("INSERT INTO public.payments");
  assert.ok(lock >= 0 && pending > lock && insert > pending);
});
test("renewal enforces the backend purchase gate and only renews Essential", () => {
  assert.match(source, /plan\.is_purchasable !== true/);
  assert.match(source, /plan\.code !== "essential-monthly"/);
  assert.match(source, /Number\(plan\.price_cents\) !== 1500/);
});
test("renewal uses the Stripe client reference and manual 30-day billing", () => {
  assert.match(source, /buildStripePaymentLink\(STRIPE_PAYMENT_LINK, orderId\)/);
  assert.match(source, /provider_order_id/);
  assert.match(source, /renewal: plan\.billing_mode === "stripe_subscription" \? "automatic" : "manual"/);
  assert.match(source, /accessDays: 30/);
  assert.doesNotMatch(source, /INFINITEPAY|infinitepay/i);
});
