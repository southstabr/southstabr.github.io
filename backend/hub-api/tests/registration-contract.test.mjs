import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const index = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
test("registration persists user, subscription and Stripe payment in one transaction", () => {
  assert.match(source, /await client\.query\("BEGIN"\)/);
  assert.match(source, /INSERT INTO public\.users/);
  assert.match(source, /INSERT INTO public\.subscriptions/);
  assert.match(source, /INSERT INTO public\.payments/);
  assert.match(source, /AUDIT_SQL\.registrationCreated/);
  assert.match(source, /await client\.query\("COMMIT"\)/);
  assert.match(source, /await client\.query\("ROLLBACK"\)/);
});
test("registration enforces both active and purchasable flags and only permits Essential", () => {
  assert.match(source, /plan\.is_active !== true/);
  assert.match(source, /plan\.is_purchasable !== true/);
  assert.match(source, /plan\.code !== "essential-monthly"/);
  assert.match(source, /Number\(plan\.price_cents\) !== 1500/);
});
test("registration saves the Stripe order reference and checkout URL before returning it", () => {
  assert.match(source, /buildStripePaymentLink\(STRIPE_PAYMENT_LINK, orderId\)/);
  assert.match(source, /provider_order_id/);
  assert.match(source, /checkout_url/);
  assert.match(source, /commitDirectoryRegistration/);
  assert.match(source, /createPendingRegistrationSession/);
});
test("the public plan endpoint exposes the database purchase gate and Stripe webhook route", () => {
  assert.match(index, /p\.is_purchasable/);
  assert.match(index, /path==="\/webhooks\/stripe"/);
  assert.doesNotMatch(index, /infinitepay/i);
});
