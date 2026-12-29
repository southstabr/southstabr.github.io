import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const statusSource = await readFile(new URL("../modules/payment-status.mjs", import.meta.url), "utf8");
const registrationSource = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const stripeCheckoutSource = await readFile(new URL("../modules/stripe-checkout.mjs", import.meta.url), "utf8");
const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const accountSource = await readFile(new URL("../../../assets/js/auth/auth-app.mjs", import.meta.url), "utf8");
test("payment status is authenticated and scoped to the session owner", () => {
  assert.match(statusSource, /getSessionForRequest\(req\)/);
  assert.match(statusSource, /pay\.user_id=\$1 AND pay\.provider='stripe'/);
  assert.match(indexSource, /path==="\/payments\/current"/);
});
test("registration creates a unique client reference on the configured Stripe Payment Link", () => {
  assert.match(registrationSource, /buildStripePaymentLink/);
  assert.match(stripeCheckoutSource, /client_reference_id/);
  assert.match(registrationSource, /due_at\) VALUES/);
});
test("the server does not use a browser return URL as payment proof", () => {
  assert.match(indexSource, /path==="\/webhooks\/stripe"/);
  assert.doesNotMatch(indexSource, /\/payments\/verify/);
  assert.match(accountSource, /\/payments\/current/);
  assert.match(accountSource, /Stripe/);
  assert.doesNotMatch(accountSource, /payment-countdown/);
});
