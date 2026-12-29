import { buildStripePaymentLink } from "./stripe-checkout.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createRegistrationHandler(dependencies) {
  const {
    pool, bodyOf, json, usernameOf, passwordHash, passwordMatches, randomUUID,
    STRIPE_PAYMENT_LINK, STRIPE_PAYMENT_LINK_ID, AUDIT_SQL,
    createPendingRegistrationSession, buildSessionCookie, PENDING_SESSION_MAX_AGE,
    commitDirectoryRegistration
  } = dependencies;

  return async function createCheckout(req, origin) {
    const body = await bodyOf(req);
    const username = usernameOf(body.username);
    const password = typeof body.password === "string" ? body.password : "";
    const passwordConfirmation = typeof body.passwordConfirmation === "string" ? body.passwordConfirmation : "";
    const planId = typeof body.planId === "string" ? body.planId : "";
    const termsAccepted = body.termsAccepted === true;
    const privacyAccepted = body.privacyAccepted === true;

    if (!/^[A-Za-z0-9._-]{3,50}$/.test(username) || password.length < 10 || password.length > 128 || password !== passwordConfirmation ||
        !UUID.test(planId) || !termsAccepted || !privacyAccepted) {
      return json({ error: "invalid_registration", message: "Check your account details, choose a plan that is available, and accept the current Terms and Privacy Notice." }, 400, origin);
    }
    if (!STRIPE_PAYMENT_LINK || !/^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+(?:\?.*)?$/.test(STRIPE_PAYMENT_LINK) ||
        !/^plink_[A-Za-z0-9]+$/.test(STRIPE_PAYMENT_LINK_ID || "")) {
      return json({ error: "payment_service_unavailable", message: "Secure checkout is temporarily unavailable. No payment has been started." }, 503, origin);
    }

    const planResult = await pool.query(
      "SELECT id,code,name,price_cents,currency,billing_interval,is_active,is_purchasable FROM public.plans WHERE id=$1 LIMIT 1",
      [planId]
    );
    const plan = planResult.rows[0];
    if (!plan || plan.code !== "essential-monthly" || plan.is_active !== true ||
        plan.is_purchasable !== true || Number(plan.price_cents) !== 1500 ||
        plan.currency !== "BRL" || plan.billing_interval !== "monthly") {
      return json({ error: "plan_unavailable", message: "This membership is not currently available for purchase." }, 409, origin);
    }

    const normalized = username.toLowerCase();
    const passwordDigest = await passwordHash(password);
    const client = await pool.connect();
    let createdUser = null;
    let payment = null;
    let reused = false;

    try {
      await client.query("BEGIN");
      const existing = await client.query(
        "SELECT id,username,password_hash,status FROM public.users WHERE username_normalized=$1 FOR UPDATE",
        [normalized]
      );
      if (existing.rowCount) {
        const row = existing.rows[0];
        const matches = await passwordMatches(password, row.password_hash);
        if (row.status !== "pending" || !matches) {
          await client.query("ROLLBACK");
          return json({ error: "registration_unavailable", message: "This registration cannot be completed with the supplied details." }, 409, origin);
        }
        createdUser = row;
      } else {
        const inserted = await client.query(
          "INSERT INTO public.users(username,username_normalized,password_hash,status,role) VALUES($1,$2,$3,'pending','customer') RETURNING id,username,password_hash,status",
          [username, normalized, passwordDigest]
        );
        createdUser = inserted.rows[0];
      }

      await client.query(
        "INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,accepted_at,acceptance_source) VALUES($1,'legal-20261229-r3','legal-20261229-r3',NOW(),'registration') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",
        [createdUser.id]
      );

      const pendingResult = await client.query(
        "SELECT pay.id,pay.status,pay.provider_order_id,pay.checkout_url,pay.created_at,pay.amount_cents,sub.id AS subscription_id,sub.plan_id,p.name AS plan_name FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review' ORDER BY pay.created_at DESC LIMIT 2 FOR UPDATE OF pay,sub",
        [createdUser.id]
      );
      if (pendingResult.rows.length > 1) {
        await client.query("ROLLBACK");
        return json({ error: "duplicate_checkout_conflict", message: "More than one pending checkout exists for this account. Contact support before paying again." }, 409, origin);
      }
      const pending = pendingResult.rows[0] || null;
      if (pending && pending.plan_id !== planId) {
        await client.query("ROLLBACK");
        return json({ error: "checkout_plan_locked", message: "An existing payment is already associated with a different membership. Complete or resolve it before starting another checkout." }, 409, origin);
      }

      if (pending) {
        const checkoutUrl = pending.checkout_url || buildStripePaymentLink(STRIPE_PAYMENT_LINK, pending.provider_order_id);
        if (!pending.checkout_url) {
          await client.query("UPDATE public.payments SET checkout_url=$2 WHERE id=$1", [pending.id, checkoutUrl]);
        }
        payment = {
          id: pending.id, user_id: createdUser.id, subscription_id: pending.subscription_id,
          plan_id: pending.plan_id, provider: "stripe", provider_order_id: pending.provider_order_id,
          checkout_url: checkoutUrl, amount_cents: pending.amount_cents
        };
        reused = true;
      } else {
        const subscriptionResult = await client.query(
          "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency,billing_interval,cancel_at_period_end) VALUES($1,$2,'pending_review',$3,'BRL','monthly',FALSE) RETURNING id",
          [createdUser.id, plan.id, plan.price_cents]
        );
        const subscriptionId = subscriptionResult.rows[0].id;
        const orderId = randomUUID();
        const checkoutUrl = buildStripePaymentLink(STRIPE_PAYMENT_LINK, orderId);
        const paymentResult = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'stripe',$3,$4,$5,$6,'BRL','pending_review',NULL) RETURNING id,provider_order_id,checkout_url,amount_cents",
          [createdUser.id, subscriptionId, "pending:" + orderId, orderId, checkoutUrl, plan.price_cents]
        );
        payment = {
          ...paymentResult.rows[0], user_id: createdUser.id, subscription_id: subscriptionId,
          plan_id: plan.id, provider: "stripe"
        };
        await client.query(AUDIT_SQL.registrationCreated, [createdUser.id, plan.id, orderId]);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error.code === "23505") {
        return json({ error: "registration_unavailable", message: "This registration cannot be completed with the supplied details." }, 409, origin);
      }
      console.error("[hub-api] Stripe registration persistence failed", error.message);
      return json({ error: "account_record_failed", message: "The account and payment record could not be saved. No checkout was opened and no payment should be made." }, 503, origin);
    } finally {
      client.release();
    }

    try {
      await commitDirectoryRegistration(createdUser.id, createdUser.username, payment, "pending");
    } catch (error) {
      console.error("[hub-api] Stripe registration routing failed", error.message);
      return json({ error: "account_routing_unavailable", message: "Your pending account was saved, but account routing could not be completed. Retry this registration before paying." }, 503, origin);
    }

    const token = await createPendingRegistrationSession(createdUser.id,req);
    return json({
      ok: true, status: "awaiting_payment", existingCheckout: reused,
      orderReference: payment.provider_order_id, checkoutUrl: payment.checkout_url,
      amountCents: payment.amount_cents, currency: "BRL", accessDays: 30, renewal: "manual"
    }, reused ? 200 : 201, origin, {
      "Set-Cookie": buildSessionCookie(token, PENDING_SESSION_MAX_AGE)
    });
  };
}
