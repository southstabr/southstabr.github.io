import { isWithinTenMinuteCheckoutWindow } from "./payment-window.mjs";

export function createPaymentStatusHandler(dependencies) {
  const {
    pool,getSessionForRequest,extendSession,buildSessionCookie,SESSION_MAX_AGE,json
  } = dependencies;

  return async function currentPayment(req,origin) {
    const browserSession = await getSessionForRequest(req);
    if (!browserSession) {
      return json({
        error:"unauthorized",
        message:"Your payment session has expired. Return to SOUTHSTAR HUB and sign in again."
      },401,origin);
    }

    const client = await pool.connect();
    let payment = null;
    let legacyConflict = null;
    try {
      await client.query("BEGIN");
      const liveResult = await client.query(
        "SELECT pay.id,pay.status,pay.amount_cents,pay.created_at,pay.due_at,pay.checkout_url,pl.name AS plan_name,u.status AS user_status,NOW() AS server_now FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans pl ON pl.id=sub.plan_id JOIN public.users u ON u.id=pay.user_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status IN ('pending_review','expired') AND (pay.due_at IS NULL OR pay.due_at>NOW()) ORDER BY pay.created_at DESC FOR UPDATE OF pay,sub",
        [browserSession.user_id]
      );
      const livePayments = liveResult.rows;
      const inconsistent = livePayments.length>1 ||
        livePayments.some(row => !isWithinTenMinuteCheckoutWindow(row.created_at,row.due_at));

      if (inconsistent) {
        const latestExpiry = livePayments.reduce((latest,row) => {
          const value=row.due_at?new Date(row.due_at).getTime():Number.POSITIVE_INFINITY;
          return Math.max(latest,value);
        },0);
        const representative = livePayments.find(row => !row.due_at ||
          new Date(row.due_at).getTime()===latestExpiry) || livePayments[0];
        legacyConflict = {
          planName:representative.plan_name,
          amountCents:Number(representative.amount_cents),
          dueAt:Number.isFinite(latestExpiry)?new Date(latestExpiry).toISOString():null,
          activeLinkCount:livePayments.length,
          serverNow:representative.server_now
        };
      } else if (livePayments.length===1) {
        payment=livePayments[0];
        if(payment.status==="expired") {
          await client.query(
            "UPDATE public.payments SET status='pending_review' WHERE id=$1 AND status='expired'",
            [payment.id]
          );
          await client.query(
            "UPDATE public.subscriptions SET status='pending_review',updated_at=NOW() WHERE id=(SELECT subscription_id FROM public.payments WHERE id=$1) AND status='expired'",
            [payment.id]
          );
          payment.status="pending_review";
        }
      } else {
        const latest=await client.query(
          "SELECT pay.id,pay.status,pay.amount_cents,pay.created_at,pay.due_at,pay.checkout_url,pl.name AS plan_name,u.status AS user_status,NOW() AS server_now FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans pl ON pl.id=sub.plan_id JOIN public.users u ON u.id=pay.user_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' ORDER BY pay.created_at DESC LIMIT 1 FOR UPDATE OF pay,sub",
          [browserSession.user_id]
        );
        payment=latest.rows[0]||null;
        if(payment&&payment.status==="pending_review"&&payment.due_at&&
          new Date(payment.due_at).getTime()<=new Date(payment.server_now).getTime()) {
          await client.query("UPDATE public.payments SET status='expired' WHERE id=$1 AND status='pending_review'",[payment.id]);
          await client.query("UPDATE public.subscriptions SET status='expired',updated_at=NOW() WHERE id=(SELECT subscription_id FROM public.payments WHERE id=$1) AND status='pending_review'",[payment.id]);
          payment.status="expired";
        }
      }
      await client.query("COMMIT");
    } catch(error) {
      await client.query("ROLLBACK").catch(()=>{});
      throw error;
    } finally {
      client.release();
    }

    if(legacyConflict) {
      return json({
        ok:true,
        status:"legacy_conflict",
        planName:legacyConflict.planName,
        amountCents:legacyConflict.amountCents,
        dueAt:legacyConflict.dueAt,
        activeLinkCount:legacyConflict.activeLinkCount,
        message:"An earlier checkout is still active outside the HUB's ten-minute payment policy. It cannot be shortened or cancelled through InfinitePay's API. The HUB has paused new payment links to prevent duplicate charges."
      },200,origin);
    }

    if(!payment) {
      return json({error:"payment_not_found",message:"No payment session was found for this account."},404,origin);
    }

    if(payment.status==="approved") {
      await extendSession(browserSession.id);
      await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1 AND status='active'",[browserSession.user_id]);
      return json({ok:true,status:"approved",message:"Payment confirmed. Your SOUTHSTAR membership is active."},200,origin,{
        "Set-Cookie":buildSessionCookie(browserSession.token,SESSION_MAX_AGE)
      });
    }

    const retryUrl=payment.user_status==="active"?"/renewal/":"/register/";
    if(payment.status==="expired") {
      return json({
        ok:true,status:"expired",planName:payment.plan_name,amountCents:Number(payment.amount_cents),
        retryUrl,message:"The ten-minute payment window has expired. Create a new checkout to try again."
      },200,origin);
    }

    if(payment.status==="pending_review") {
      if(!payment.checkout_url) {
        return json({ok:true,status:"preparing",planName:payment.plan_name,amountCents:Number(payment.amount_cents),
          dueAt:payment.due_at,serverNow:payment.server_now},200,origin);
      }
      return json({ok:true,status:"pending",planName:payment.plan_name,amountCents:Number(payment.amount_cents),
        createdAt:payment.created_at,dueAt:payment.due_at,serverNow:payment.server_now,checkoutUrl:payment.checkout_url},200,origin);
    }

    return json({ok:true,status:"unavailable",retryUrl,message:"This payment is no longer available. Start a new checkout to continue."},200,origin);
  };
}
