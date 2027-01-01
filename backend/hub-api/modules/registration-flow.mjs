import { buildStripePaymentLink } from "./stripe-checkout.mjs";
import { resolvePlanStripePaymentLink, stripePaymentLinkMatchesCheckoutUrl } from "./stripe-payment-links.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createRegistrationHandler(dependencies) {
  const {
    pool, bodyOf, json, usernameOf, passwordHash, passwordMatches, randomUUID,
    STRIPE_PAYMENT_LINK, STRIPE_PAYMENT_LINK_ID, STRIPE_PAYMENT_LINKS={}, STRIPE_SECRET_KEY="", stripeFetch=globalThis.fetch, AUDIT_SQL,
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

    if (!/^[A-Za-z0-9._-]{3,24}$/.test(username) || password.length < 10 || password.length > 64 || password !== passwordConfirmation ||
        !UUID.test(planId) || !termsAccepted || !privacyAccepted) {
      return json({ error: "invalid_registration", message: "Check your account details, choose a plan that is available, and accept the current Terms and Privacy Notice." }, 400, origin);
    }
    const dynamicCheckoutReady=/^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(STRIPE_SECRET_KEY)&&typeof stripeFetch==="function";

    const planResult = await pool.query(
      "SELECT id,code,name,price_cents,currency,billing_interval,is_active,is_purchasable,family_seats,stripe_product_id,billing_mode,stripe_recurring_price_id FROM public.plans WHERE id=$1 LIMIT 1",
      [planId]
    );
    const plan = planResult.rows[0];
    if (!plan || plan.is_active !== true || plan.is_purchasable !== true ||
        !Number.isSafeInteger(Number(plan.price_cents)) || Number(plan.price_cents)<100 ||
        plan.currency !== "BRL" || plan.billing_interval !== "monthly") {
      return json({ error: "plan_unavailable", message: "This membership is not currently available for purchase." }, 409, origin);
    }
    const staticPaymentLink = resolvePlanStripePaymentLink(plan.code, STRIPE_PAYMENT_LINKS, STRIPE_PAYMENT_LINK, STRIPE_PAYMENT_LINK_ID);
    const recurringSubscriptionCheckout = plan.billing_mode === "stripe_subscription";
    if (recurringSubscriptionCheckout &&
        (typeof plan.stripe_recurring_price_id !== "string" || !/^price_[A-Za-z0-9]+$/.test(plan.stripe_recurring_price_id) || !staticPaymentLink)) {
      return json({ error: "recurring_checkout_unavailable", message: "The recurring Stripe price and its plan-specific subscription Payment Link must both be configured before this plan can be sold." }, 503, origin);
    }
    const useDynamicCheckout = dynamicCheckoutReady && !recurringSubscriptionCheckout;
    if (!useDynamicCheckout && !staticPaymentLink) {
      return json({ error: "payment_service_unavailable", message: "Secure checkout is not configured for this membership. No payment has been started." }, 503, origin);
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
          "INSERT INTO public.users(username,username_normalized,password_hash,status,role,account_type) VALUES($1,$2,$3,'pending','customer',$4) RETURNING id,username,password_hash,status",
          [username, normalized, passwordDigest, Number(plan.family_seats||0)>0?"family_owner":"individual"]
        );
        createdUser = inserted.rows[0];
      }

      await client.query(
        "UPDATE public.users SET account_type=$2,updated_at=NOW() WHERE id=$1 AND status='pending'",
        [createdUser.id,Number(plan.family_seats||0)>0?"family_owner":"individual"]
      );
      await client.query(
        "INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,accepted_at,acceptance_source) VALUES($1,'legal-20270101-r3','legal-20270101-r4',NOW(),'registration') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",
        [createdUser.id]
      );

      const pendingResult = await client.query(
        "SELECT pay.id,pay.status,pay.provider_payment_id,pay.provider_order_id,pay.checkout_url,pay.created_at,pay.amount_cents,sub.id AS subscription_id,sub.plan_id,p.name AS plan_name,p.stripe_product_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review' ORDER BY pay.created_at DESC LIMIT 2 FOR UPDATE OF pay,sub",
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
        const pendingDynamicCheckout = typeof pending.provider_payment_id === "string" &&
          pending.provider_payment_id.startsWith("cs_") && typeof pending.checkout_url === "string" &&
          pending.checkout_url.startsWith("https://checkout.stripe.com/");
        const pendingStaticCheckout = stripePaymentLinkMatchesCheckoutUrl(pending.checkout_url, staticPaymentLink, pending.provider_order_id);
        const checkoutUrl = pendingDynamicCheckout || pendingStaticCheckout
          ? pending.checkout_url
          : useDynamicCheckout ? null : buildStripePaymentLink(staticPaymentLink.url, pending.provider_order_id);
        if (checkoutUrl && checkoutUrl !== pending.checkout_url) {
          await client.query("UPDATE public.payments SET checkout_url=$2 WHERE id=$1", [pending.id, checkoutUrl]);
        }
        payment = {
          id: pending.id, user_id: createdUser.id, subscription_id: pending.subscription_id,
          plan_id: pending.plan_id, plan_name:pending.plan_name, stripe_product_id:pending.stripe_product_id, provider: "stripe", provider_order_id: pending.provider_order_id,
          provider_payment_id:pending.provider_payment_id, checkout_url: checkoutUrl, amount_cents: pending.amount_cents
        };
        reused = true;
      } else {
        const subscriptionResult = await client.query(
          "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency,billing_interval,cancel_at_period_end,billing_mode) VALUES($1,$2,'pending_review',$3,'BRL','monthly',FALSE,$4) RETURNING id",
          [createdUser.id, plan.id, plan.price_cents, plan.billing_mode === "stripe_subscription" && typeof plan.stripe_recurring_price_id === "string" && plan.stripe_recurring_price_id.startsWith("price_") ? "stripe_subscription" : "manual"]
        );
        const subscriptionId = subscriptionResult.rows[0].id;
        const orderId = randomUUID();
        const checkoutUrl = useDynamicCheckout ? null : buildStripePaymentLink(staticPaymentLink.url, orderId);
        const paymentResult = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'stripe',$3,$4,$5,$6,'BRL','pending_review',NULL) RETURNING id,provider_payment_id,provider_order_id,checkout_url,amount_cents",
          [createdUser.id, subscriptionId, "pending:" + orderId, orderId, checkoutUrl, plan.price_cents]
        );
        payment = {
          ...paymentResult.rows[0], user_id: createdUser.id, subscription_id: subscriptionId,
          plan_id: plan.id, plan_name:plan.name, stripe_product_id:plan.stripe_product_id, provider: "stripe"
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

    if(useDynamicCheckout){
      try{
        const reusableStaticCheckout = stripePaymentLinkMatchesCheckoutUrl(payment.checkout_url, staticPaymentLink, payment.provider_order_id);
        if(!reusableStaticCheckout&&!(payment.provider_payment_id?.startsWith("cs_")&&payment.checkout_url?.startsWith("https://checkout.stripe.com/"))){
          const params=new URLSearchParams();
          params.set("mode","payment");
          params.set("client_reference_id",payment.provider_order_id);
          params.set("line_items[0][quantity]","1");
          params.set("line_items[0][price_data][currency]","brl");
          params.set("line_items[0][price_data][unit_amount]",String(payment.amount_cents));
          if(typeof payment.stripe_product_id==="string"&&/^prod_[A-Za-z0-9]+$/.test(payment.stripe_product_id)){
            params.set("line_items[0][price_data][product]",payment.stripe_product_id);
          }else{
            params.set("line_items[0][price_data][product_data][name]","Southstabr "+payment.plan_name+" membership");
            params.set("line_items[0][price_data][product_data][description]","One-time payment for 30 days. Manual renewal; no automatic debit.");
          }
          params.set("success_url","https://southstabr.github.io/dashboard/?billing=success&order="+encodeURIComponent(payment.provider_order_id));
          params.set("cancel_url","https://southstabr.github.io/register/?billing=cancelled&order="+encodeURIComponent(payment.provider_order_id));
          const metadata={source:"southstabr_core",payment_id:payment.id,plan_id:payment.plan_id,user_id:createdUser.id,billing_model:"one_time_30_days"};
          for(const [key,value] of Object.entries(metadata)){
            params.set("metadata["+key+"]",String(value));
            params.set("payment_intent_data[metadata]["+key+"]",String(value));
          }
          const response=await stripeFetch("https://api.stripe.com/v1/checkout/sessions",{
            method:"POST",headers:{Authorization:"Bearer "+STRIPE_SECRET_KEY,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"southstabr-registration-"+payment.id},
            body:params.toString()
          });
          const session=await response.json().catch(()=>({}));
          if(!response.ok||typeof session.id!=="string"||!session.id.startsWith("cs_")||typeof session.url!=="string"||!session.url.startsWith("https://checkout.stripe.com/"))
            throw new Error(session?.error?.message||"Stripe registration checkout could not be created.");
          const saved=await pool.query("UPDATE public.payments SET provider_payment_id=$2,checkout_url=$3,checkout_attempted_at=NOW() WHERE id=$1 AND status='pending_review'",[payment.id,session.id,session.url]);
          if(!saved.rowCount){
            const current=await pool.query("SELECT status,provider_payment_id FROM public.payments WHERE id=$1",[payment.id]);
            const webhookAlreadySettled=current.rows[0]?.status==="approved"&&current.rows[0]?.provider_payment_id===session.id;
            if(!webhookAlreadySettled)throw new Error("The registration payment record could not be updated with the Stripe Checkout Session.");
          }
          payment.provider_payment_id=session.id;payment.checkout_url=session.url;
        }
      }catch(error){
        console.error("[hub-api] Dynamic registration checkout failed",error.message);
        return json({error:"stripe_checkout_failed",message:"The account record is saved, but secure checkout could not be created. Do not pay through an older or unrelated link; retry the same registration to resume safely."},502,origin);
      }
    }
    if(!payment.checkout_url)return json({error:"checkout_unavailable",message:"No secure checkout URL is available. No payment has been started."},503,origin);
    const token = await createPendingRegistrationSession(createdUser.id,req);
    return json({
      ok: true, status: "awaiting_payment", existingCheckout: reused,
      orderReference: payment.provider_order_id, checkoutUrl: payment.checkout_url,
      amountCents: payment.amount_cents, currency: "BRL", accessDays: 30, renewal: recurringSubscriptionCheckout ? "automatic" : "manual"
    }, reused ? 200 : 201, origin, {
      "Set-Cookie": buildSessionCookie(token, PENDING_SESSION_MAX_AGE)
    });
  };
}
