import { PAYMENT_WINDOW_MINUTES, CHECKOUT_ATTEMPT_RETRY_SECONDS, isWithinTenMinuteCheckoutWindow } from "./payment-window.mjs";

// Keep the recorded acceptance versions aligned with the public policy documents.
// Policy revision, registration review and page-journey checks are maintained with the site.

export function createRegistrationHandler(dependencies) {
  const {
    pool,bodyOf,json,usernameOf,passwordHash,passwordMatches,randomUUID,
    buildInfinitePayCheckoutPayload,SITE_RETURN_URL,AUDIT_SQL,INFINITEPAY_API,
    createPendingRegistrationSession,buildSessionCookie,PENDING_SESSION_MAX_AGE,commitDirectoryRegistration
  } = dependencies;

  return async function createCheckout(req, origin) {
      const body = await bodyOf(req);
      const username = usernameOf(body.username);
      const password = typeof body.password === "string" ? body.password : "";
      const passwordConfirmation = typeof body.passwordConfirmation === "string" ? body.passwordConfirmation : "";
      const termsAccepted = body.termsAccepted === true;
      const planId = typeof body.planId === "string" ? body.planId : "";
    
      if (!/^[A-Za-z0-9._-]{3,50}$/.test(username))
        return json({error:"invalid_username",message:"Use 3–50 characters: letters, numbers, full stops, underscores, or hyphens."},400,origin);
      if (password.length < 10 || password.length > 128)
        return json({error:"invalid_password",message:"Your password must contain 10–128 characters."},400,origin);
      if (password !== passwordConfirmation)
        return json({error:"password_confirmation_mismatch",message:"Your password confirmation does not match."},400,origin);
      if (!termsAccepted)
        return json({error:"terms_acceptance_required",message:"Please accept the Terms of Service and Privacy Notice before continuing."},400,origin);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(planId))
        return json({error:"invalid_plan",message:"Choose an available subscription plan."},400,origin);
    
      const apiKey = process.env.INFINITEPAY_API_KEY;
      const handle = process.env.INFINITEPAY_HANDLE;
      if (!apiKey || !handle)
        return json({error:"payment_unavailable",message:"Online payments are temporarily unavailable. Your account has not been charged."},503,origin);
    
      const planResult = await pool.query(
        "SELECT id,name,price_cents,currency,billing_interval FROM public.plans WHERE id=$1 AND is_active=TRUE LIMIT 1",
        [planId]
      );
      const plan = planResult.rows[0];
      if (!plan || plan.billing_interval !== "monthly" || plan.currency !== "BRL" || Number(plan.price_cents) < 100)
        return json({error:"plan_unavailable",message:"Choose a valid available monthly plan."},409,origin);
    
      const newPasswordHash = await passwordHash(password);
      const client = await pool.connect();
      let payment = null;
      let existingCheckout = null;
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[username.toLowerCase()]);
    
        const existingUserResult = await client.query(
          "SELECT id,username,password_hash,status FROM public.users WHERE LOWER(username)=LOWER($1) FOR UPDATE",
          [username]
        );
        let user = existingUserResult.rows[0] || null;
    
        if (user) {
          const existingPasswordMatches = await passwordMatches(password,user.password_hash);
          if (user.status !== "pending" || !existingPasswordMatches) {
            await client.query("ROLLBACK");
            return json({error:"registration_unavailable",message:"We could not complete registration with those details. Sign in or try different credentials."},409,origin);
          }
        } else {
          const created = await client.query(
            "INSERT INTO public.users(username,password_hash,status) VALUES($1,$2,'pending') RETURNING id,username,status",
            [username,newPasswordHash]
          );
          user = created.rows[0];
        }

        await client.query(
          "INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,acceptance_source) VALUES($1,'2026-12-28','2026-12-28','registration_checkout') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",
          [user.id]
        );
    
        const pendingResult = await client.query(
          "SELECT pay.id,pay.user_id,pay.status,pay.provider_order_id,pay.checkout_url,pay.created_at,pay.due_at,pay.checkout_attempted_at,pay.amount_cents,sub.id AS subscription_id,sub.plan_id,p.name AS plan_name FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status IN ('pending_review','expired') AND (pay.due_at IS NULL OR pay.due_at>NOW()) ORDER BY pay.created_at DESC FOR UPDATE OF pay,sub",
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
          // Keep an issued provider link until its own deadline. A plan or NSU-prefix change cannot invalidate it.
          if (pending.status === "expired") {
            await client.query("UPDATE public.payments SET status='pending_review' WHERE id=$1 AND status='expired'",[pending.id]);
            await client.query("UPDATE public.subscriptions SET status='pending_review',updated_at=NOW() WHERE id=$1 AND status='expired'",[pending.subscription_id]);
          }
          payment = pending;
          if (pending.checkout_url) existingCheckout = pending.checkout_url;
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

          const expiryResult = await client.query(
            "SELECT clock_timestamp()+($1::int*INTERVAL '1 minute') AS due_at",
            [PAYMENT_WINDOW_MINUTES]
          );
          const dueAt = expiryResult.rows[0].due_at;
          const orderNsu = "HUB10-" + randomUUID().replace(/-/g,"").toUpperCase();
          const subscription = await client.query(
            "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency) VALUES($1,$2,'pending_review',$3,$4) RETURNING id",
            [user.id,planId,plan.price_cents,plan.currency]
          );
          const insertedPayment = await client.query(
            "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'infinitepay',$3,$3,NULL,$4,$5,'pending_review',$6) RETURNING id,provider_order_id,checkout_url,due_at,subscription_id,amount_cents",
            [user.id,subscription.rows[0].id,orderNsu,plan.price_cents,plan.currency,dueAt]
          );
          payment = {...insertedPayment.rows[0],plan_id:planId,user_id:user.id};
          await client.query(AUDIT_SQL.registrationCreated,[user.id,planId,orderNsu]);
        }
    
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(()=>{});
        if (error.code === "23505")
          return json({error:"registration_unavailable",message:"We could not complete registration with those details. Sign in or try different credentials."},409,origin);
        const reference = randomUUID().slice(0,8).toUpperCase();
        console.error("[hub-api] registration persistence failed",{reference,code:error.code||"unknown",constraint:error.constraint||null});
        return json({
          error:"account_record_failed",
          reference,
          message:"We could not save your account request. No checkout was opened and no payment should be made. Contact support with reference " + reference + "."
        },500,origin);
      } finally {
        client.release();
      }

      if(typeof commitDirectoryRegistration==="function"){
        try{
          await commitDirectoryRegistration(payment.user_id,username,payment,"pending");
        }catch(error){
          console.error("[hub-api] account directory registration could not be committed",error.message);
          return json({error:"account_routing_unavailable",message:"Your account request is saved, but secure account routing could not be completed. Retry using the same username before opening another checkout."},503,origin);
        }
      }
    
      if (existingCheckout) {
        const pendingToken = await createPendingRegistrationSession(payment.user_id);
        return json({ok:true,status:"awaiting_payment",existing:true,checkoutUrl:existingCheckout,orderNsu:payment.provider_order_id},200,origin,
          {"Set-Cookie":buildSessionCookie(pendingToken,PENDING_SESSION_MAX_AGE)});
      }
    
      // Claim the persisted order before calling InfinitePay. Retries reuse the same order NSU and payload.
      const claim = await pool.query(
        "UPDATE public.payments SET checkout_attempted_at=NOW() WHERE id=$1 AND status='pending_review' AND checkout_url IS NULL AND due_at>NOW() AND (checkout_attempted_at IS NULL OR checkout_attempted_at<NOW()-($2::int*INTERVAL '1 second')) RETURNING id",
        [payment.id,CHECKOUT_ATTEMPT_RETRY_SECONDS]
      );
      if (!claim.rowCount) {
        const current = await pool.query("SELECT checkout_url,provider_order_id FROM public.payments WHERE id=$1",[payment.id]);
        if (current.rows[0]?.checkout_url) {
          const pendingToken = await createPendingRegistrationSession(payment.user_id);
          return json({ok:true,status:"awaiting_payment",existing:true,checkoutUrl:current.rows[0].checkout_url,orderNsu:current.rows[0].provider_order_id},200,origin,
            {"Set-Cookie":buildSessionCookie(pendingToken,PENDING_SESSION_MAX_AGE)});
        }
        return json({error:"checkout_in_progress",message:"Your account request is saved and the secure checkout is being prepared. Please wait briefly and try again."},409,origin);
      }
    
      const validUntil = new Date(payment.due_at).toISOString();
      const orderNsu = payment.provider_order_id;
      const payload = buildInfinitePayCheckoutPayload({
        handle,
        orderNsu,
        redirectUrl:SITE_RETURN_URL,
        description:"SOUTHSTAR HUB monthly access",
        priceCents:Number(payment.amount_cents),
        validUntil,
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
          console.error("[hub-api] InfinitePay link creation failed",{status:response.status,providerError:typeof result.error==="string"?result.error.slice(0,100):"unknown"});
          return json({error:"checkout_creation_failed",message:"Your account request is safely saved, but the payment link could not be created. Submit again to retry; you will not need to choose a new username."},502,origin);
        }
        checkout = result;
      } catch (error) {
        await pool.query("UPDATE public.payments SET checkout_attempted_at=NULL WHERE id=$1 AND checkout_url IS NULL",[payment.id]).catch(()=>{});
        console.error("[hub-api] InfinitePay link request failed",error.message);
        return json({error:"checkout_unavailable",message:"Your account request is saved, but the payment service did not respond. Please retry shortly."},502,origin);
      }
    
      try {
        const saved = await pool.query(
          "UPDATE public.payments SET checkout_url=$2,provider_invoice_slug=$3 WHERE id=$1 AND status='pending_review' RETURNING id",
          [payment.id,checkout.url,checkout.invoice_slug || null]
        );
        if (!saved.rowCount) throw new Error("The persisted payment order changed before checkout was saved.");
      } catch (error) {
        console.error("[hub-api] checkout link persistence failed",{paymentId:payment.id,error:error.message});
        return json({error:"checkout_link_save_failed",message:"The account request is saved, but its checkout link could not be attached. Do not pay from another link. Retry the registration with the same username and password."},500,origin);
      }
    
      const pendingToken = await createPendingRegistrationSession(payment.user_id);
    return json({ok:true,status:"awaiting_payment",checkoutUrl:checkout.url,orderNsu},201,origin,
      {"Set-Cookie":buildSessionCookie(pendingToken,PENDING_SESSION_MAX_AGE)});
  };
}
