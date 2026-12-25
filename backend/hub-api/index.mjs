import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Pool } from "@neondatabase/serverless";
import { AUDIT_SQL } from "./modules/audit-sql.mjs";
import { buildInfinitePayCheckoutPayload } from "./modules/checkout-payload.mjs";
import { SESSION_COOKIE_NAME, readSessionCookie, buildSessionCookie, clearSessionCookie } from "./modules/session-cookie.mjs";
import { loginAttemptKey, webhookEventType, webhookEventId, webhookPayloadHash } from "./modules/security-identifiers.mjs";

const scrypt = promisify(scryptCallback);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
pool.on("error", (error) => console.error("[hub-api] database client error", error.message));

const ALLOWED_ORIGIN = "https://southstabr.github.io";
const SESSION_DAYS = 30;
const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;
const INFINITEPAY_API = "https://api.checkout.infinitepay.io";
const SITE_RETURN_URL = "https://southstabr.github.io/account/?payment=return";
const RENEWAL_RETURN_URL = "https://southstabr.github.io/renewal/?payment=return";

function json(body, status = 200, origin = null, extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin"
  };
  if (origin === ALLOWED_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    headers["Access-Control-Max-Age"] = "600";
  }
  for (const [name, value] of Object.entries(extraHeaders)) {
    if (typeof value === "string") headers[name] = value;
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function originOf(req) {
  const origin = req.headers.get("origin");
  return origin === ALLOWED_ORIGIN ? origin : null;
}
function usernameOf(value) {
  return typeof value === "string" ? value.trim() : "";
}
async function bodyOf(req) {
  if (!(req.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    throw Object.assign(new Error("Content-Type must be application/json."), { status: 415 });
  }
  const raw = await req.text();
  if (raw.length > 10000) throw Object.assign(new Error("Request body is too large."), { status: 413 });
  try { return JSON.parse(raw); }
  catch { throw Object.assign(new Error("Invalid JSON body."), { status: 400 }); }
}
async function passwordHash(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return "scrypt$32768$8$1$" + salt.toString("hex") + "$" + Buffer.from(derived).toString("hex");
}
async function passwordMatches(password, stored) {
  try {
    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;
    const [, n, r, p, salt, hash] = parts;
    const expected = Buffer.from(hash, "hex");
    const actual = Buffer.from(await scrypt(password, Buffer.from(salt, "hex"), expected.length, {
      N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024
    }));
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch { return false; }
}
const digest = (value) => createHash("sha256").update(value).digest("hex");
function bearer(req) {
  const match = /^Bearer ([A-Za-z0-9_-]{40,100})$/.exec(req.headers.get("authorization") || "");
  return match ? match[1] : null;
}
function sessionToken(req) {
  return bearer(req) || readSessionCookie(req.headers.get("cookie") || "");
}

async function identity(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const result = await pool.query(
    "SELECT u.id,u.username,u.role,u.last_login_at,s.id AS session_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active' LIMIT 1",
    [digest(token)]
  );
  return result.rows[0] || null;
}

async function createPersistentSession(userId) {
  const token = randomBytes(32).toString("base64url");
  await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')",
    [userId,digest(token)]
  );
  return token;
}

function clientAddress(req) {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  return (req.headers.get("cf-connecting-ip") || forwarded.split(",")[0] || "unknown").trim().slice(0,100) || "unknown";
}

async function loginRateLimitState(key) {
  await pool.query(
    "INSERT INTO public.auth_login_attempts(attempt_key,failures,window_started_at,updated_at) VALUES($1,0,NOW(),NOW()) ON CONFLICT(attempt_key) DO UPDATE SET failures=CASE WHEN public.auth_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 0 ELSE public.auth_login_attempts.failures END,window_started_at=CASE WHEN public.auth_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN NOW() ELSE public.auth_login_attempts.window_started_at END,blocked_until=CASE WHEN public.auth_login_attempts.blocked_until<=NOW() THEN NULL ELSE public.auth_login_attempts.blocked_until END,updated_at=NOW()",
    [key]
  );
  const result = await pool.query("SELECT failures,blocked_until FROM public.auth_login_attempts WHERE attempt_key=$1",[key]);
  return result.rows[0] || {failures:0,blocked_until:null};
}

async function recordLoginFailure(key) {
  await pool.query(
    "UPDATE public.auth_login_attempts SET failures=failures+1,blocked_until=CASE WHEN failures+1>=8 THEN NOW()+INTERVAL '15 minutes' ELSE blocked_until END,updated_at=NOW() WHERE attempt_key=$1",
    [key]
  );
  await pool.query("DELETE FROM public.auth_login_attempts WHERE updated_at<NOW()-INTERVAL '2 days'");
}

async function clearLoginFailures(key) {
  await pool.query("DELETE FROM public.auth_login_attempts WHERE attempt_key=$1",[key]);
}
const HUB_LOGIN_URL = "https://southstabr.github.io/account/";
const HUB_RENEWAL_URL = "https://southstabr.github.io/renewal/";

async function checkSystemAccess(req, origin) {
  const body = await bodyOf(req);
  const systemCode = typeof body.systemCode === "string" ? body.systemCode.trim().toUpperCase() : "";
  if (!/^[A-Z0-9_-]{2,30}$/.test(systemCode)) {
    return json({
      authorized: false,
      reason: "invalid_system",
      message: "The requested SOUTHSTAR product is invalid."
    }, 400, origin);
  }

  const user = await identity(req);
  if (!user) {
    return json({
      authorized: false,
      reason: "login_required",
      redirectUrl: HUB_LOGIN_URL,
      message: "Sign in to SOUTHSTAR HUB to continue."
    }, 401, origin);
  }

  const access = await pool.query(
    "SELECT s.code,s.name,sub.current_period_end FROM public.systems s JOIN public.plan_system_access psa ON psa.system_id=s.id JOIN public.subscriptions sub ON sub.plan_id=psa.plan_id JOIN public.payments pay ON pay.subscription_id=sub.id WHERE s.code=$1 AND s.is_active=TRUE AND sub.user_id=$2 AND sub.status='active' AND sub.current_period_end IS NOT NULL AND sub.current_period_end>NOW() AND pay.status='approved' ORDER BY sub.current_period_end DESC LIMIT 1",
    [systemCode, user.id]
  );

  if (!access.rowCount) {
    return json({
      authorized: false,
      reason: "payment_required",
      redirectUrl: HUB_RENEWAL_URL,
      message: "Your monthly SOUTHSTAR membership needs to be renewed."
    }, 403, origin);
  }

  return json({
    authorized: true,
    reason: "membership_active",
    system: { code: access.rows[0].code, name: access.rows[0].name },
    validUntil: access.rows[0].current_period_end
  }, 200, origin);
}

async function plans(origin) {
  const result = await pool.query(
    "SELECT p.id,p.code,p.tier_code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,p.is_active FROM public.plans p ORDER BY p.sort_order,p.billing_interval"
  );
  return json({ plans: result.rows }, 200, origin);
}
async function createCheckout(req, origin) {
  const body = await bodyOf(req);
  const username = usernameOf(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  const passwordConfirmation = typeof body.passwordConfirmation === "string" ? body.passwordConfirmation : "";
  const planId = typeof body.planId === "string" ? body.planId : "";

  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username))
    return json({error:"invalid_username",message:"Use 3–50 characters: letters, numbers, full stops, underscores, or hyphens."},400,origin);
  if (password.length < 10 || password.length > 128)
    return json({error:"invalid_password",message:"Your password must contain 10–128 characters."},400,origin);
  if (password !== passwordConfirmation)
    return json({error:"password_confirmation_mismatch",message:"Your password confirmation does not match."},400,origin);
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
      if (user.status !== "pending" || !(await passwordMatches(password,user.password_hash))) {
        await client.query("ROLLBACK");
        return json({error:"username_taken",message:"That username is unavailable. Sign in or choose another one."},409,origin);
      }
    } else {
      const created = await client.query(
        "INSERT INTO public.users(username,password_hash,status) VALUES($1,$2,'pending') RETURNING id,username,status",
        [username,newPasswordHash]
      );
      user = created.rows[0];
    }

    const pendingResult = await client.query(
      "SELECT pay.id,pay.provider_order_id,pay.checkout_url,pay.due_at,sub.id AS subscription_id,sub.plan_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status='pending_review' AND sub.status='pending_review' ORDER BY pay.created_at DESC LIMIT 1 FOR UPDATE OF pay,sub",
      [user.id]
    );
    const pending = pendingResult.rows[0] || null;

    if (pending && pending.plan_id === planId && pending.due_at && new Date(pending.due_at).getTime() > Date.now()) {
      payment = pending;
      if (pending.checkout_url) existingCheckout = pending.checkout_url;
    } else {
      if (pending) {
        await client.query(
          "UPDATE public.payments SET status='rejected',reviewed_at=NOW(),rejection_reason='Registration checkout replaced or expired.' WHERE id=$1 AND status='pending_review'",
          [pending.id]
        );
        await client.query(
          "UPDATE public.subscriptions SET status='expired',updated_at=NOW() WHERE id=$1 AND status='pending_review'",
          [pending.subscription_id]
        );
      }

      const orderNsu = "HUB-" + randomUUID().replace(/-/g,"").toUpperCase();
      const subscription = await client.query(
        "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency) VALUES($1,$2,'pending_review',$3,$4) RETURNING id",
        [user.id,planId,plan.price_cents,plan.currency]
      );
      const insertedPayment = await client.query(
        "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'infinitepay',$3,$3,NULL,$4,$5,'pending_review',NOW()+INTERVAL '48 hours') RETURNING id,provider_order_id,checkout_url,due_at,subscription_id",
        [user.id,subscription.rows[0].id,orderNsu,plan.price_cents,plan.currency]
      );
      payment = {...insertedPayment.rows[0],plan_id:planId};
      await client.query(AUDIT_SQL.registrationCreated,[user.id,planId,orderNsu]);
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(()=>{});
    if (error.code === "23505")
      return json({error:"username_taken",message:"That username is already in use."},409,origin);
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

  if (existingCheckout) {
    return json({ok:true,status:"awaiting_payment",existing:true,checkoutUrl:existingCheckout,orderNsu:payment.provider_order_id},200,origin);
  }

  // Claim the persisted order before calling InfinitePay. Retries reuse the same order NSU and payload.
  const claim = await pool.query(
    "UPDATE public.payments SET checkout_attempted_at=NOW() WHERE id=$1 AND status='pending_review' AND checkout_url IS NULL AND (checkout_attempted_at IS NULL OR checkout_attempted_at<NOW()-INTERVAL '90 seconds') RETURNING id",
    [payment.id]
  );
  if (!claim.rowCount) {
    const current = await pool.query("SELECT checkout_url,provider_order_id FROM public.payments WHERE id=$1",[payment.id]);
    if (current.rows[0]?.checkout_url)
      return json({ok:true,status:"awaiting_payment",existing:true,checkoutUrl:current.rows[0].checkout_url,orderNsu:current.rows[0].provider_order_id},200,origin);
    return json({error:"checkout_in_progress",message:"Your account request is saved and the secure checkout is being prepared. Please wait briefly and try again."},409,origin);
  }

  const validUntil = new Date(payment.due_at).toISOString();
  const orderNsu = payment.provider_order_id;
  const payload = buildInfinitePayCheckoutPayload({
    handle,
    orderNsu,
    redirectUrl:SITE_RETURN_URL,
    description:`SOUTHSTAR HUB — ${plan.name}`,
    priceCents:Number(plan.price_cents),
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

  return json({ok:true,status:"awaiting_payment",checkoutUrl:checkout.url,orderNsu},201,origin);
}

async function createRenewalCheckout(req, origin) {
  const user = await identity(req);
  if (!user) return json({error:"unauthorized",message:"Sign in again to renew your SOUTHSTAR membership."},401,origin);
  const body = await bodyOf(req);
  const planId = typeof body.planId==="string" ? body.planId : "";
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
  if (!plan || plan.billing_interval!=="monthly" || plan.currency!=="BRL" || Number(plan.price_cents)<100)
    return json({error:"plan_unavailable",message:"Choose a valid available monthly plan."},409,origin);

  const current = await pool.query(
    "SELECT sub.id FROM public.subscriptions sub WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND EXISTS (SELECT 1 FROM public.payments pay WHERE pay.subscription_id=sub.id AND pay.status='approved') ORDER BY sub.current_period_end DESC LIMIT 1",
    [user.id]
  );
  if (current.rowCount)
    return json({error:"subscription_still_active",message:"Your current membership is still active. You can renew after its end date."},409,origin);

  const pending = await pool.query(
    "SELECT pay.id,pay.checkout_url,pay.due_at,sub.plan_id,p.name AS plan_name FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status='pending_review' AND sub.status='pending_review' ORDER BY pay.created_at DESC LIMIT 1",
    [user.id]
  );
  const pendingPayment = pending.rows[0];
  if (pendingPayment?.checkout_url && (!pendingPayment.due_at || new Date(pendingPayment.due_at).getTime()>Date.now())) {
    return json({
      ok:true,status:"awaiting_payment",existing:true,checkoutUrl:pendingPayment.checkout_url,
      pendingPlan:{id:pendingPayment.plan_id,name:pendingPayment.plan_name}
    },200,origin);
  }

  if (pendingPayment) {
    await pool.query(
      "UPDATE public.payments SET status='rejected',reviewed_at=NOW(),rejection_reason='Checkout expired before payment.' WHERE id=$1 AND status='pending_review'",
      [pendingPayment.id]
    );
    await pool.query(
      "UPDATE public.subscriptions SET status='expired',updated_at=NOW() WHERE id=(SELECT subscription_id FROM public.payments WHERE id=$1)",
      [pendingPayment.id]
    );
  }

  const orderNsu = "HUB-RENEW-" + randomUUID().replace(/-/g,"").toUpperCase();
  const validUntil = new Date(Date.now()+48*60*60*1000).toISOString();
  const payload = buildInfinitePayCheckoutPayload({
    handle,
    orderNsu,
    redirectUrl: RENEWAL_RETURN_URL,
    description: `SOUTHSTAR HUB — ${plan.name} monthly renewal`,
    priceCents: Number(plan.price_cents),
    validUntil,
  });
  let checkout;
  try {
    const response = await fetch(INFINITEPAY_API+"/links",{
      method:"POST",
      headers:{"Content-Type":"application/json","X-Api-Key":apiKey},
      body:JSON.stringify(payload),
      signal:AbortSignal.timeout(15000)
    });
    const result = await response.json().catch(()=>({}));
    if (!response.ok || typeof result.url!=="string" || !/^https:\/\//.test(result.url)) {
      console.error("[hub-api] InfinitePay renewal link creation failed",response.status,JSON.stringify(result).slice(0,1000));
      return json({error:"checkout_creation_failed",message:"We could not create your renewal payment. Please try again shortly."},502,origin);
    }
    checkout = result;
  } catch (error) {
    console.error("[hub-api] InfinitePay renewal request failed",error.message);
    return json({error:"checkout_unavailable",message:"The payment service did not respond. Please try again shortly."},502,origin);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT id FROM public.users WHERE id=$1 FOR UPDATE",[user.id]);
    const activeAgain = await client.query(
      "SELECT id FROM public.subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>NOW() LIMIT 1",
      [user.id]
    );
    if (activeAgain.rowCount) {
      await client.query("ROLLBACK");
      return json({error:"subscription_still_active",message:"Your current membership is still active."},409,origin);
    }
    const subResult = await client.query(
      "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency) VALUES($1,$2,'pending_review',$3,$4) RETURNING id",
      [user.id,planId,plan.price_cents,plan.currency]
    );
    await client.query(
      "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,provider_invoice_slug,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'infinitepay',$3,$3,$4,$5,$6,$7,'pending_review',NOW()+INTERVAL '48 hours')",
      [user.id,subResult.rows[0].id,orderNsu,checkout.invoice_slug||null,checkout.url,plan.price_cents,plan.currency]
    );
    await client.query(AUDIT_SQL.renewalCheckoutCreated,[user.id,subResult.rows[0].id,planId,orderNsu]);
    await client.query("COMMIT");
    return json({ok:true,status:"awaiting_payment",checkoutUrl:checkout.url,orderNsu},201,origin);
  } catch (error) {
    await client.query("ROLLBACK").catch(()=>{});
    const reference = randomUUID().slice(0,8).toUpperCase();
    console.error("[hub-api] renewal record failed",{
      reference,
      code:error.code || "unknown",
      constraint:error.constraint || null,
      message:error.message
    });
    return json({
      error:"renewal_record_failed",
      reference,
      message:"We could not safely record this renewal. Do not complete the payment link. Try again; contact support with reference " + reference + " if the problem continues."
    },500,origin);
  } finally {
    client.release();
  }
}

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
  const result = await confirmInfinitePayPayment(
    typeof body.order_nsu === "string" ? body.order_nsu : "",
    typeof body.transaction_nsu === "string" ? body.transaction_nsu : "",
    typeof body.slug === "string" ? body.slug : "",
    typeof body.receipt_url === "string" ? body.receipt_url : "",
    typeof body.capture_method === "string" ? body.capture_method : ""
  );
  if (!result.ok)
    return json({ok:false,status:"pending",reason:result.reason,message:"The payment is not yet confirmed. Access will be enabled only after InfinitePay verifies the transaction."},409,origin);

  const token = await createPersistentSession(result.userId);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1 AND status='active'",[result.userId]);
  await pool.query(
    "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'user_signed_in_after_payment','user',$1,jsonb_build_object('provider','infinitepay'))",
    [result.userId]
  );
  return json({
    ok:true,status:"approved",alreadyConfirmed:!!result.alreadyConfirmed,
    message:"Payment confirmed. Your account is active and you are now signed in."
  },200,origin,{"Set-Cookie":buildSessionCookie(token,SESSION_MAX_AGE)});
}

async function applyNegativeInfinitePayEvent(payment, eventType, transactionNsu, invoiceSlug, result) {
  if (result.success !== true || result.paid !== false || Number(result.amount) !== Number(payment.amount_cents))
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
    const applied = await applyNegativeInfinitePayEvent(payment,eventType,transactionNsu,invoiceSlug,checked.result);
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

async function login(req, origin) {
  const body = await bodyOf(req);
  const username = usernameOf(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  const validInput = Boolean(username) && username.length <= 50 && password.length >= 1 && password.length <= 128;
  const attemptKey = loginAttemptKey(username,clientAddress(req));
  const limitState = await loginRateLimitState(attemptKey);
  if (limitState.blocked_until && new Date(limitState.blocked_until).getTime() > Date.now())
    return json({error:"too_many_attempts",message:"Too many sign-in attempts. Please wait 15 minutes before trying again."},429,origin);
  if (!validInput) {
    await recordLoginFailure(attemptKey);
    return json({error:"invalid_credentials",message:"Your username or password is incorrect."},401,origin);
  }

  const result = await pool.query(
    "SELECT id,username,password_hash,role,status FROM public.users WHERE LOWER(username)=LOWER($1) LIMIT 1",
    [username]
  );
  const user = result.rows[0];
  const passwordValid = user ? await passwordMatches(password,user.password_hash) : false;
  if (!user || !passwordValid || user.status !== "active") {
    await recordLoginFailure(attemptKey);
    return json({error:"invalid_credentials",message:"Your username or password is incorrect."},401,origin);
  }

  await clearLoginFailures(attemptKey);
  const token = await createPersistentSession(user.id);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1",[user.id]);
  await pool.query(
    "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id) VALUES($1,'user_signed_in','user',$1)",
    [user.id]
  );
  return json({ok:true,user:{id:user.id,username:user.username,role:user.role},expiresIn:SESSION_MAX_AGE},200,origin,
    {"Set-Cookie":buildSessionCookie(token,SESSION_MAX_AGE)});
}
async function me(req, origin) {
  const user = await identity(req);
  if (!user) return json({error:"unauthorized",message:"Your session is invalid or has expired."},401,origin);
  const activeToken = sessionToken(req);
  await pool.query("UPDATE public.sessions SET expires_at=NOW()+INTERVAL '30 days' WHERE id=$1 AND revoked_at IS NULL",[user.session_id]);

  const access = await pool.query(
    "SELECT DISTINCT s.code,s.name FROM public.subscriptions sub JOIN public.payments pay ON pay.subscription_id=sub.id JOIN public.plan_system_access psa ON psa.plan_id=sub.plan_id JOIN public.systems s ON s.id=psa.system_id WHERE sub.user_id=$1 AND sub.status='active' AND pay.status='approved' AND sub.current_period_end>NOW() AND s.is_active=TRUE ORDER BY s.name",
    [user.id]
  );
  const subscription = await pool.query(
    "SELECT sub.id,sub.plan_id,sub.status,sub.price_cents,sub.currency,sub.current_period_start,sub.current_period_end,sub.cancel_at_period_end,p.code AS plan_code,p.tier_code,p.name AS plan_name,p.billing_interval FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status IN ('active','expired','canceled') ORDER BY sub.created_at DESC LIMIT 1",
    [user.id]
  );
  const pending = await pool.query(
    "SELECT sub.id AS subscription_id,sub.plan_id,sub.price_cents,sub.currency,p.name AS plan_name,p.billing_interval,pay.checkout_url,pay.due_at,pay.created_at FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status='pending_review' AND sub.status='pending_review' AND (pay.due_at IS NULL OR pay.due_at>NOW()) ORDER BY pay.created_at DESC LIMIT 1",
    [user.id]
  );
  const accessCheck = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM public.subscriptions sub WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND EXISTS (SELECT 1 FROM public.payments pay WHERE pay.subscription_id=sub.id AND pay.status='approved')) AS active",
    [user.id]
  );
  const activity = await pool.query(
    "SELECT event_type,entity_type,details,created_at FROM public.audit_log WHERE actor_user_id=$1 ORDER BY created_at DESC LIMIT 8",
    [user.id]
  );
  const hasAccess = accessCheck.rows[0]?.active===true;
  const pendingCheckout = pending.rows[0] || null;
  const accessStatus = hasAccess ? "active" : pendingCheckout ? "payment_pending" : "renewal_due";
  return json({
    user:{id:user.id,username:user.username,role:user.role,lastLoginAt:user.last_login_at},
    access:{status:accessStatus,validUntil:hasAccess?subscription.rows[0]?.current_period_end??null:null},
    subscription:subscription.rows[0] || null,
    pendingCheckout,
    systems:hasAccess?access.rows:[],
    recentActivity:activity.rows
  },200,origin,activeToken?{"Set-Cookie":buildSessionCookie(activeToken,SESSION_MAX_AGE)}:{});
}
async function trackAccess(req, origin) {
  const user = await identity(req);
  if (!user) return json({error:"unauthorized",message:"Your session is invalid or has expired."},401,origin);
  const body = await bodyOf(req);
  const systemCode = typeof body.systemCode==="string" ? body.systemCode.trim().toUpperCase() : "";
  if (!/^[A-Z0-9_-]{2,30}$/.test(systemCode))
    return json({error:"invalid_system",message:"Choose a valid SOUTHSTAR system."},400,origin);
  const allowed = await pool.query(
    "SELECT s.id,s.code,s.name FROM public.systems s JOIN public.plan_system_access psa ON psa.system_id=s.id JOIN public.subscriptions sub ON sub.plan_id=psa.plan_id JOIN public.payments pay ON pay.subscription_id=sub.id WHERE s.code=$1 AND s.is_active=TRUE AND sub.user_id=$2 AND sub.status='active' AND pay.status='approved' AND (sub.current_period_end IS NULL OR sub.current_period_end>NOW()) LIMIT 1",
    [systemCode,user.id]
  );
  if (!allowed.rowCount)
    return json({error:"access_not_included",message:"This system is not currently included in your active subscription."},403,origin);
  await pool.query(AUDIT_SQL.systemOpened,[user.id,allowed.rows[0].id,allowed.rows[0].code]);
  return json({ok:true,system:{code:allowed.rows[0].code,name:allowed.rows[0].name}},201,origin);
}
async function logout(req, origin) {
  const token = sessionToken(req);
  if (token)
    await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE token_hash=$1 AND revoked_at IS NULL",[digest(token)]);
  return json({ok:true},200,origin,{"Set-Cookie":clearSessionCookie()});
}
export default {
  async fetch(req) {
    const origin = originOf(req);
    if (req.method==="OPTIONS") {
      if (!origin) return new Response(null,{status:403});
      return new Response(null,{status:204,headers:{
        "Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS",
        "Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Credentials":"true","Access-Control-Max-Age":"600","Vary":"Origin"
      }});
    }
    if (req.headers.has("origin") && !origin) return json({error:"origin_not_allowed"},403);
    const path = new URL(req.url).pathname.replace(/\/+$/,"") || "/";
    try {
      if (req.method==="GET" && path==="/health") {
        await pool.query("SELECT 1");
        return json({ok:true,service:"SOUTHSTAR HUB API",database:"connected",payments:"infinitepay"},200,origin);
      }
      if (req.method==="POST" && path==="/access/check") return await checkSystemAccess(req,origin);
      if (req.method==="GET" && path==="/plans") return await plans(origin);
      if (req.method==="POST" && path==="/checkout/create") return await createCheckout(req,origin);
      if (req.method==="POST" && path==="/subscriptions/renew") return await createRenewalCheckout(req,origin);
      if (req.method==="POST" && path==="/payments/verify") return await verifyPayment(req,origin);
      if (req.method==="POST" && path==="/webhooks/infinitepay") return await infinitePayWebhook(req);
      if (req.method==="POST" && path==="/auth/login") return await login(req,origin);
      if (req.method==="GET" && path==="/auth/me") return await me(req,origin);
      if (req.method==="POST" && path==="/activity/access") return await trackAccess(req,origin);
      if (req.method==="POST" && path==="/auth/logout") return await logout(req,origin);
      return json({error:"not_found"},404,origin);
    } catch (error) {
      const status = Number.isInteger(error.status)?error.status:500;
      if (status>=500) console.error("[hub-api] request failed",error.message);
      return json({error:status>=500?"internal_error":"invalid_request",
        message:status>=500?"The service could not complete this request.":error.message},status,origin);
    }
  }
};

// Rebuild trigger: Neon Functions deployments use the generated, self-contained dist/index.mjs bundle.
