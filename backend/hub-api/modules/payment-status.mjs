export function createPaymentStatusHandler(dependencies) {
  const { pool, getSessionForRequest, extendSession, buildSessionCookie, SESSION_MAX_AGE, json } = dependencies;
  return async function currentPayment(req, origin) {
    const browserSession = await getSessionForRequest(req);
    if (!browserSession) return json({ error: "unauthorized", message: "Your payment session is unavailable. Sign in to continue." }, 401, origin);
    const result = await pool.query(
      "SELECT pay.id,pay.status,pay.amount_cents,pay.currency,pay.checkout_url,pay.provider_order_id,pay.created_at,p.name AS plan_name,u.status AS user_status FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id JOIN public.users u ON u.id=pay.user_id WHERE pay.user_id=$1 AND pay.provider='stripe' ORDER BY pay.created_at DESC LIMIT 1",
      [browserSession.user_id]
    );
    const payment = result.rows[0];
    if (!payment) return json({ error: "payment_not_found", message: "No Stripe payment is associated with this account." }, 404, origin);
    if (payment.status === "approved") {
      await extendSession(browserSession.id);
      await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1", [browserSession.user_id]);
      return json({
        ok: true, status: "approved", amountCents: payment.amount_cents,
        currency: payment.currency, planName: payment.plan_name
      }, 200, origin, { "Set-Cookie": buildSessionCookie(browserSession.token, SESSION_MAX_AGE) });
    }
    if (payment.status === "pending_review") {
      return json({
        ok: true, status: payment.checkout_url ? "pending" : "preparing",
        amountCents: payment.amount_cents, currency: payment.currency,
        planName: payment.plan_name, checkoutUrl: payment.checkout_url,
        orderReference: payment.provider_order_id, createdAt: payment.created_at
      }, 200, origin);
    }
    return json({
      ok: true, status: payment.status === "expired" ? "expired" : "unavailable",
      amountCents: payment.amount_cents, currency: payment.currency,
      planName: payment.plan_name, retryUrl: payment.user_status === "active" ? "/renewal/" : "/register/"
    }, 200, origin);
  };
}
