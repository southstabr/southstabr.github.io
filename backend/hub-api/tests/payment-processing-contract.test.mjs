import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { verifyStripeWebhookSignature, createPaymentHandlers } from "../modules/payment-flow.mjs";
const source = await readFile(new URL("../modules/payment-flow.mjs", import.meta.url), "utf8");
const indexSource = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const registrationSource = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const renewalSource = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
test("Stripe webhook signatures verify the exact raw body and timestamp", () => {
  const raw = '{"id":"evt_test","type":"checkout.session.completed"}';
  const secret = "whsec_test_secret";
  const now = 1_800_000_000_000;
  const timestamp = String(Math.floor(now / 1000));
  const signature = createHmac("sha256", secret).update(timestamp + "." + raw).digest("hex");
  assert.equal(verifyStripeWebhookSignature(raw, "t=" + timestamp + ",v1=" + signature, secret, now), true);
  assert.equal(verifyStripeWebhookSignature(raw + " ", "t=" + timestamp + ",v1=" + signature, secret, now), false);
  assert.equal(verifyStripeWebhookSignature(raw, "t=" + timestamp + ",v1=" + signature, secret, now + 600_000), false);
});
test("verified Checkout Sessions accept the legacy Essential link and server-created orders", () => {
  assert.match(source, /stripeEventMatchesConfiguredMode\(\{livemode:session\.livemode\},STRIPE_SECRET_KEY\)/);
  assert.match(source, /stripeEventMatchesConfiguredMode\(event,STRIPE_SECRET_KEY\)/);
  assert.match(source, /session\.client_reference_id === orderReference/);
  assert.match(source, /session\.payment_status === "paid"/);
  assert.match(source, /session\.mode === "payment"/);
  assert.match(source, /legacyPaymentLink/);
  assert.match(source, /session\.payment_link === configuredPlanPaymentLink\.id/);
  assert.match(source, /apiCreatedCheckout/);
  assert.match(source, /session\.metadata\?\.source === "southstabr_core"/);
  assert.match(source, /Number\(session\.amount_total\) === Number\(payment\.amount_cents\)/);
  assert.match(source, /String\(session\.currency \|\| ""\)\.toLowerCase\(\)/);
  assert.match(source, /resolvePlanStripePaymentLink\(\s*payment\.plan_code, STRIPE_PAYMENT_LINKS/);
  assert.match(source, /legacyPaymentLink/);
  assert.match(source, /resolvePlanStripePaymentLink/);
  assert.match(source, /String\(session\.currency \|\| ""\)\.toLowerCase\(\) === String\(payment\.currency \|\| ""\)\.toLowerCase\(\)/);
  assert.match(indexSource, /STRIPE_SECRET_KEY/);
  assert.match(registrationSource, /STRIPE_SECRET_KEY/);
  assert.match(registrationSource, /stripeFetch\("https:\/\/api\.stripe\.com\/v1\/checkout\/sessions"/);
  assert.doesNotMatch(registrationSource, /STRIPE_PRICE_ID|STRIPE_PRODUCT_ID/);
  assert.doesNotMatch(renewalSource, /STRIPE_SECRET_KEY|STRIPE_PRICE_ID|STRIPE_PRODUCT_ID/);
});
test("webhook events are deduplicated and the payment row is locked before entitlement", () => {
  assert.match(source, /ON CONFLICT\(provider,provider_event_id\)/);
  assert.ok(source.includes("public.payment_events.processing_status='failed' OR (public.payment_events.processing_status='received' AND public.payment_events.received_at < NOW()-INTERVAL '15 minutes')"));
  assert.ok(source.includes("public.payment_events.payload_sha256=EXCLUDED.payload_sha256"));
  assert.equal(source.includes("processing_status IN ('received','failed')"), false);
  assert.match(source, /FOR UPDATE/);
  assert.match(source, /processing_status='manual_review'/);
  assert.match(source, /current_period_end=NOW\(\)\+INTERVAL '30 days'/);
  assert.match(source, /provider_payment_id === session\.id/);
});
test("payment confirmation is driven by signed Stripe webhooks, not browser return parameters", () => {
  assert.match(source, /stripeWebhook/);
  assert.match(indexSource, /path==="\/webhooks\/stripe"/);
  assert.doesNotMatch(indexSource, /\/payments\/verify/);
});

test("a signed live R$15 Essential event activates the pending order for exactly 30 days", async () => {
  const secret = "whsec_contract_test";
  const now = Date.now();
  const timestamp = String(Math.floor(now / 1000));
  const orderReference = "order_test_essential";
  const session = {
    id: "cs_live_contract_test",
    livemode: true,
    client_reference_id: orderReference,
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    payment_link: "plink_essentiallive",
    currency: "brl",
    amount_total: 1500,
    payment_intent: "pi_live_contract_test",
    customer: "cus_live_contract_test"
  };
  const rawBody = JSON.stringify({
    id: "evt_live_contract_test",
    type: "checkout.session.completed",
    livemode: true,
    data: { object: session }
  });
  const signature = createHmac("sha256", secret).update(timestamp + "." + rawBody).digest("hex");
  const payment = {
    id: "payment-row",
    user_id: "user-row",
    subscription_id: "subscription-row",
    status: "pending_review",
    amount_cents: 1500,
    currency: "BRL",
    provider_payment_id: null,
    provider_order_id: orderReference,
    plan_code: "essential-monthly",
    stripe_product_id: "prod_essential",
    stripe_price_id: "price_essential"
  };
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.includes("FOR UPDATE")) return { rows: [{ ...payment }], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    },
    release() {}
  };
  const pool = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT pay.id")) return { rows: [payment], rowCount: 1 };
      if (sql.startsWith("INSERT INTO public.payment_events")) return { rows: [{ id: "event-row" }], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    },
    async connect() { return client; }
  };
  let activatedUser = null;
  const handlers = createPaymentHandlers({
    pool,
    json: (body, status = 200) => ({ body, status }),
    STRIPE_WEBHOOK_SECRET: secret,
    STRIPE_PAYMENT_LINK: "https://buy.stripe.com/essentiallive",
    STRIPE_PAYMENT_LINK_ID: "plink_essentiallive",
    AUDIT_SQL: { paymentConfirmed: "AUDIT_PAYMENT_CONFIRMED" },
    onPaymentConfirmed: async userId => { activatedUser = userId; }
  });
  const request = {
    text: async () => rawBody,
    headers: { get: name => name.toLowerCase() === "stripe-signature" ? "t=" + timestamp + ",v1=" + signature : null }
  };
  const result = await handlers.stripeWebhook(request);
  assert.equal(result.status, 200);
  assert.equal(result.body.confirmed, true);
  assert.equal(result.body.alreadyConfirmed, false);
  assert.equal(activatedUser, "user-row");
  assert.ok(calls.some(call => call.sql.includes("current_period_end=NOW()+INTERVAL '30 days'")));
  assert.ok(calls.some(call => call.sql.startsWith("UPDATE public.payments SET status='approved'") && call.params.includes("cus_live_contract_test") && call.params.includes("prod_essential") && call.params.includes("price_essential")));
  assert.ok(calls.some(call => call.sql.startsWith("INSERT INTO public.billing_customers") && call.params.includes("cus_live_contract_test")));
});

test("Stripe customer, product and price identifiers are retained on payment records",()=>{
  assert.match(source,/session\.customer/);
  assert.match(source,/provider_customer_id/);
  assert.match(source,/provider_product_id/);
  assert.match(source,/provider_price_id/);
  assert.match(source,/INSERT INTO public\.billing_customers/);
  assert.match(source,/ON CONFLICT\(provider,provider_customer_id\) DO NOTHING/);
});


test("expired and failed Stripe checkouts close pending payment records without overwriting confirmed payments", async () => {
  const secret = "whsec_expiry_contract_test";
  const now = Date.now();
  const timestamp = String(Math.floor(now / 1000));
  async function run(initialStatus, eventType) {
    const orderReference = "order_expiry_contract";
    const payment = {
      id: "payment-expiry-row",
      user_id: "user-expiry-row",
      subscription_id: "subscription-expiry-row",
      status: initialStatus,
      amount_cents: 1500,
      currency: "BRL",
      provider_order_id: orderReference,
      plan_code: "essential-monthly",
      stripe_product_id: "prod_essential",
      stripe_price_id: "price_essential"
    };
    const calls = [];
    const client = {
      async query(sql, params = []) {
        calls.push({ sql, params });
        if (sql.includes("FOR UPDATE")) {
          return { rows: [{ id: payment.id, status: initialStatus, subscription_id: payment.subscription_id }], rowCount: 1 };
        }
        return { rows: [], rowCount: 1 };
      },
      release() {}
    };
    const pool = {
      async query(sql, params = []) {
        calls.push({ sql, params });
        if (sql.startsWith("SELECT pay.id")) return { rows: [payment], rowCount: 1 };
        if (sql.startsWith("INSERT INTO public.payment_events")) return { rows: [{ id: "event-expiry-row" }], rowCount: 1 };
        return { rows: [], rowCount: 1 };
      },
      async connect() { return client; }
    };
    const rawBody = JSON.stringify({
      id: "evt_expiry_contract",
      type: eventType,
      livemode: true,
      data: { object: { id: "cs_expiry_contract", client_reference_id: orderReference } }
    });
    const signature = createHmac("sha256", secret).update(timestamp + "." + rawBody).digest("hex");
    const handlers = createPaymentHandlers({
      pool,
      json: (body, status = 200) => ({ body, status }),
      STRIPE_WEBHOOK_SECRET: secret,
      STRIPE_PAYMENT_LINK_ID: "plink_essentiallive",
      AUDIT_SQL: { paymentConfirmed: "AUDIT_PAYMENT_CONFIRMED" }
    });
    const result = await handlers.stripeWebhook({
      text: async () => rawBody,
      headers: { get: name => name.toLowerCase() === "stripe-signature" ? "t=" + timestamp + ",v1=" + signature : null }
    });
    return { result, calls };
  }

  const pending = await run("pending_review", "checkout.session.expired");
  assert.equal(pending.result.status, 200);
  assert.equal(pending.result.body.expired, true);
  assert.ok(pending.calls.some(call => call.sql.includes("UPDATE public.payments SET status='expired'")));
  assert.ok(pending.calls.some(call => call.sql.includes("UPDATE public.subscriptions SET status='expired'")));
  assert.ok(pending.calls.some(call => call.sql.includes("processing_status='processed'")));

  const alreadyConfirmed = await run("approved", "checkout.session.async_payment_failed");
  assert.equal(alreadyConfirmed.result.status, 200);
  assert.equal(alreadyConfirmed.result.body.expired, false);
  assert.equal(alreadyConfirmed.calls.some(call => call.sql.includes("UPDATE public.payments SET status='expired'")), false);
  assert.equal(alreadyConfirmed.calls.some(call => call.sql.includes("UPDATE public.subscriptions SET status='expired'")), false);
});

test("Stripe API credentials and checkout secrets remain server-only",async()=>{
 const browserFiles=await Promise.all([
  readFile(new URL("../../../assets/js/register.js",import.meta.url),"utf8").catch(()=> ""),
  readFile(new URL("../../../assets/js/auth/auth-app.mjs",import.meta.url),"utf8"),
  readFile(new URL("../../../register/index.html",import.meta.url),"utf8")
 ]);
 for(const browserSource of browserFiles)assert.doesNotMatch(browserSource,/STRIPE_SECRET_KEY|sk_live_|sk_test_/);
 assert.match(registrationSource,/Authorization:"Bearer "\+STRIPE_SECRET_KEY/);
});
