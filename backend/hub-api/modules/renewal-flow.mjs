import { PAYMENT_WINDOW_MINUTES, CHECKOUT_ATTEMPT_RETRY_SECONDS, isWithinTenMinuteCheckoutWindow } from "./payment-window.mjs";

export function createRenewalHandler(dependencies) {
  const {
    pool,bodyOf,json,identity,randomUUID,buildInfinitePayCheckoutPayload,
    RENEWAL_RETURN_URL,AUDIT_SQL,INFINITEPAY_API,commitDirectoryPayment
  } = dependencies;

  return async function createRenewalCheckout(req,origin) {
    const user = await identity(req);
    if (!user) return json({error:"unauthorized",message:"Sign in again to renew your SOUTHSTAR membership."},401,origin);

    const body = await bodyOf(req);
    const planId = typeof body.planId === "string" ? body.planId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(planId))
      return json({error:"invalid_plan",message:"Choose one of the available monthly plans."},400,origin);

    const apiKey = process.env.INFINITEPAY_API_KEY;
    const handle = process.env.INFINITEPAY_HANDLE;
    if (!apiKey || !handle) return json({error:"payment_unavailable",message:"Online payments are temporarily unavailable."},503,origin);

    const planResult = await pool.query(
      "SELECT id,name,price_cents,currency,billing_interval FROM public.plans WHERE id=$1 AND is_active=TRUE LIMIT 1",
      [planId]
    );
    const plan = planResult.rows[0];
    if (!plan || plan.billing_interval !== "monthly" || plan.currency !== "BRL" || Number(plan.price_cents) < 100)
      return json({error:"plan_unavailable",message:"Choose a valid available monthly plan."},409,origin);

    const client = await pool.connect();
    let payment = null;
    let existingCheckout = null;
    let checkoutClaimed = false;
    let checkoutInProgress = false;

    try {
      await client.query("BEGIN");
      const lockedUser = await client.query(
        "SELECT id FROM public.users WHERE id=$1 AND status='active' FOR UPDATE",
        [user.id]
      );
      if (!lockedUser.rowCount) {
        await client.query("ROLLBACK");
        return json({error:"unauthorized",message:"Sign in again to renew your SOUTHSTAR membership."},401,origin);
      }

      const current = await client.query(
        "SELECT sub.id FROM public.subscriptions sub WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
        [user.id]
      );
      if (current.rowCount) {
        await client.query("ROLLBACK");
        return json({error:"subscription_still_active",message:"Your current membership is still active. You can renew after its end date."},409,origin);
      }

      const pendingResult = await client.query(
        "SELECT pay.id,pay.status,pay.provider_order_id,pay.checkout_url,pay.created_at,pay.due_at,pay.checkout_attempted_at,pay.amount_cents,pay.user_id,sub.id AS subscription_id,sub.plan_id,p.name AS plan_name FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status IN ('pending_review','expired') AND (pay.due_at IS NULL OR pay.due_at>NOW()) ORDER BY pay.created_at DESC FOR UPDATE OF pay,sub",
        [user.id]
      );
      const livePayments = pendingResult.rows;
      const legacyOrDuplicateCheckout = livePayments.length > 1 ||
        livePayments.some(row => !isWithinTenMinuteCheckoutWindow(row.created_at,row.due_at));
      if (legacyOrDuplicateCheckout) {
        await client.query("ROLLBACK");
        return json({
          error:"legacy_checkout_conflict",
          message:"An earlier payment link is still active outside the HUB's ten-minute payment policy. InfinitePay does not let the HUB shorten or cancel an issued link. To prevent duplicate charges, a new checkout is blocked until the earlier link expires or is disabled by the payment provider."
        },409,origin);
      }
      const pending = livePayments[0] || null;

      if (pending && pending.plan_id !== planId) {
        await client.query("ROLLBACK");
        return json({
          error:"checkout_plan_locked",
          message:"An existing " + pending.plan_name + " checkout is still active. Complete it or wait for its original expiry before choosing another plan."
        },409,origin);
      }

      if (pending) {
        // An issued provider link cannot be shortened or cancelled by this API. Keep one order active.
        if (pending.status === "expired") {
          await client.query("UPDATE public.payments SET status='pending_review' WHERE id=$1 AND status='expired'",[pending.id]);
          await client.query("UPDATE public.subscriptions SET status='pending_review',updated_at=NOW() WHERE id=$1 AND status='expired'",[pending.subscription_id]);
        }
        payment = pending;
        if (pending.checkout_url) {
          existingCheckout = pending.checkout_url;
        } else {
          const claim = await client.query(
            "UPDATE public.payments SET checkout_attempted_at=NOW() WHERE id=$1 AND status='pending_review' AND checkout_url IS NULL AND due_at>NOW() AND (checkout_attempted_at IS NULL OR checkout_attempted_at<NOW()-($2::int*INTERVAL '1 second')) RETURNING id",
            [pending.id,CHECKOUT_ATTEMPT_RETRY_SECONDS]
          );
          checkoutClaimed = claim.rowCount > 0;
          checkoutInProgress = !checkoutClaimed;
        }
      } else {
        const expired = await client.query(
          "UPDATE public.payments SET status='expired' WHERE user_id=$1 AND provider='infinitepay' AND status='pending_review' AND due_at IS NOT NULL AND due_at<=NOW() RETURNING subscription_id",
          [user.id]
        );
        if (expired.rowCount) {
          await client.query(
            "UPDATE public.subscriptions SET status='expired',updated_at=NOW() WHERE id=ANY($1::uuid[]) AND status='pending_review'",
            [expired.rows.map(row => row.subscription_id)]
          );
        }

        const expiry = await client.query(
          "SELECT clock_timestamp()+($1::int*INTERVAL '1 minute') AS due_at",
          [PAYMENT_WINDOW_MINUTES]
        );
        const dueAt = expiry.rows[0].due_at;
        const orderNsu = "HUB-RENEW10-" + randomUUID().replace(/-/g,"").toUpperCase();
        const subscription = await client.query(
          "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency) VALUES($1,$2,'pending_review',$3,$4) RETURNING id",
          [user.id,planId,plan.price_cents,plan.currency]
        );
        const insertedPayment = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at,checkout_attempted_at) VALUES($1,$2,'infinitepay',$3,$3,NULL,$4,$5,'pending_review',$6,NOW()) RETURNING id,provider_order_id,checkout_url,due_at,subscription_id,amount_cents",
          [user.id,subscription.rows[0].id,orderNsu,plan.price_cents,plan.currency,dueAt]
        );
        payment = {...insertedPayment.rows[0],plan_id:planId,user_id:user.id,plan_name:plan.name};
        await client.query(AUDIT_SQL.renewalCheckoutCreated,[user.id,subscription.rows[0].id,planId,orderNsu]);
        checkoutClaimed = true;
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(()=>{});
      const reference = randomUUID().slice(0,8).toUpperCase();
      console.error("[hub-api] renewal order persistence failed",{reference,code:error.code||"unknown",message:error.message});
      return json({
        error:"renewal_record_failed",
        reference,
        message:"We could not safely record this renewal. No new checkout was opened. Contact support with reference " + reference + " if the problem continues."
      },500,origin);
    } finally {
      client.release();
    }

    if(typeof commitDirectoryPayment==="function"){
      try{
        await commitDirectoryPayment(user.id,payment);
      }catch(error){
        console.error("[hub-api] renewal shard index could not be committed",error.message);
        return json({error:"payment_routing_unavailable",message:"The renewal order is saved, but its central routing index could not be completed. Retry shortly."},503,origin);
      }
    }

    if (existingCheckout) {
      return json({
        ok:true,status:"awaiting_payment",existing:true,checkoutUrl:existingCheckout,
        pendingPlan:{id:payment.plan_id,name:payment.plan_name}
      },200,origin);
    }

    if (checkoutInProgress || !checkoutClaimed) {
      const latest = await pool.query("SELECT checkout_url FROM public.payments WHERE id=$1",[payment.id]);
      if (latest.rows[0]?.checkout_url) {
        return json({
          ok:true,status:"awaiting_payment",existing:true,checkoutUrl:latest.rows[0].checkout_url,
          pendingPlan:{id:payment.plan_id,name:payment.plan_name}
        },200,origin);
      }
      return json({error:"checkout_in_progress",message:"Your renewal request is saved and its secure payment link is being prepared. Please try again shortly."},409,origin);
    }

    const validUntil = new Date(payment.due_at).toISOString();
    const orderNsu = payment.provider_order_id;
    const payload = buildInfinitePayCheckoutPayload({
      handle,orderNsu,redirectUrl:RENEWAL_RETURN_URL,
      description:"SOUTHSTAR HUB — " + payment.plan_name + " monthly renewal",
      priceCents:Number(payment.amount_cents),validUntil
    });

    let checkout;
    try {
      const response = await fetch(INFINITEPAY_API + "/links",{
        method:"POST",
        headers:{"Content-Type":"application/json","X-Api-Key":apiKey},
        body:JSON.stringify(payload),
        signal:AbortSignal.timeout(15000)
      });
      const result = await response.json().catch(()=>({}));
      if (!response.ok || typeof result.url !== "string" || !/^https:\/\//.test(result.url)) {
        await pool.query("UPDATE public.payments SET checkout_attempted_at=NULL WHERE id=$1 AND checkout_url IS NULL",[payment.id]);
        console.error("[hub-api] InfinitePay renewal link creation failed",response.status,JSON.stringify(result).slice(0,1000));
        return json({error:"checkout_creation_failed",message:"We could not create your renewal payment. Please try again shortly."},502,origin);
      }
      checkout = result;
    } catch (error) {
      await pool.query("UPDATE public.payments SET checkout_attempted_at=NULL WHERE id=$1 AND checkout_url IS NULL",[payment.id]).catch(()=>{});
      console.error("[hub-api] InfinitePay renewal request failed",error.message);
      return json({error:"checkout_unavailable",message:"The payment service did not respond. Please try again shortly."},502,origin);
    }

    try {
      const saved = await pool.query(
        "UPDATE public.payments SET checkout_url=$2,provider_invoice_slug=$3 WHERE id=$1 AND status='pending_review' AND due_at>NOW() RETURNING id",
        [payment.id,checkout.url,checkout.invoice_slug||null]
      );
      if (!saved.rowCount) throw new Error("The persisted payment order changed before checkout was saved.");
    } catch (error) {
      console.error("[hub-api] renewal checkout link persistence failed",{paymentId:payment.id,error:error.message});
      return json({error:"renewal_link_save_failed",message:"The renewal request is saved, but its checkout link could not be attached. Do not pay from another link. Retry shortly."},500,origin);
    }

    return json({ok:true,status:"awaiting_payment",checkoutUrl:checkout.url,orderNsu},201,origin);
  };
}
