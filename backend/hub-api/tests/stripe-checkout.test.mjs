import test from "node:test";
import assert from "node:assert/strict";
import { buildStripePaymentLink } from "../modules/stripe-checkout.mjs";
test("Stripe Payment Link receives a unique safe client reference", () => {
  const order = "2d8b7c24-43c5-4f15-a1b3-4b2b7f1f99aa";
  const url = new URL(buildStripePaymentLink("https://buy.stripe.com/eVqbJ376c8RQ88K77a6EU00", order));
  assert.equal(url.origin, "https://buy.stripe.com");
  assert.equal(url.searchParams.get("client_reference_id"), order);
});
test("Stripe Payment Link builder rejects untrusted destinations and malformed references", () => {
  assert.throws(() => buildStripePaymentLink("https://evil.example/checkout", "order-1"));
  assert.throws(() => buildStripePaymentLink("http://buy.stripe.com/link", "2d8b7c24-43c5-4f15-a1b3-4b2b7f1f99aa"));
  assert.throws(() => buildStripePaymentLink("https://buy.stripe.com/link", "password=secret"));
});
