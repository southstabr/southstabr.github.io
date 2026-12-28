import { createHash, createHmac, timingSafeEqual } from "node:crypto";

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
    pool,json,STRIPE_WEBHOOK_SECRET,STRIPE_SECRET_KEY,STRIPE_PAYMENT_LINK_ID,
    STRIPE_PRICE_ID,STRIPE_PRODUCT_ID,AUDIT_SQL,onPaymentConfirmed=async()=>{}
  } = dependencies;
  async function updateEvent(eventRowId, status, result) {
    await pool.query("UPDATE public.payment_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",
      [eventRowId, status, JSON.stringify(result || {})]);
  }
  async function stripeWebhook(req) {
    if (!STRIPE_WEBHOOK_SECRET || !STRIPE_SECRET_KEY || !STRIPE_PAYMENT_LINK_ID || !STRIPE_PRICE_ID || !STRIPE_PRODUCT_ID) return json({error:"stripe_not_configured"},503);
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
    if(event.livemode !== true) return json({ok:true,ignored:true,reason:"test_mode_event"},200);
    const supported = new Set(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"]);
    if (!supported.has(event.type)) return json({ ok: true, ignored: true }, 200);
    const session = event.data?.object || {};
    const orderReference = typeof session.client_reference_id === "string" ? session.client_reference_id : "";
    const paymentResult = orderReference ? await pool.query(
      "SELECT pay.id,pay.user_id,pay.subscription_id,pay.status,pay.amount_cents,pay.currency,pay.provider_payment_id,pay.provider_order_id,p.code AS plan_code FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.provider='stripe' AND pay.provider_order_id=$1 LIMIT 1",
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
      await updateEvent(eventRowId, "processed", { reason: event.type });
      return json({ ok: true, pending: true }, 200);
    }
    if (event.type === "checkout.session.completed" && session.payment_status !== "paid") {
      await updateEvent(eventRowId, "processed", { reason: "awaiting_async_payment_confirmation" });
      return json({ ok: true, pending: true }, 200);
    }
    let verifiedSession, lineItems;
    try {
      const sessionId = typeof session.id === "string" ? session.id : "";
      if (!sessionId.startsWith("cs_")) throw new Error("Stripe Checkout Session ID is invalid.");
      const base = "https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(sessionId);
      const getStripe = async url => {
        const response = await fetch(url,{
          method:"GET",
          headers:{Authorization:"Bearer "+STRIPE_SECRET_KEY},
          signal:AbortSignal.timeout(12000)
        });
        const data = await response.json().catch(()=>({}));
        if(!response.ok)throw new Error("Stripe API verification failed with status "+response.status+".");
        return data;
      };
      [verifiedSession,lineItems] = await Promise.all([
        getStripe(base),
        getStripe(base+"/line_items?limit=10")
      ]);
    } catch(error) {
      await updateEvent(eventRowId,"failed",{reason:"stripe_api_verification_failed"});
      console.error("[hub-api] Stripe Checkout Session retrieval failed",error.message);
      return json({error:"stripe_api_verification_failed"},503);
    }
    const itemRows = Array.isArray(lineItems?.data) ? lineItems.data : [];
    const lineItem = itemRows.length === 1 ? itemRows[0] : null;
    const productId = typeof lineItem?.price?.product === "string" ? lineItem.price.product : lineItem?.price?.product?.id || "";
    const paymentIntentId = typeof verifiedSession.payment_intent === "string" ? verifiedSession.payment_intent :
      typeof verifiedSession.payment_intent?.id === "string" ? verifiedSession.payment_intent.id : "";
    const validSession =
      verifiedSession.id === session.id && verifiedSession.livemode === true &&
      verifiedSession.client_reference_id === orderReference &&
      verifiedSession.mode === "payment" && verifiedSession.status === "complete" &&
      verifiedSession.payment_status === "paid" && verifiedSession.payment_link === STRIPE_PAYMENT_LINK_ID &&
      verifiedSession.currency === "brl" && Number(verifiedSession.amount_total) === 1500 &&
      Boolean(paymentIntentId) && payment.plan_code === "essential-monthly" &&
      Number(payment.amount_cents) === 1500 && payment.currency === "BRL" &&
      lineItem?.quantity === 1 && lineItem?.price?.id === STRIPE_PRICE_ID &&
      productId === STRIPE_PRODUCT_ID && Number(lineItem?.price?.unit_amount) === 1500 &&
      String(lineItem?.price?.currency).toLowerCase() === "brl";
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
          await client.query("UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify({ alreadyConfirmed: true, checkoutSessionId: session.id })]);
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
          "UPDATE public.payments SET status='approved',provider_payment_id=$2,provider_transaction_id=$3,provider_invoice_slug=$4,provider_capture_method='stripe_checkout',provider_paid_amount_cents=$5,paid_at=NOW(),payment_confirmed_at=NOW() WHERE id=$1",
          [current.id, session.id, paymentIntentId, session.payment_link, Number(session.amount_total)]
        );
        await client.query(
          "UPDATE public.subscriptions SET status='active',current_period_start=NOW(),current_period_end=NOW()+INTERVAL '30 days',cancel_at_period_end=FALSE,updated_at=NOW() WHERE id=$1",
          [current.subscription_id]
        );
        await client.query("UPDATE public.users SET status='active',updated_at=NOW() WHERE id=$1", [current.user_id]);
        await client.query(AUDIT_SQL.paymentConfirmed, [current.id, current.provider_order_id, session.id, session.payment_link, Number(session.amount_total)]);
        await client.query("UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ checkoutSessionId: session.id, paymentIntentId, amountCents: Number(session.amount_total), accessDays: 30 })]);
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
