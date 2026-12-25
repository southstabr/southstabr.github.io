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
