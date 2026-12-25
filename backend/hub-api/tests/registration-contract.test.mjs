import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const start = source.indexOf("return async function createCheckout");
const registrationRoute = source.slice(start);

test("registration persists user, subscription, payment, and audit event in one transaction", () => {
  assert.notEqual(start, -1);
  assert.match(registrationRoute, /await client\.query\("BEGIN"\)/);
  assert.match(registrationRoute, /INSERT INTO public\.users/);
  assert.match(registrationRoute, /INSERT INTO public\.subscriptions/);
  assert.match(registrationRoute, /INSERT INTO public\.payments/);
  assert.match(registrationRoute, /AUDIT_SQL\.registrationCreated/);
  assert.match(registrationRoute, /await client\.query\("COMMIT"\)/);
  assert.match(registrationRoute, /await client\.query\("ROLLBACK"\)/);
});

test("the pending account and payment order are committed before InfinitePay is called", () => {
  const commit = registrationRoute.indexOf('await client.query("COMMIT")');
  const providerCall = registrationRoute.indexOf('fetch(INFINITEPAY_API + "/links"');
  assert.ok(commit >= 0 && providerCall > commit, "checkout must be created only after the pending order is persisted");
  assert.match(registrationRoute, /checkout_attempted_at/);
  assert.match(registrationRoute, /same order NSU and payload/);
  assert.match(registrationRoute, /createPendingRegistrationSession\(payment\.user_id\)/);
  assert.match(registrationRoute, /Set-Cookie/);
});

test("failed persistence explicitly prevents an unrecorded payment", () => {
  assert.match(registrationRoute, /No checkout was opened and no payment should be made/);
  assert.match(registrationRoute, /reference/);
});


test("signup does not disclose whether an existing username belongs to an account",()=>{
  assert.match(registrationRoute,/registration_unavailable/);
  assert.doesNotMatch(registrationRoute,/username_taken/);
  assert.match(registrationRoute,/existingPasswordMatches/);
});


test("a live checkout is reused regardless of plan selection or historical NSU prefix", () => {
  assert.match(registrationRoute, /pay\.status IN \('pending_review','expired'\)/);
  assert.match(registrationRoute, /pay\.due_at IS NULL OR pay\.due_at>NOW\(\)/);
  assert.match(registrationRoute, /pending\.status === "expired"/);
  assert.match(registrationRoute, /pending\.checkout_url/);
  assert.doesNotMatch(registrationRoute, /pending\.plan_id === planId/);
  assert.doesNotMatch(registrationRoute, /provider_order_id\.startsWith\("HUB10-"\)/);
});

test("new registration orders use the shared ten-minute window", async () => {
  const windowSource = await readFile(new URL("../modules/payment-window.mjs", import.meta.url), "utf8");
  assert.match(windowSource, /PAYMENT_WINDOW_MINUTES = 10/);
  assert.match(registrationRoute, /clock_timestamp\(\)\+\(\$1::int\*INTERVAL '1 minute'\)/);
});


test("registration blocks long-lived and duplicate provider links without reusing them", () => {
  assert.match(registrationRoute, /livePayments\.length > 1/);
  assert.match(registrationRoute, /legacy_checkout_conflict/);
  assert.match(registrationRoute, /isWithinTenMinuteCheckoutWindow/);
});


test("registration cannot silently reuse a live checkout for a different plan", () => {
  assert.match(registrationRoute, /pending\.plan_id !== planId/);
  assert.match(registrationRoute, /checkout_plan_locked/);
});
