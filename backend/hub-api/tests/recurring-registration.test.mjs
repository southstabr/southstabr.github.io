import test from "node:test";
import assert from "node:assert/strict";
import { createRegistrationHandler } from "../modules/registration-flow.mjs";

test("an explicitly staged recurring plan uses its configured subscription Payment Link even when STRIPE_SECRET_KEY exists", async () => {
  const userId = "11111111-1111-4111-8111-111111111111";
  const subscriptionId = "22222222-2222-4222-8222-222222222222";
  const paymentId = "33333333-3333-4333-8333-333333333333";
  const planId = "44444444-4444-4444-8444-444444444444";
  const orderId = "55555555-5555-4555-8555-555555555555";
  const calls = [];
  let dynamicStripeCalls = 0;
  let committedUser = null;

  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT id,username,password_hash,status FROM public.users")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("INSERT INTO public.users")) return { rows: [{ id: userId, username: "recurring-user", password_hash: "digest", status: "pending" }], rowCount: 1 };
      if (sql.startsWith("SELECT pay.id")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("INSERT INTO public.subscriptions")) return { rows: [{ id: subscriptionId }], rowCount: 1 };
      if (sql.startsWith("INSERT INTO public.payments")) return { rows: [{ id: paymentId, provider_payment_id: "pending:" + orderId, provider_order_id: orderId, checkout_url: params[4], amount_cents: 1500 }], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    },
    release() {}
  };
  const pool = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT id,code,name,price_cents,currency,billing_interval")) {
        return { rows: [{
          id: planId, code: "essential-monthly", name: "Essential",
          price_cents: 1500, currency: "BRL", billing_interval: "monthly",
          is_active: true, is_purchasable: true, family_seats: 0,
          stripe_product_id: "prod_essential", billing_mode: "stripe_subscription",
          stripe_recurring_price_id: "price_recurringessential"
        }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    },
    async connect() { return client; }
  };

  const handler = createRegistrationHandler({
    pool,
    bodyOf: async request => request.body,
    json: (body, status = 200, origin, headers = {}) => ({ body, status, origin, headers }),
    usernameOf: value => String(value || "").trim(),
    passwordHash: async () => "digest",
    passwordMatches: async () => false,
    randomUUID: () => orderId,
    STRIPE_PAYMENT_LINK: "",
    STRIPE_PAYMENT_LINK_ID: "",
    STRIPE_PAYMENT_LINKS: {
      "essential-monthly": {
        id: "plink_recurringessential",
        url: "https://buy.stripe.com/essentialSubscription"
      }
    },
    STRIPE_SECRET_KEY: "sk_live_contract_test",
    stripeFetch: async () => {
      dynamicStripeCalls += 1;
      throw new Error("Recurring subscription registration must use its configured subscription Payment Link.");
    },
    AUDIT_SQL: { registrationCreated: "AUDIT_REGISTRATION_CREATED" },
    createPendingRegistrationSession: async () => "pending-session-token",
    buildSessionCookie: token => "southstabr.session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax",
    PENDING_SESSION_MAX_AGE: 900,
    commitDirectoryRegistration: async user => { committedUser = user; }
  });

  const response = await handler({ body: {
    username: "recurring-user",
    password: "a-long-enough-password",
    passwordConfirmation: "a-long-enough-password",
    planId,
    termsAccepted: true,
    privacyAccepted: true
  } }, "https://southstabr.github.io");

  assert.equal(response.status, 201, JSON.stringify(response.body));
  assert.equal(response.body.status, "awaiting_payment");
  assert.equal(response.body.renewal, "automatic");
  assert.equal(response.body.amountCents, 1500);
  assert.equal(response.body.checkoutUrl.startsWith("https://buy.stripe.com/essentialSubscription?"), true);
  assert.equal(response.body.checkoutUrl.includes("client_reference_id=" + orderId), true);
  assert.equal(dynamicStripeCalls, 0);
  assert.equal(committedUser, userId);
  assert.ok(calls.some(call =>
    call.sql.startsWith("INSERT INTO public.subscriptions") &&
    call.sql.includes("billing_mode") &&
    call.params.includes("stripe_subscription")
  ));
  assert.ok(calls.some(call =>
    call.sql.startsWith("INSERT INTO public.payments") &&
    call.params.includes(response.body.checkoutUrl)
  ));
});
