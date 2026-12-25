const INFINITEPAY_WEBHOOK_URL = "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/webhooks/infinitepay";

export function buildInfinitePayCheckoutPayload({
  handle,
  orderNsu,
  redirectUrl,
  description,
  priceCents,
  validUntil,
}) {
  if (!handle || !orderNsu || !redirectUrl || !description) {
    throw new TypeError("A complete InfinitePay checkout configuration is required.");
  }
  if (!Number.isSafeInteger(Number(priceCents)) || Number(priceCents) < 100) {
    throw new RangeError("The checkout amount must be a valid integer in cents.");
  }

  return {
    handle,
    order_nsu: orderNsu,
    redirect_url: redirectUrl,
    webhook: {
      url: INFINITEPAY_WEBHOOK_URL,
      events: ["paid", "settled", "refunded", "canceled", "payment_failed"],
    },
    items: [{ quantity: 1, price: Number(priceCents), description }],
    options: {
      single_payment: true,
      valid_until: validUntil,
      payment_methods_enabled: ["pix", "credit_card"],
      require_delivery_address: false,
    },
  };
}
