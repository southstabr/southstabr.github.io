import test from "node:test";
import assert from "node:assert/strict";
import { PAYMENT_WINDOW_MINUTES, CHECKOUT_ATTEMPT_RETRY_SECONDS } from "../modules/payment-window.mjs";

test("new checkout windows are fixed at ten minutes", () => {
  assert.equal(PAYMENT_WINDOW_MINUTES,10);
  assert.equal(PAYMENT_WINDOW_MINUTES*60,600);
});

test("checkout retry claims share one bounded retry interval", () => {
  assert.equal(CHECKOUT_ATTEMPT_RETRY_SECONDS,90);
});


test("legacy checkout durations are excluded from the ten-minute policy", async () => {
  const {isWithinTenMinuteCheckoutWindow}=await import("../modules/payment-window.mjs");
  const start="2026-12-25T20:00:00.000Z";
  assert.equal(isWithinTenMinuteCheckoutWindow(start,"2026-12-25T20:10:00.000Z"),true);
  assert.equal(isWithinTenMinuteCheckoutWindow(start,"2026-12-25T20:10:04.000Z"),true);
  assert.equal(isWithinTenMinuteCheckoutWindow(start,"2026-12-25T20:10:06.000Z"),false);
  assert.equal(isWithinTenMinuteCheckoutWindow(start,"2026-12-27T20:00:00.000Z"),false);
  assert.equal(isWithinTenMinuteCheckoutWindow(start,null),false);
});
