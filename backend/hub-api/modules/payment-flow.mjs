import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { stripeEventMatchesConfiguredMode } from "./stripe-mode.mjs";
import { resolvePlanStripePaymentLink } from "./stripe-payment-links.mjs";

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
    pool,json,STRIPE_WEBHOOK_SECRET,STRIPE_PAYMENT_LINK,STRIPE_PAYMENT_LINK_ID,STRIPE_PAYMENT_LINKS={},STRIPE_SECRET_KEY="",
    AUDIT_SQL,onPaymentConfirmed=async()=>{},onChargeWebhook=async()=>null
  } = dependencies;
  async function updateEvent(eventRowId, status, result) {
    await pool.query("UPDATE public.payment_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",
      [eventRowId, status, JSON.stringify(result || {})]);
  }
  async function handleRecurringInvoice(event, invoice) {
    const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription :
      typeof invoice.subscription?.id === "string" ? invoice.subscription.id : "";
    const invoiceId = typeof invoice.id === "string" ? invoice.id : "";
    if (!subscriptionId.startsWith("sub_") || !invoiceId.startsWith("in_")) {
      return { ok:true, ignored:true, reason:"invalid_recurring_invoice_reference" };
    }

    const lookup = await pool.query(
      "SELECT s.id,s.user_id,s.plan_id,s.status,s.price_cents,s.currency,s.provider_subscription_id,s.provider_customer_id,s.billing_mode,p.code AS plan_code,p.stripe_recurring_price_id FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.provider_subscription_id=$1 LIMIT 1",
      [subscriptionId]
    );
    const subscription = lookup.rows[0] || null;
    if (!subscription || subscription.billing_mode !== "stripe_subscription" || !subscription.stripe_recurring_price_id) {
      return { ok:true, ignored:true, reason:"recurring_subscription_not_mapped" };
    }

    const eventHash = createHash("sha256").update(JSON.stringify(event)).digest("hex");
    const priorPayment = await pool.query("SELECT id FROM public.payments WHERE provider_invoice_id=$1 LIMIT 1", [invoiceId]);
    const eventInsert = await pool.query(
      "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,payload_sha256,processing_status,received_at) VALUES('stripe',$1,$2,$3,$4,'received',NOW()) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE (public.payment_events.processing_status='failed' OR (public.payment_events.processing_status='received' AND public.payment_events.received_at < NOW()-INTERVAL '15 minutes')) AND public.payment_events.payload_sha256=EXCLUDED.payload_sha256 RETURNING id",
      [event.id, priorPayment.rows[0]?.id || null, event.type, eventHash]
    );
    if (!eventInsert.rowCount) return { ok:true, duplicate:true };
    const eventRowId = eventInsert.rows[0].id;
    const finish = (status, result, paymentId = null) => pool.query(
      "UPDATE public.payment_events SET payment_id=COALESCE($2,payment_id),processing_status=$3,processed_at=NOW(),result=$4::jsonb WHERE id=$1",
      [eventRowId,paymentId,status,JSON.stringify(result || {})]
    );

    // The first subscription invoice is included in the Checkout purchase record.
    // Only cycle invoices create a new ledger payment, preventing double booking.
    if (invoice.billing_reason === "subscription_create") {
      await finish("processed",{initialSubscriptionInvoice:true,coveredByCheckout:true});
      return { ok:true, processed:true, initialSubscriptionInvoice:true };
    }

    const lines = Array.isArray(invoice.lines?.data) ? invoice.lines.data : [];
    const recurringLines = lines.filter(line => {
      const priceId = typeof line.price === "string" ? line.price :
        line.price?.id || line.pricing?.price_details?.price;
      return priceId === subscription.stripe_recurring_price_id && line.type === "subscription";
    });
    const period = recurringLines[0]?.period || lines[0]?.period || {};
    const periodStart = Number(period.start || invoice.period_start);
    const periodEnd = Number(period.end || invoice.period_end);
    const currency = String(invoice.currency || "").toUpperCase();
    const expectedAmount = Number(subscription.price_cents);
    const providerCustomerId = typeof invoice.customer === "string" ? invoice.customer :
      typeof invoice.customer?.id === "string" ? invoice.customer.id : null;
    const lineAmount = recurringLines.reduce((sum,line)=>sum+Number(line.amount||0),0);
    const paid = event.type === "invoice.paid";
    const invoiceAmount = Number(paid ? invoice.amount_paid : invoice.amount_due);
    const valid = ["subscription_cycle","subscription_update"].includes(invoice.billing_reason) &&
      recurringLines.length === 1 && lines.length === 1 &&
      Number.isSafeInteger(expectedAmount) && expectedAmount > 0 &&
      Number.isSafeInteger(invoiceAmount) && invoiceAmount === expectedAmount &&
      lineAmount === expectedAmount && currency === String(subscription.currency).trim().toUpperCase() &&
      Number.isSafeInteger(periodStart) && Number.isSafeInteger(periodEnd) && periodEnd > periodStart &&
      (!subscription.provider_customer_id || subscription.provider_customer_id === providerCustomerId);

    if (!valid) {
      await finish("manual_review",{reason:"recurring_invoice_does_not_match_subscription",billingReason:invoice.billing_reason||null,
        amount:invoiceAmount,currency,expectedAmount,recurringPriceId:subscription.stripe_recurring_price_id});
      return { ok:true, manualReview:true, reason:"recurring_invoice_mismatch" };
    }

    const client = await pool.connect();
    let paymentId = null;
    let syncUserId = null;
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        "SELECT s.id,s.user_id,s.status,s.price_cents,s.currency,s.provider_customer_id,s.provider_subscription_id,s.billing_mode,p.stripe_recurring_price_id FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.id=$1 FOR UPDATE OF s",
        [subscription.id]
      );
      const current = locked.rows[0];
      if (!current || current.billing_mode !== "stripe_subscription" ||
          current.provider_subscription_id !== subscriptionId ||
          current.stripe_recurring_price_id !== subscription.stripe_recurring_price_id ||
          Number(current.price_cents) !== expectedAmount ||
          (current.provider_customer_id && current.provider_customer_id !== providerCustomerId)) {
        await client.query("ROLLBACK");
        await finish("manual_review",{reason:"subscription_changed_during_invoice_processing"});
        return { ok:true, manualReview:true };
      }
      const existing = await client.query(
        "SELECT id,status FROM public.payments WHERE provider_invoice_id=$1 FOR UPDATE",
        [invoiceId]
      );
      const paymentIntentId = typeof invoice.payment_intent === "string" ? invoice.payment_intent :
        typeof invoice.payment_intent?.id === "string" ? invoice.payment_intent.id : null;
      const paidAt = Number(invoice.status_transitions?.paid_at || invoice.created || Math.floor(Date.now()/1000));
      const dueAt = invoice.due_date ? new Date(Number(invoice.due_date)*1000).toISOString() : null;
      const invoiceUrl = typeof invoice.hosted_invoice_url === "string" ? invoice.hosted_invoice_url : null;
      if (existing.rowCount) {
        paymentId = existing.rows[0].id;
        if (paid) {
          await client.query(
            "UPDATE public.payments SET status='approved',amount_cents=$2,currency=$3,provider_payment_id=$4,provider_transaction_id=$5,provider_paid_amount_cents=$2,payment_confirmed_at=to_timestamp($6),paid_at=to_timestamp($6),provider_receipt_url=COALESCE($7,provider_receipt_url) WHERE id=$1 AND provider_invoice_id=$8",
            [paymentId,invoiceAmount,currency,invoiceId,paymentIntentId,paidAt,invoiceUrl,invoiceId]
          );
        } else {
          await client.query(
            "UPDATE public.payments SET status=CASE WHEN status='approved' THEN status ELSE 'pending_review' END,due_at=COALESCE($2,due_at),provider_receipt_url=COALESCE($3,provider_receipt_url) WHERE id=$1 AND provider_invoice_id=$4",
            [paymentId,dueAt,invoiceUrl,invoiceId]
          );
        }
      } else {
        const inserted = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_invoice_id,provider_transaction_id,amount_cents,currency,status,due_at,paid_at,payment_confirmed_at,provider_paid_amount_cents,provider_receipt_url) VALUES($1,$2,'stripe',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id",
          [current.user_id,current.id,invoiceId,invoiceId,paymentIntentId,invoiceAmount,currency,paid?"approved":"pending_review",
            dueAt,
            paid?new Date(paidAt*1000).toISOString():null,
            paid?new Date(paidAt*1000).toISOString():null,
            paid?invoiceAmount:null,invoiceUrl]
        );
        paymentId = inserted.rows[0].id;
      }
      const periodStartIso = new Date(periodStart*1000).toISOString();
      const periodEndIso = new Date(periodEnd*1000).toISOString();
      const effectivePaid = paid || existing.rows[0]?.status === "approved";
      await client.query(
        "UPDATE public.subscriptions SET status=$2,current_period_start=$3,current_period_end=$4,next_billing_at=$4,provider_customer_id=COALESCE(provider_customer_id,$5),updated_at=NOW() WHERE id=$1",
        [current.id,effectivePaid?"active":"past_due",periodStartIso,periodEndIso,providerCustomerId]
      );
      await client.query(
        "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,$2,'subscription',$3,$4::jsonb)",
        [current.user_id,paid?"subscription_invoice_paid":"subscription_invoice_payment_failed",current.id,
          JSON.stringify({invoiceId,amountCents:invoiceAmount,currency,periodStart:periodStartIso,periodEnd:periodEndIso,paymentId})]
      );
      await finish("processed",{invoiceId,paid,amountCents:invoiceAmount,periodStart:periodStartIso,periodEnd:periodEndIso},paymentId);
      await client.query("COMMIT");
      if(paid)syncUserId=current.user_id;
    } catch (error) {
      await client.query("ROLLBACK").catch(()=>{});
      await finish("failed",{reason:"recurring_invoice_database_processing_failed"}).catch(()=>{});
      console.error("[hub-api] recurring Stripe invoice processing failed",error.message);
      return { ok:false, error:"recurring_invoice_processing_failed" };
    } finally {
      client.release();
    }
    try {
      if(syncUserId) await onPaymentConfirmed(syncUserId);
    } catch (error) {
      console.error("[hub-api] recurring subscription directory sync failed",error.message);
      return {ok:false,error:"recurring_subscription_sync_failed"};
    }
    return {ok:true,processed:true,paid,paymentId};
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
    const supported = new Set(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired","charge.refunded","invoice.paid","invoice.payment_failed"]);
    if (!supported.has(event.type)) return json({ ok: true, ignored: true }, 200);
    const session = event.data?.object || {};
    if(event.type==="invoice.paid"||event.type==="invoice.payment_failed"){
      const recurring=await handleRecurringInvoice(event,session);
      return json(recurring,recurring?.ok===false?500:200);
    }
    const chargeOutcome=await onChargeWebhook(event);
    if(chargeOutcome)return json(chargeOutcome,200);
    const orderReference = typeof session.client_reference_id === "string" ? session.client_reference_id : "";
    const paymentResult = orderReference ? await pool.query(
      "SELECT pay.id,pay.user_id,pay.subscription_id,pay.status,pay.amount_cents,pay.currency,pay.provider_payment_id,pay.provider_order_id,p.code AS plan_code,p.id AS plan_id,p.stripe_product_id,p.stripe_price_id,p.stripe_recurring_price_id,sub.billing_mode AS billing_mode FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.provider='stripe' AND pay.provider_order_id=$1 LIMIT 1",
      [orderReference]
    ) : { rows: [] };
    const payment = paymentResult.rows[0] || null;
    const payloadHash = createHash("sha256").update(rawBody).digest("hex");
    const insertedEvent = await pool.query(
      "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,payload_sha256,processing_status,received_at) VALUES('stripe',$1,$2,$3,$4,'received',NOW()) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE (public.payment_events.processing_status='failed' OR (public.payment_events.processing_status='received' AND public.payment_events.received_at < NOW()-INTERVAL '15 minutes')) AND public.payment_events.payload_sha256=EXCLUDED.payload_sha256 RETURNING id",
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
    // completed payment state and pending plan order jointly identify this purchase.
    const configuredPlanPaymentLink = resolvePlanStripePaymentLink(
      payment.plan_code, STRIPE_PAYMENT_LINKS, STRIPE_PAYMENT_LINK, STRIPE_PAYMENT_LINK_ID
    );
    const legacyPaymentLink = Boolean(configuredPlanPaymentLink) &&
      session.payment_link === configuredPlanPaymentLink.id &&
      payment.billing_mode !== "stripe_subscription";
    const recurringPaymentLink = configuredPlanPaymentLink?.id === session.payment_link &&
      payment.billing_mode === "stripe_subscription" &&
      typeof payment.stripe_recurring_price_id === "string" && payment.stripe_recurring_price_id.startsWith("price_") &&
      typeof session.subscription === "string" && session.subscription.startsWith("sub_");
    const apiCreatedCheckout = !session.payment_link &&
      session.metadata?.source === "southstabr_core" &&
      session.metadata?.payment_id === payment.id &&
      session.metadata?.plan_id === payment.plan_id &&
      session.metadata?.user_id === payment.user_id;
    const validPaymentFields = sessionId.startsWith("cs_") &&
      stripeEventMatchesConfiguredMode({livemode:session.livemode},STRIPE_SECRET_KEY) &&
      session.client_reference_id === orderReference && session.status === "complete" &&
      session.payment_status === "paid" &&
      String(session.currency || "").toLowerCase() === String(payment.currency || "").toLowerCase() &&
      Number(session.amount_total) === Number(payment.amount_cents);
    const validSession = validPaymentFields && (
      (legacyPaymentLink && session.mode === "payment" && paymentIntentId.startsWith("pi_")) ||
      (apiCreatedCheckout && session.mode === "payment" && paymentIntentId.startsWith("pi_")) ||
      (recurringPaymentLink && session.mode === "subscription")
    );
    if (!validSession) {
      await updateEvent(eventRowId, "manual_review", { reason: "checkout_session_does_not_match_plan_order" });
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
          [current.id, session.id, paymentIntentId||null, session.payment_link, Number(session.amount_total),customerId||null,payment.stripe_product_id,recurringPaymentLink?payment.stripe_recurring_price_id:payment.stripe_price_id]
        );
        if(customerId){
          await client.query("INSERT INTO public.billing_customers(user_id,provider,provider_customer_id,currency) VALUES($1,'stripe',$2,'BRL') ON CONFLICT(provider,provider_customer_id) DO NOTHING",[current.user_id,customerId]);
        }
        await client.query(
          recurringPaymentLink
            ? "UPDATE public.subscriptions SET status='active',current_period_start=to_timestamp($2),current_period_end=to_timestamp($2)+INTERVAL '1 month',next_billing_at=to_timestamp($2)+INTERVAL '1 month',billing_day=EXTRACT(DAY FROM (to_timestamp($2) AT TIME ZONE 'America/Fortaleza'))::smallint,billing_timezone='America/Fortaleza',billing_mode='stripe_subscription',provider_subscription_id=$3,provider_customer_id=$4,cancel_at_period_end=FALSE,updated_at=NOW() WHERE id=$1"
            : "UPDATE public.subscriptions SET status='active',current_period_start=NOW(),current_period_end=NOW()+INTERVAL '30 days',cancel_at_period_end=FALSE,updated_at=NOW() WHERE id=$1",
          recurringPaymentLink
            ? [current.subscription_id,Number(session.created||Math.floor(Date.now()/1000)),session.subscription,customerId||null]
            : [current.subscription_id]
        );
        await client.query("UPDATE public.users SET status='active',updated_at=NOW() WHERE id=$1", [current.user_id]);
        await client.query(AUDIT_SQL.paymentConfirmed, [current.id, current.provider_order_id, session.id, session.payment_link, Number(session.amount_total)]);
        await client.query("UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ checkoutSessionId: session.id, paymentIntentId:paymentIntentId||null, customerId:customerId||null, amountCents: Number(session.amount_total), accessDays:30, billingMode:recurringPaymentLink?"stripe_subscription":"manual",providerSubscriptionId:recurringPaymentLink?session.subscription:null })]);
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
