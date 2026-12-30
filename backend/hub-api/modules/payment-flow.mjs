import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { stripeEventMatchesConfiguredMode } from "./stripe-mode.mjs";

export function verifyStripeWebhookSignature(rawBody, signatureHeader, secret, now = Date.now(), toleranceSeconds = 300) {
  if (typeof rawBody !== "string" || typeof signatureHeader !== "string" || !secret) return false;
  const fields = signatureHeader.split(",").map(part => part.trim().split("=", 2));
  const timestamp = fields.find(([key]) => key === "t")?.[1];
  const signatures = fields.filter(([key]) => key === "v1").map(([, value]) => value).filter(Boolean);
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(Math.floor(now / 1000) - seconds) > toleranceSeconds) return false;
  const expected = createHmac("sha256", secret).update(timestamp + "." + rawBody, "utf8").digest();
  return signatures.some(value => {
    if (!/^[a-f0-9]{64}$/i.test(value)) return false;
    const supplied = Buffer.from(value, "hex");
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  });
}

export function createPaymentHandlers(dependencies) {
  const {
    pool,json,STRIPE_WEBHOOK_SECRET,STRIPE_PAYMENT_LINK_ID,STRIPE_SECRET_KEY="",
    AUDIT_SQL,onPaymentConfirmed=async()=>{},onChargeWebhook=async()=>null
  } = dependencies;
  async function updateEvent(eventRowId, status, result) {
    await pool.query("UPDATE public.payment_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",
      [eventRowId, status, JSON.stringify(result || {})]);
  }
  async function stripeWebhook(req) {
    if (!STRIPE_WEBHOOK_SECRET || (!STRIPE_PAYMENT_LINK_ID && !STRIPE_SECRET_KEY)) return json({error:"stripe_not_configured"},503);
    const rawBody = await req.text();
    if (rawBody.length > 1024 * 1024) return json({ error: "payload_too_large" }, 413);
    if (!verifyStripeWebhookSignature(rawBody, req.headers.get("stripe-signature") || "", STRIPE_WEBHOOK_SECRET)) {
      return json({ error: "invalid_signature" }, 400);
    }
    let event;
    try { event = JSON.parse(rawBody); } catch { return json({ error: "invalid_event_json" }, 400); }
    if (typeof event.id !== "string" || !event.id.startsWith("evt_") || typeof event.type !== "string") {
      return json({ error: "invalid_event" }, 400);
    }
    if(!stripeEventMatchesConfiguredMode(event,STRIPE_SECRET_KEY)) return json({ok:true,ignored:true,reason:"livemode_mismatch"},200);
    const supported = new Set(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired","charge.refunded"]);
    if (!supported.has(event.type)) return json({ ok: true, ignored: true }, 200);
    const session = event.data?.object || {};
    const chargeOutcome=await onChargeWebhook(event);
    if(chargeOutcome)return json(chargeOutcome,200);
    const orderReference = typeof session.client_reference_id === "string" ? session.client_reference_id : "";
    const paymentResult = orderReference ? await pool.query(
      "SELECT pay.id,pay.user_id,pay.subscription_id,pay.status,pay.amount_cents,pay.currency,pay.provider_payment_id,pay.provider_order_id,p.code AS plan_code,p.id AS plan_id,p.stripe_product_id,p.stripe_price_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.provider='stripe' AND pay.provider_order_id=$1 LIMIT 1",
      [orderReference]
    ) : { rows: [] };
    const payment = paymentResult.rows[0] || null;
    const payloadHash = createHash("sha256").update(rawBody).digest("hex");
    const insertedEvent = await pool.query(
      "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,payload_sha256,processing_status,received_at) VALUES('stripe',$1,$2,$3,$4,'received',NOW()) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW() WHERE public.payment_events.processing_status IN ('received','failed') RETURNING id",
      [event.id, payment?.id || null, event.type, payloadHash]
    );
    if (!insertedEvent.rowCount) return json({ ok: true, duplicate: true }, 200);
    const eventRowId = insertedEvent.rows[0].id;
    if (!payment) {
      await updateEvent(eventRowId, "ignored", { reason: "order_reference_not_found" });
      return json({ ok: true, ignored: true }, 200);
    }
    if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
      const client = await pool.connect();
      let expired = false;
      try {
        await client.query("BEGIN");
        const locked = await client.query(
          "SELECT pay.id,pay.status,pay.subscription_id FROM public.payments pay WHERE pay.id=$1 FOR UPDATE",
          [payment.id]
        );
        const current = locked.rows[0];
        if (!current) {
          await client.query(
            "UPDATE public.payment_events SET processing_status='ignored',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify({ reason: "payment_record_disappeared" })]
          );
          await client.query("COMMIT");
          return json({ ok: true, ignored: true }, 200);
        }
        if (current.status === "pending_review") {
          await client.query(
            "UPDATE public.payments SET status='expired' WHERE id=$1 AND status='pending_review'",
            [current.id]
          );
          await client.query(
            "UPDATE public.subscriptions SET status='expired',updated_at=NOW() WHERE id=$1 AND status='pending_review'",
            [current.subscription_id]
          );
          expired = true;
        }
        await client.query(
          "UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ reason: event.type, paymentExpired: expired })]
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        await updateEvent(eventRowId, "failed", { reason: "checkout_expiry_processing_failed" }).catch(() => {});
        console.error("[hub-api] Stripe checkout expiry processing failed", error.message);
        return json({ error: "payment_expiry_processing_failed" }, 500);
      } finally {
        client.release();
      }
      return json({ ok: true, expired }, 200);
    }
    if (event.type === "checkout.session.completed" && session.payment_status !== "paid") {
      await updateEvent(eventRowId, "processed", { reason: "awaiting_async_payment_confirmation" });
      return json({ ok: true, pending: true }, 200);
    }
    const sessionId = typeof session.id === "string" ? session.id : "";
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent :
      typeof session.payment_intent?.id === "string" ? session.payment_intent.id : "";
    const customerId=typeof session.customer==="string"?session.customer:
      typeof session.customer?.id==="string"?session.customer.id:"";
    // The event body is authenticated with Stripe's timestamped HMAC above.
    // The fixed Payment Link, live-mode flag, exact amount/currency, order reference,
    // completed payment state and pending Essential order jointly identify this purchase.
    const legacyPaymentLink = session.payment_link === STRIPE_PAYMENT_LINK_ID &&
      payment.plan_code === "essential-monthly" && Number(payment.amount_cents) === 1500 && payment.currency === "BRL";
    const apiCreatedCheckout = !session.payment_link &&
      session.metadata?.source === "southstabr_core" &&
      session.metadata?.payment_id === payment.id &&
      session.metadata?.plan_id === payment.plan_id &&
      session.metadata?.user_id === payment.user_id;
    const validSession =
      sessionId.startsWith("cs_") && stripeEventMatchesConfiguredMode({livemode:session.livemode},STRIPE_SECRET_KEY) &&
      session.client_reference_id === orderReference &&
      session.mode === "payment" && session.status === "complete" &&
      session.payment_status === "paid" &&
      (legacyPaymentLink || apiCreatedCheckout) &&
      String(session.currency || "").toLowerCase() === String(payment.currency || "").toLowerCase() &&
      Number(session.amount_total) === Number(payment.amount_cents) &&
      paymentIntentId.startsWith("pi_");
    if (!validSession) {
      await updateEvent(eventRowId, "manual_review", { reason: "checkout_session_does_not_match_essential_order" });
      return json({ ok: true, manualReview: true }, 200);
    }
    const client = await pool.connect();
    let confirmedUserId = null;
    let alreadyConfirmed = false;
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        "SELECT pay.id,pay.user_id,pay.subscription_id,pay.status,pay.provider_payment_id,pay.provider_transaction_id,pay.provider_order_id,pay.amount_cents,pay.currency FROM public.payments pay WHERE pay.id=$1 FOR UPDATE",
        [payment.id]
      );
      const current = locked.rows[0];
      if (!current) {
        await client.query("ROLLBACK");
        await updateEvent(eventRowId, "ignored", { reason: "payment_record_disappeared" });
        return json({ ok: true, ignored: true }, 200);
      }
      if (current.status === "approved") {
        if (current.provider_payment_id === session.id) {
          alreadyConfirmed = true;
          confirmedUserId = current.user_id;
          if(customerId){
            await client.query("UPDATE public.payments SET provider_customer_id=COALESCE(provider_customer_id,$2),provider_product_id=COALESCE(provider_product_id,$3),provider_price_id=COALESCE(provider_price_id,$4) WHERE id=$1",[current.id,customerId,payment.stripe_product_id,payment.stripe_price_id]);
            await client.query("INSERT INTO public.billing_customers(user_id,provider,provider_customer_id,currency) VALUES($1,'stripe',$2,'BRL') ON CONFLICT(provider,provider_customer_id) DO NOTHING",[current.user_id,customerId]);
          }
          await client.query("UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify({ alreadyConfirmed: true, checkoutSessionId: session.id,customerId:customerId||null })]);
          await client.query("COMMIT");
        } else {
          await client.query("UPDATE public.payment_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify({ reason: "second_paid_checkout_for_same_order", checkoutSessionId: session.id })]);
          await client.query("COMMIT");
          return json({ ok: true, manualReview: true }, 200);
        }
      } else if (!["pending_review","expired"].includes(current.status)) {
        await client.query("UPDATE public.payment_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ reason: "payment_not_eligible_for_approval", status: current.status })]);
        await client.query("COMMIT");
        return json({ ok: true, manualReview: true }, 200);
      } else {
        await client.query(
          "UPDATE public.payments SET status='approved',provider_payment_id=$2,provider_transaction_id=$3,provider_invoice_slug=$4,provider_capture_method='stripe_checkout',provider_paid_amount_cents=$5,provider_customer_id=$6,provider_product_id=$7,provider_price_id=$8,paid_at=NOW(),payment_confirmed_at=NOW() WHERE id=$1",
          [current.id, session.id, paymentIntentId, session.payment_link, Number(session.amount_total),customerId||null,payment.stripe_product_id,payment.stripe_price_id]
        );
        if(customerId){
          await client.query("INSERT INTO public.billing_customers(user_id,provider,provider_customer_id,currency) VALUES($1,'stripe',$2,'BRL') ON CONFLICT(provider,provider_customer_id) DO NOTHING",[current.user_id,customerId]);
        }
        await client.query(
          "UPDATE public.subscriptions SET status='active',current_period_start=NOW(),current_period_end=NOW()+INTERVAL '30 days',cancel_at_period_end=FALSE,updated_at=NOW() WHERE id=$1",
          [current.subscription_id]
        );
        await client.query("UPDATE public.users SET status='active',updated_at=NOW() WHERE id=$1", [current.user_id]);
        await client.query(AUDIT_SQL.paymentConfirmed, [current.id, current.provider_order_id, session.id, session.payment_link, Number(session.amount_total)]);
        await client.query("UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ checkoutSessionId: session.id, paymentIntentId, customerId:customerId||null, amountCents: Number(session.amount_total), accessDays: 30 })]);
        confirmedUserId = current.user_id;
        await client.query("COMMIT");
      }
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      await updateEvent(eventRowId, "failed", { reason: "database_processing_failed" }).catch(() => {});
      console.error("[hub-api] Stripe webhook processing failed", error.message);
      return json({ error: "payment_processing_failed" }, 500);
    } finally {
      client.release();
    }
    try {
      if (confirmedUserId) await onPaymentConfirmed(confirmedUserId);
    } catch (error) {
      await updateEvent(eventRowId, "failed", { reason: "account_directory_sync_failed" }).catch(() => {});
      console.error("[hub-api] Stripe account directory sync failed", error.message);
      return json({ error: "account_activation_sync_failed" }, 500);
    }
    return json({ ok: true, confirmed: true, alreadyConfirmed }, 200);
  }
  return { stripeWebhook };
}
