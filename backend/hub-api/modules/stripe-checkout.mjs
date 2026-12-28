export function buildStripePaymentLink(paymentLink, orderId) {
  if (typeof paymentLink !== "string" || typeof orderId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    throw new TypeError("A valid Stripe Payment Link and order reference are required.");
  }
  const url = new URL(paymentLink);
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "buy.stripe.com") {
    throw new TypeError("The configured Stripe Payment Link is not trusted.");
  }
  url.searchParams.set("client_reference_id", orderId);
  return url.toString();
}
