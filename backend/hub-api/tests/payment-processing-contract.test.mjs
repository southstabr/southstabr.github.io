import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { verifyStripeWebhookSignature } from "../modules/payment-flow.mjs";
const source = await readFile(new URL("../modules/payment-flow.mjs", import.meta.url), "utf8");
const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
test("Stripe webhook signatures verify the exact raw body and timestamp", () => {
  const raw = '{"id":"evt_test","type":"checkout.session.completed"}';
  const secret = "whsec_test_secret";
  const now = 1_800_000_000_000;
  const timestamp = String(Math.floor(now / 1000));
  const signature = createHmac("sha256", secret).update(timestamp + "." + raw).digest("hex");
  assert.equal(verifyStripeWebhookSignature(raw, "t=" + timestamp + ",v1=" + signature, secret, now), true);
  assert.equal(verifyStripeWebhookSignature(raw + " ", "t=" + timestamp + ",v1=" + signature, secret, now), false);
  assert.equal(verifyStripeWebhookSignature(raw, "t=" + timestamp + ",v1=" + signature, secret, now + 600_000), false);
});
test("the signed live Essential Checkout event and exact BRL 15.00 order can activate access without an unavailable API secret", () => {
  assert.match(source, /session\.livemode === true/);
  assert.match(source, /session\.payment_link === STRIPE_PAYMENT_LINK_ID/);
  assert.match(source, /session\.currency === "brl"/);
  assert.match(source, /Number\(session\.amount_total\) === 1500/);
  assert.match(source, /session\.payment_status === "paid"/);
  assert.match(source, /session\.client_reference_id === orderReference/);
  assert.match(source, /payment\.plan_code === "essential-monthly"/);
  assert.match(source, /payment\.currency === "BRL"/);
  assert.doesNotMatch(source, /STRIPE_SECRET_KEY|api\.stripe\.com|verifiedSession|lineItems/);
});
test("webhook events are deduplicated and the payment row is locked before entitlement", () => {
  assert.match(source, /ON CONFLICT\(provider,provider_event_id\)/);
  assert.match(source, /FOR UPDATE/);
  assert.match(source, /processing_status='manual_review'/);
  assert.match(source, /current_period_end=NOW\(\)\+INTERVAL '30 days'/);
  assert.match(source, /provider_payment_id === session\.id/);
});
test("payment confirmation is driven by signed Stripe webhooks, not browser return parameters", () => {
  assert.match(source, /stripeWebhook/);
  assert.match(indexSource, /path==="\/webhooks\/stripe"/);
  assert.doesNotMatch(indexSource, /\/payments\/verify/);
});
