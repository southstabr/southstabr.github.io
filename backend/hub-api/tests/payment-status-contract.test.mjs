import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const statusSource = await readFile(new URL("../modules/payment-status.mjs", import.meta.url), "utf8");
const registrationSource = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const paymentSource = await readFile(new URL("../modules/payment-flow.mjs", import.meta.url), "utf8");
const pageSource = await readFile(new URL("../../../account/index.html", import.meta.url), "utf8");
const clientSource = pageSource;

test("new registration checkout uses the shared fixed ten-minute deadline", async () => {
  const windowSource = await readFile(new URL("../modules/payment-window.mjs", import.meta.url), "utf8");
  assert.ok(windowSource.includes("PAYMENT_WINDOW_MINUTES = 10"));
  assert.ok(registrationSource.includes("clock_timestamp()+($1::int*INTERVAL '1 minute')"));
  assert.ok(registrationSource.includes("PAYMENT_WINDOW_MINUTES"));
  assert.ok(registrationSource.includes("const validUntil = new Date(payment.due_at).toISOString()"));
  assert.ok(registrationSource.includes('"HUB10-" + randomUUID()'));
});

test("renewal checkout uses a ten-minute deadline and never resumes a legacy link", async () => {
  assert.ok(indexSource.includes("createRenewalHandler"));
  const renewalSource = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
  assert.ok(renewalSource.includes("clock_timestamp()+($1::int*INTERVAL '1 minute')"));
  assert.ok(renewalSource.includes("PAYMENT_WINDOW_MINUTES"));
  assert.doesNotMatch(renewalSource,/provider_order_id\.startsWith/);
});

test("current payment status is authenticated and scoped to the session owner", () => {
  assert.ok(statusSource.includes("getSessionForRequest(req)"));
  assert.ok(statusSource.includes("WHERE pay.user_id=$1 AND pay.provider='infinitepay'"));
  assert.ok(indexSource.includes('req.method==="GET" && path==="/payments/current"'));
});

test("a real provider confirmation is accepted even after local expiry", () => {
  assert.ok(paymentSource.includes('["pending_review","expired"].includes(payment.status)'));
  assert.ok(paymentSource.includes("status IN ('pending_review','expired')"));
});

test("the waiting page opens the hosted checkout separately and explains Pix", () => {
  assert.ok(pageSource.includes('id="payment-pending"'));
  assert.ok(pageSource.includes('target="_blank"'));
  assert.ok(pageSource.includes("copy the Pix code"));
  assert.ok(clientSource.includes('api("/payments/current")'));
  assert.ok(clientSource.includes("paymentParams.get(\"payment\")===\"pending\""));
  assert.ok(clientSource.includes('Date.parse(data.dueAt)'));
});


test("a legacy link is restored while its original provider deadline remains in the future", () => {
  assert.match(statusSource, /isWithinTenMinuteCheckoutWindow/);
  assert.match(statusSource, /status:"legacy_conflict"/);
  assert.match(statusSource, /livePayments\.length>1/);
});

test("payment status returns the creation time for resumed-checkout messaging", () => {
  assert.match(statusSource, /pay\.created_at/);
  assert.match(statusSource, /createdAt:payment\.created_at/);
});


test("waiting page explicitly blocks a duplicate checkout when legacy links remain live", () => {
  assert.match(pageSource, /result\.status==="legacy_conflict"/);
  assert.match(pageSource, /New checkout paused to prevent duplicate payment/);
  assert.match(pageSource, /earlier checkout may remain active until/);
});
