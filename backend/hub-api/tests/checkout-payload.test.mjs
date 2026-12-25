import test from "node:test";
import assert from "node:assert/strict";
import { buildInfinitePayCheckoutPayload } from "../modules/checkout-payload.mjs";

const input = {
  handle: "southstar-test",
  orderNsu: "HUB-TEST-ORDER",
  redirectUrl: "https://southstabr.github.io/account/?payment=return",
  description: "SOUTHSTAR HUB — Essential",
  priceCents: 1000,
  validUntil: "2027-01-01T00:00:00.000Z",
};

test("builds a one-time checkout with the expected amount and return route", () => {
  const payload = buildInfinitePayCheckoutPayload(input);
  assert.equal(payload.handle, input.handle);
  assert.equal(payload.order_nsu, input.orderNsu);
  assert.equal(payload.redirect_url, input.redirectUrl);
  assert.deepEqual(payload.items, [{
    quantity: 1,
    price: 1000,
    description: input.description,
  }]);
  assert.equal(payload.options.single_payment, true);
  assert.equal(payload.options.require_delivery_address, false);
  assert.equal(Object.hasOwn(payload, "address"), false);
  assert.equal(Object.hasOwn(payload, "customer"), false);
  assert.equal(payload.options.valid_until, input.validUntil);
  assert.deepEqual(payload.options.payment_methods_enabled, ["pix"]);
  assert.equal(payload.webhook.events.includes("paid"), true);
});

test("rejects missing checkout identifiers and invalid amounts", () => {
  assert.throws(() => buildInfinitePayCheckoutPayload({ ...input, handle: "" }), TypeError);
  assert.throws(() => buildInfinitePayCheckoutPayload({ ...input, priceCents: 99 }), RangeError);
  assert.throws(() => buildInfinitePayCheckoutPayload({ ...input, priceCents: 1000.5 }), RangeError);
});
