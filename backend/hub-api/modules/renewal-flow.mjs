import { buildStripePaymentLink } from "./stripe-checkout.mjs";
import {
  resolvePlanStripePaymentLink,
  stripePaymentLinkMatchesCheckoutUrl
} from "./stripe-payment-links.mjs";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createRenewalHandler(dependencies) {
  const {
    pool, bodyOf, json, identity, randomUUID, STRIPE_PAYMENT_LINK,
    STRIPE_PAYMENT_LINK_ID, STRIPE_PAYMENT_LINKS={}, AUDIT_SQL, commitDirectoryPayment
  } = dependencies;

  return async function createRenewalCheckout(req, origin) {
    const user = await identity(req);
    if (!user) return json({ error: "unauthorized", message: "Sign in before renewing your membership." }, 401, origin);
    const body = await bodyOf(req);
    const planId = typeof body.planId === "string" ? body.planId : "";
    if (!UUID.test(planId)) {
      return json({ error: "invalid_plan", message: "Choose a membership that is currently available." }, 400, origin);
    }

    const planResult = await pool.query(
      "SELECT id,code,name,price_cents,currency,billing_interval,is_active,is_purchasable,billing_mode,family_seats FROM public.plans WHERE id=$1 LIMIT 1",
      [planId]
    );
    const plan = planResult.rows[0];
    if (!plan || plan.is_active !== true || plan.is_purchasable !== true ||
        !Number.isSafeInteger(Number(plan.price_cents)) || Number(plan.price_cents)<100 ||
        plan.currency !== "BRL" || plan.billing_interval !== "monthly") {
      return json({ error: "plan_unavailable", message: "This membership is not currently available for purchase." }, 409, origin);
    }
    if (plan.billing_mode === "stripe_subscription") {
      return json({ error: "recurring_checkout_unavailable", message: "Automatic recurring billing is not enabled for this membership. No payment has been started." }, 503, origin);
    }
    const staticPaymentLink = resolvePlanStripePaymentLink(
      plan.code, STRIPE_PAYMENT_LINKS, STRIPE_PAYMENT_LINK, STRIPE_PAYMENT_LINK_ID
    );
    if (!staticPaymentLink) {
      return json({ error: "payment_service_unavailable", message: "A verified plan-specific Stripe checkout is not configured. No payment has been started." }, 503, origin);
    }

    const familyPlan=Number(plan.family_seats||0)>0;
    const client = await pool.connect();
    let payment = null;
    let reused = false;
    try {
      await client.query("BEGIN");
      const lockedUser = await client.query(
        "SELECT id,status,account_type FROM public.users WHERE id=$1 FOR UPDATE",
        [user.id]
      );
      if (!lockedUser.rowCount || lockedUser.rows[0].status !== "active" ||
          lockedUser.rows[0].account_type === "family_guest" ||
          familyPlan !== (lockedUser.rows[0].account_type === "family_owner")) {
        await client.query("ROLLBACK");
        return json({ error: "account_unavailable", message: "This account type cannot renew the selected membership. Family memberships must be purchased by the Family owner." }, 409, origin);
      }
      const active = await client.query(
        "SELECT sub.id FROM public.subscriptions sub WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) LIMIT 1",
        [user.id]
      );
      if (active.rowCount) {
        await client.query("ROLLBACK");
        return json({ error: "membership_still_active", message: "Your current membership is still active. Use the plan-change flow or renew after its end date." }, 409, origin);
      }
      const pendingResult = await client.query(
        "SELECT pay.id,pay.status,pay.provider_order_id,pay.checkout_url,pay.created_at,pay.amount_cents,sub.id AS subscription_id,sub.plan_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review' ORDER BY pay.created_at DESC LIMIT 2 FOR UPDATE OF pay,sub",
        [user.id]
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
        const checkoutUrl = stripePaymentLinkMatchesCheckoutUrl(
          pending.checkout_url, staticPaymentLink, pending.provider_order_id
        ) ? pending.checkout_url : buildStripePaymentLink(staticPaymentLink.url, pending.provider_order_id);
        if (checkoutUrl !== pending.checkout_url) {
          await client.query("UPDATE public.payments SET checkout_url=$2 WHERE id=$1", [pending.id, checkoutUrl]);
        }
        payment = {
          id: pending.id, user_id: user.id, subscription_id: pending.subscription_id,
          plan_id: pending.plan_id, provider: "stripe", provider_order_id: pending.provider_order_id,
          checkout_url: checkoutUrl, amount_cents: pending.amount_cents
        };
        reused = true;
      } else {
        const subscriptionResult = await client.query(
          "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency,billing_interval,cancel_at_period_end,billing_mode) VALUES($1,$2,'pending_review',$3,'BRL','monthly',FALSE,'manual') RETURNING id",
          [user.id, plan.id, plan.price_cents]
        );
        const subscriptionId = subscriptionResult.rows[0].id;
        const orderId = randomUUID();
        const checkoutUrl = buildStripePaymentLink(staticPaymentLink.url, orderId);
        const paymentResult = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'stripe',$3,$4,$5,$6,'BRL','pending_review',NULL) RETURNING id,provider_order_id,checkout_url,amount_cents",
          [user.id, subscriptionId, "pending:" + orderId, orderId, checkoutUrl, plan.price_cents]
        );
        payment = {
          ...paymentResult.rows[0], user_id: user.id, subscription_id: subscriptionId,
          plan_id: plan.id, provider: "stripe"
        };
        await client.query(AUDIT_SQL.renewalCheckoutCreated, [user.id, subscriptionId, plan.id, orderId]);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("[hub-api] Stripe renewal persistence failed", error.message);
      return json({ error: "renewal_record_failed", message: "The renewal order could not be saved. No checkout was opened and no payment should be made." }, 503, origin);
    } finally {
      client.release();
    }
    try {
      await commitDirectoryPayment(user.id, payment);
    } catch (error) {
      console.error("[hub-api] Stripe renewal routing failed", error.message);
      return json({ error: "payment_routing_unavailable", message: "The renewal order was saved, but account routing could not be completed. Retry before paying." }, 503, origin);
    }
    return json({
      ok: true, status: "awaiting_payment", existingCheckout: reused,
      orderReference: payment.provider_order_id, checkoutUrl: payment.checkout_url,
      amountCents: payment.amount_cents, currency: "BRL", accessDays: 30, renewal: "manual"
    }, reused ? 200 : 201, origin);
  };
}
