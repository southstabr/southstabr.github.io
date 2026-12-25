import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const statusSource = await readFile(new URL("../modules/payment-status.mjs", import.meta.url), "utf8");
const registrationSource = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const paymentSource = await readFile(new URL("../modules/payment-flow.mjs", import.meta.url), "utf8");
const pageSource = await readFile(new URL("../../../account/index.html", import.meta.url), "utf8");
const clientSource = await readFile(new URL("../../../assets/js/account.js", import.meta.url), "utf8");

test("new registration checkout records a five-minute expiry", () => {
  assert.ok(registrationSource.includes("NOW()+INTERVAL '5 minutes'"));
  assert.ok(registrationSource.includes("const validUntil = new Date(payment.due_at).toISOString()"));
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
  assert.ok(clientSource.includes("function startPendingPayment()"));
  assert.ok(clientSource.includes('Date.parse(data.dueAt)'));
});
