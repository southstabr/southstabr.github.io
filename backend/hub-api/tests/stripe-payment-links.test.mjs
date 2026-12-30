import test from "node:test";
import assert from "node:assert/strict";
import {
  parseStripePaymentLinks,
  resolvePlanStripePaymentLink,
  stripePaymentLinkMatchesCheckoutUrl,
  hasCompleteStripePaymentLinks
} from "../modules/stripe-payment-links.mjs";

const links = {
  "essential-monthly": { id: "plink_essential", url: "https://buy.stripe.com/essential" },
  "plus-monthly": { id: "plink_plus", url: "https://buy.stripe.com/plus" },
  "premium-monthly": { id: "plink_premium", url: "https://buy.stripe.com/premium" },
  "family-premium-monthly": { id: "plink_family_premium", url: "https://buy.stripe.com/family-premium" },
  "family-advanced-monthly": { id: "plink_family_advanced", url: "https://buy.stripe.com/family-advanced" }
};

test("all five supported monthly plans require distinct verified Stripe Payment Links", () => {
  assert.equal(hasCompleteStripePaymentLinks(links), true);
  assert.equal(hasCompleteStripePaymentLinks({ ...links, "family-advanced-monthly": undefined }), false);
  assert.equal(hasCompleteStripePaymentLinks({
    ...links,
    "family-advanced-monthly": links["family-premium-monthly"]
  }), false);
});

test("Payment Link parsing rejects non-Stripe hosts, query strings and duplicate IDs", () => {
  const parsed = parseStripePaymentLinks({
    "essential-monthly": links["essential-monthly"],
    "plus-monthly": { id: "plink_plus", url: "https://example.com/plus" },
    "premium-monthly": { id: "plink_plus", url: "https://buy.stripe.com/premium" },
    "family-premium-monthly": { id: "plink_family_premium", url: "https://buy.stripe.com/family-premium?bad=1" }
  });
  assert.deepEqual(Object.keys(parsed), ["essential-monthly"]);
});

test("payment link resolution keeps Essential fallback isolated to the Essential plan", () => {
  assert.equal(resolvePlanStripePaymentLink("plus-monthly", {}, "https://buy.stripe.com/essential", "plink_essential"), null);
  assert.equal(resolvePlanStripePaymentLink("essential-monthly", {}, "https://buy.stripe.com/essential", "plink_essential").id, "plink_essential");
});

test("checkout references must match the exact Payment Link and one order reference", () => {
  const link = links["plus-monthly"];
  assert.equal(stripePaymentLinkMatchesCheckoutUrl(link.url + "?client_reference_id=order-123", link, "order-123"), true);
  assert.equal(stripePaymentLinkMatchesCheckoutUrl(link.url + "?client_reference_id=order-456", link, "order-123"), false);
  assert.equal(stripePaymentLinkMatchesCheckoutUrl(link.url + "?client_reference_id=order-123&client_reference_id=order-123", link, "order-123"), false);
});
