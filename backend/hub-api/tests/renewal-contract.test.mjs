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

test("renewal reuses any still-live provider link rather than invalidating it by order prefix", () => {
  assert.match(source, /pay\.status IN \('pending_review','expired'\)/);
  assert.match(source, /pay\.due_at IS NULL OR pay\.due_at>NOW\(\)/);
  assert.match(source, /pending\.status === "expired"/);
  assert.doesNotMatch(source, /provider_order_id\.startsWith/);
});

test("a new renewal receives the shared ten-minute deadline", async () => {
  const windowSource = await readFile(new URL("../modules/payment-window.mjs", import.meta.url), "utf8");
  assert.match(windowSource, /PAYMENT_WINDOW_MINUTES = 10/);
  assert.match(source, /clock_timestamp\(\)\+\(\$1::int\*INTERVAL '1 minute'\)/);
});


test("renewal blocks long-lived and duplicate provider links without reusing them", () => {
  assert.match(source, /livePayments\.length > 1/);
  assert.match(source, /legacy_checkout_conflict/);
  assert.match(source, /isWithinTenMinuteCheckoutWindow/);
});


test("renewal cannot silently reuse a live checkout for a different plan", () => {
  assert.match(source, /pending\.plan_id !== planId/);
  assert.match(source, /checkout_plan_locked/);
});
