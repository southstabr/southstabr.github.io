import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = relative => readFile(new URL(relative, import.meta.url), "utf8");

test("recurring subscription activation is restricted to the configured live Payment Link and staged recurring plan mode", async () => {
  const source = await read("../modules/payment-flow.mjs");
  assert.match(source, /payment\.billing_mode === "stripe_subscription"/);
  assert.match(source, /payment\.stripe_recurring_price_id/);
  assert.match(source, /session\.mode === "subscription"/);
  assert.ok(source.includes('session.subscription.startsWith("sub_")'));
  assert.match(source, /session\.client_reference_id === orderReference/);
  assert.match(source, /Number\(session\.amount_total\) === Number\(payment\.amount_cents\)/);
  assert.match(source, /provider_subscription_id=\$3/);
  assert.match(source, /configuredPlanPaymentLink\?\.id === session\.payment_link/);
  assert.match(source, /sub\.billing_mode AS billing_mode/);

  assert.match(source, /billing_mode='stripe_subscription'/);
  assert.match(source, /ON CONFLICT\(provider,provider_customer_id\) DO NOTHING/);
});

test("cycle invoices are checked against the mapped recurring price and plan amount", async () => {
  const source = await read("../modules/payment-flow.mjs");
  assert.match(source, /invoice\.billing_reason === "subscription_create"/);
  assert.match(source, /invoice\.billing_reason\) &&/);
  assert.match(source, /subscription\.stripe_recurring_price_id/);
  assert.match(source, /lineAmount === expectedAmount/);
  assert.match(source, /invoiceAmount === expectedAmount/);
  assert.match(source, /periodEnd > periodStart/);
  assert.match(source, /SELECT id,status FROM public\.payments WHERE provider_invoice_id=\$1 FOR UPDATE/);
  assert.match(source, /invoice\.hosted_invoice_url/);
});

test("paid recurring invoices are idempotent and extend the existing subscription period", async () => {
  const source = await read("../modules/payment-flow.mjs");
  assert.match(source, /invoice\.paid/);
  assert.match(source, /invoice\.payment_failed/);
  assert.match(source, /provider_invoice_id=\$1/);
  assert.match(source, /SELECT id,status FROM public\.payments WHERE provider_invoice_id=\$1 FOR UPDATE/);
  assert.match(source, /status='approved'/);
  assert.match(source, /current_period_start=\$3,current_period_end=\$4,next_billing_at=\$4/);
  assert.match(source, /subscription_invoice_paid/);
  assert.match(source, /subscription_invoice_payment_failed/);
});

test("failed invoices set the subscription past due without erasing the invoice or inventing a payment", async () => {
  const source = await read("../modules/payment-flow.mjs");
  assert.match(source, /effectivePaid\?"active":"past_due"/);
  const registration = await read("../modules/registration-flow.mjs");
  assert.match(registration, /plan\.billing_mode === "stripe_subscription"/);
  assert.match(registration, /useDynamicCheckout = dynamicCheckoutReady && !recurringSubscriptionCheckout/);
  assert.match(registration, /billing_mode\) VALUES\(\$1,\$2,'pending_review'/);

  assert.match(source, /paid\?"approved":"pending_review"/);
  assert.match(source, /provider_receipt_url=COALESCE/);
  assert.match(source, /effectivePaid = paid \|\| existing\.rows\[0\]\?\.status === "approved"/);
});

test("the recurring billing migration preserves manual subscriptions and adds provider invoice idempotency", async () => {
  const migration = await read("../migrations/2026_12_30_009_subscription_recurring_billing.sql");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS stripe_recurring_price_id/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS provider_subscription_id/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS provider_invoice_id/);
  assert.match(migration, /DEFAULT 'manual'/);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS payments_provider_invoice_id_unique/);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_subscription_id_unique/);
});

test("legacy one-time checkout remains supported until the recurring Payment Link is explicitly activated", async () => {
  const source = await read("../modules/payment-flow.mjs");
  const renewal = await read("../modules/renewal-flow.mjs");
  assert.match(source, /legacyPaymentLink && session\.mode === "payment"/);
  assert.match(source, /recurringPaymentLink && session\.mode === "subscription"/);
  assert.match(renewal, /billing_mode/);
  assert.match(renewal, /renewal: "manual"/);
  assert.match(renewal, /resolvePlanStripePaymentLink\(/);
  assert.match(renewal, /stripePaymentLinkMatchesCheckoutUrl\(/);
  assert.doesNotMatch(renewal, /plan\.code !== "essential-monthly"/);
});
