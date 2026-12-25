import { webhookEventType, webhookEventId, webhookPayloadHash } from "./security-identifiers.mjs";

export function createPaymentHandlers(dependencies) {
  const {
    pool,bodyOf,json,INFINITEPAY_API,getSessionForRequest,extendSession,
    SESSION_MAX_AGE,buildSessionCookie,AUDIT_SQL
  } = dependencies;

  async function requestInfinitePayStatus(orderNsu, transactionNsu, invoiceSlug) {
    const apiKey = process.env.INFINITEPAY_API_KEY;
    const handle = process.env.INFINITEPAY_HANDLE;
    if (!apiKey || !handle) throw new Error("InfinitePay payment verification is not configured.");
    const response = await fetch(INFINITEPAY_API + "/payment_check", {
      method:"POST",
      headers:{"Content-Type":"application/json","X-Api-Key":apiKey},
      body:JSON.stringify({handle,order_nsu:orderNsu,transaction_nsu:transactionNsu,slug:invoiceSlug}),
      signal:AbortSignal.timeout(12000)
    });
    const result = await response.json().catch(()=>({}));
    return {httpOk:response.ok,result};
  }
  
  async function confirmInfinitePayPayment(orderNsu, transactionNsu, invoiceSlug, receiptUrl, captureMethod) {
    if (!orderNsu || !transactionNsu || !invoiceSlug) return {ok:false,reason:"missing_payment_reference"};
    const existing = await pool.query(
      "SELECT p.id,p.status,p.amount_cents,p.user_id,p.subscription_id,p.provider_invoice_slug,p.provider_transaction_id FROM public.payments p WHERE p.provider='infinitepay' AND p.provider_order_id=$1 LIMIT 1",
      [orderNsu]
    );
    const payment = existing.rows[0];
    if (!payment) return {ok:false,reason:"unknown_order"};
  
    // Never let an already-paid order authenticate someone with mismatched or guessed return parameters.
    if (payment.status === "approved") {
      if (payment.provider_transaction_id !== transactionNsu || payment.provider_invoice_slug !== invoiceSlug)
        return {ok:false,reason:"payment_reference_mismatch"};
      return {ok:true,alreadyConfirmed:true,userId:payment.user_id};
    }
    if (payment.provider_invoice_slug && payment.provider_invoice_slug !== invoiceSlug)
      return {ok:false,reason:"invoice_reference_mismatch"};
  
    const checked = await requestInfinitePayStatus(orderNsu,transactionNsu,invoiceSlug);
    const result = checked.result;
    if (!checked.httpOk || result.success !== true || result.paid !== true)
      return {ok:false,reason:"payment_not_confirmed"};
    if (Number(result.amount) !== Number(payment.amount_cents))
      return {ok:false,reason:"amount_mismatch"};
  
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        "SELECT id,status,user_id,subscription_id,amount_cents,provider_invoice_slug,provider_transaction_id FROM public.payments WHERE id=$1 FOR UPDATE",
        [payment.id]
      );
      const row = locked.rows[0];
      if (row.status === "approved") {
        const sameReference = row.provider_transaction_id === transactionNsu && row.provider_invoice_slug === invoiceSlug;
        await client.query("COMMIT");
        return sameReference ? {ok:true,alreadyConfirmed:true,userId:row.user_id} : {ok:false,reason:"payment_reference_mismatch"};
      }
      if (row.provider_invoice_slug && row.provider_invoice_slug !== invoiceSlug) {
        await client.query("ROLLBACK");
        return {ok:false,reason:"invoice_reference_mismatch"};
      }
      if (Number(row.amount_cents) !== Number(result.amount)) {
        await client.query("ROLLBACK");
        return {ok:false,reason:"amount_mismatch"};
      }
      const updated = await client.query(
        "UPDATE public.payments SET status='approved',paid_at=NOW(),payment_confirmed_at=NOW(),provider_transaction_id=$2,provider_invoice_slug=$3,provider_capture_method=$4,provider_paid_amount_cents=$5,provider_receipt_url=$6 WHERE id=$1 AND status='pending_review' RETURNING id",
        [row.id,transactionNsu,invoiceSlug,String(result.capture_method || captureMethod || "").slice(0,40),Number(result.paid_amount || result.amount),typeof receiptUrl==="string" && /^https:\/\//.test(receiptUrl)?receiptUrl:null]
      );
      if (!updated.rowCount) {
        await client.query("ROLLBACK");
        return {ok:false,reason:"payment_state_changed"};
      }
      await client.query(
        "UPDATE public.subscriptions sub SET status='active',starts_at=NOW(),current_period_start=NOW(),current_period_end=CASE WHEN p.billing_interval='yearly' THEN NOW()+INTERVAL '1 year' ELSE NOW()+INTERVAL '1 month' END,updated_at=NOW() FROM public.plans p WHERE sub.id=$1 AND p.id=sub.plan_id",
        [row.subscription_id]
      );
      await client.query("UPDATE public.users SET status='active',updated_at=NOW() WHERE id=$1 AND status='pending'",[row.user_id]);
      await client.query(AUDIT_SQL.paymentConfirmed,[row.id,orderNsu,transactionNsu,invoiceSlug,Number(result.amount)]);
      await client.query("COMMIT");
      return {ok:true,alreadyConfirmed:false,userId:row.user_id};
    } catch (error) {
      await client.query("ROLLBACK").catch(()=>{});
      if (error.code === "23505") return {ok:false,reason:"transaction_already_used"};
      throw error;
    } finally { client.release(); }
  }
  
  async function verifyPayment(req, origin) {
    const body = await bodyOf(req);
    const browserSession = await getSessionForRequest(req);
    const result = await confirmInfinitePayPayment(
      typeof body.order_nsu === "string" ? body.order_nsu : "",
      typeof body.transaction_nsu === "string" ? body.transaction_nsu : "",
      typeof body.slug === "string" ? body.slug : "",
      typeof body.receipt_url === "string" ? body.receipt_url : "",
      typeof body.capture_method === "string" ? body.capture_method : ""
    );
    if (!result.ok)
      return json({ok:false,status:"pending",reason:result.reason,message:"The payment is not yet confirmed. Access will be enabled only after InfinitePay verifies the transaction."},409,origin);

    // The InfinitePay return parameters confirm payment, but cannot by themselves authenticate a browser.
    if (!browserSession)
      return json({ok:true,status:"approved",signedIn:false,
        message:"Payment confirmed and your account is active. Sign in with your username and password to continue."},200,origin);
    if (browserSession.user_id !== result.userId)
      return json({error:"checkout_session_mismatch",message:"This payment belongs to a different account session. Sign in with the account used to create the checkout."},403,origin);

    await extendSession(browserSession.id);
    await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1 AND status='active'",[result.userId]);
    await pool.query(
      "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'user_signed_in_after_payment','user',$1,jsonb_build_object('provider','infinitepay'))",
      [result.userId]
    );
    return json({
      ok:true,status:"approved",signedIn:true,alreadyConfirmed:!!result.alreadyConfirmed,
      message:"Payment confirmed. Your account is active and you are now signed in."
    },200,origin,{"Set-Cookie":buildSessionCookie(browserSession.token,SESSION_MAX_AGE)});
  }
  
  async function applyNegativeInfinitePayEvent(payment, eventType, transactionNsu, invoiceSlug, checked) {
    const result = checked?.result || {};
    if (checked?.httpOk !== true || result.success !== true || result.paid !== false || Number(result.amount) !== Number(payment.amount_cents))
      return {applied:false,reason:"negative_event_not_independently_verified"};
  
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        "SELECT id,status,user_id,subscription_id,amount_cents,provider_transaction_id,provider_invoice_slug FROM public.payments WHERE id=$1 FOR UPDATE",
        [payment.id]
      );
      const row = locked.rows[0];
      if (!row) {
        await client.query("ROLLBACK");
        return {applied:false,reason:"payment_disappeared"};
      }
      if (row.status === "approved" && row.provider_transaction_id && row.provider_transaction_id !== transactionNsu) {
        await client.query("ROLLBACK");
        return {applied:false,reason:"transaction_reference_mismatch"};
      }
      if (row.provider_invoice_slug && row.provider_invoice_slug !== invoiceSlug) {
        await client.query("ROLLBACK");
        return {applied:false,reason:"invoice_reference_mismatch"};
      }
      if (eventType === "refunded") {
        await client.query(
          "UPDATE public.payments SET status='refunded',reviewed_at=NOW(),rejection_reason='Refund independently reflected by InfinitePay payment_check.' WHERE id=$1 AND status IN ('pending_review','approved')",
          [row.id]
        );
        await client.query(
          "UPDATE public.subscriptions SET status='canceled',updated_at=NOW() WHERE id=$1 AND status IN ('pending_review','active','past_due')",
          [row.subscription_id]
        );
      } else {
        await client.query(
          "UPDATE public.payments SET status='rejected',reviewed_at=NOW(),rejection_reason=$2 WHERE id=$1 AND status='pending_review'",
          [row.id,"InfinitePay event: "+eventType]
        );
        await client.query(
          "UPDATE public.subscriptions SET status='canceled',updated_at=NOW() WHERE id=$1 AND status='pending_review'",
          [row.subscription_id]
        );
      }
      await client.query(
        "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,$2,'payment',$3,jsonb_build_object('provider','infinitepay','event_type',$2,'order_nsu',$4::text,'transaction_nsu',$5::text))",
        [row.user_id,"infinitepay_"+eventType,row.id,payment.provider_order_id,transactionNsu]
      );
      await client.query("COMMIT");
      return {applied:true};
    } catch (error) {
      await client.query("ROLLBACK").catch(()=>{});
      throw error;
    } finally { client.release(); }
  }
  
  async function infinitePayWebhook(req) {
    const body = await bodyOf(req);
    const orderNsu = typeof body.order_nsu === "string" ? body.order_nsu : "";
    const transactionNsu = typeof body.transaction_nsu === "string" ? body.transaction_nsu : "";
    const invoiceSlug = typeof body.invoice_slug === "string" ? body.invoice_slug : (typeof body.slug === "string" ? body.slug : "");
    if (!orderNsu) return json({error:"invalid_webhook",message:"The payment order reference is missing."},400);
  
    const eventType = webhookEventType(body);
    const eventId = webhookEventId(body,eventType);
    const paymentResult = await pool.query(
      "SELECT id,user_id,subscription_id,status,amount_cents,provider_order_id,provider_invoice_slug,provider_transaction_id FROM public.payments WHERE provider='infinitepay' AND provider_order_id=$1 LIMIT 1",
      [orderNsu]
    );
    const payment = paymentResult.rows[0] || null;
    const payloadHash = webhookPayloadHash(body);
    const inserted = await pool.query(
      "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,processing_status,payload_sha256,result) VALUES('infinitepay',$1,$2,$3,'received',$4,'{}'::jsonb) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW() WHERE public.payment_events.processing_status IN ('received','failed') RETURNING id",
      [eventId,payment?.id || null,eventType,payloadHash]
    );
    if (!inserted.rowCount) return json({ok:true,duplicate:true,processed:false},200);
    const eventRowId = inserted.rows[0].id;
  
    if (!payment) {
      await pool.query("UPDATE public.payment_events SET processing_status='ignored',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
        [eventRowId,JSON.stringify({reason:"unknown_order",orderNsu})]);
      return json({ok:true,ignored:true},200);
    }
  
    if (eventType === "created") {
      await pool.query("UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=jsonb_build_object('recorded',true) WHERE id=$1",[eventRowId]);
      return json({ok:true,recorded:true,event:"created"},200);
    }
  
    const negativeEvent = ["refunded","canceled","payment_failed"].includes(eventType);
    if (!transactionNsu || !invoiceSlug) {
      await pool.query("UPDATE public.payment_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
        [eventRowId,JSON.stringify({reason:"missing_transaction_reference"})]);
      return json({ok:true,manualReview:true},200);
    }
  
    if (negativeEvent) {
      const checked = await requestInfinitePayStatus(orderNsu,transactionNsu,invoiceSlug);
      const applied = await applyNegativeInfinitePayEvent(payment,eventType,transactionNsu,invoiceSlug,checked);
      const state = applied.applied ? "processed" : "manual_review";
      await pool.query("UPDATE public.payment_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",
        [eventRowId,state,JSON.stringify({reason:applied.reason || null,providerSuccess:checked.result.success===true,providerPaid:checked.result.paid===true})]);
      return json({ok:true,processed:applied.applied,manualReview:!applied.applied},200);
    }
  
    const confirmed = await confirmInfinitePayPayment(
      orderNsu,transactionNsu,invoiceSlug,
      typeof body.receipt_url === "string" ? body.receipt_url : "",
      typeof body.capture_method === "string" ? body.capture_method : ""
    );
    if (confirmed.ok) {
      await pool.query("UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
        [eventRowId,JSON.stringify({confirmed:true,alreadyConfirmed:!!confirmed.alreadyConfirmed})]);
      return json({ok:true,confirmed:true},200);
    }
    const processingStatus = confirmed.reason === "payment_not_confirmed" ? "failed" : "manual_review";
    await pool.query("UPDATE public.payment_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",
      [eventRowId,processingStatus,JSON.stringify({reason:confirmed.reason})]);
    if (processingStatus === "failed") return json({error:"payment_not_confirmed"},400);
    return json({ok:true,manualReview:true},200);
  }

  return {verifyPayment,infinitePayWebhook};
}
