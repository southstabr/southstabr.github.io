import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Pool } from "@neondatabase/serverless";

const scrypt = promisify(scryptCallback);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
pool.on("error", (error) => console.error("[hub-api] database client error", error.message));

const ALLOWED_ORIGIN = "https://southstabr.github.io";
const SESSION_HOURS = 8;
const INFINITEPAY_API = "https://api.checkout.infinitepay.io";
const SITE_RETURN_URL = "https://southstabr.github.io/account/?payment=return";
const RENEWAL_RETURN_URL = "https://southstabr.github.io/renewal/?payment=return";

function json(body, status = 200, origin = null) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin"
  };
  if (origin === ALLOWED_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    headers["Access-Control-Max-Age"] = "600";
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
async function identity(req) {
  const token = bearer(req);
  if (!token) return null;
  const result = await pool.query(
    "SELECT u.id,u.username,u.role,u.last_login_at,s.id AS session_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active' LIMIT 1",
    [digest(token)]
  );
  return result.rows[0] || null;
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
  const planId = typeof body.planId === "string" ? body.planId : "";
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username))
    return json({ error:"invalid_username", message:"Use 3–50 characters: letters, numbers, full stops, underscores, or hyphens." },400,origin);
  if (password.length < 10 || password.length > 128)
    return json({ error:"invalid_password", message:"Your password must contain 10–128 characters." },400,origin);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(planId))
    return json({ error:"invalid_plan", message:"Choose an available subscription plan." },400,origin);
  const apiKey = process.env.INFINITEPAY_API_KEY;
  const handle = process.env.INFINITEPAY_HANDLE;
  if (!apiKey || !handle) return json({ error:"payment_unavailable",message:"Online payments are temporarily unavailable." },503,origin);

  const planResult = await pool.query("SELECT id,name,price_cents,currency,billing_interval FROM public.plans WHERE id=$1 AND is_active=TRUE LIMIT 1",[planId]);
  const plan = planResult.rows[0];
  if (!plan) return json({ error:"plan_unavailable",message:"That subscription plan is no longer available." },409,origin);
  if (plan.currency !== "BRL" || Number(plan.price_cents) < 100)
    return json({ error:"plan_configuration",message:"This plan is not configured for a valid InfinitePay checkout." },409,origin);
  const exists = await pool.query("SELECT 1 FROM public.users WHERE LOWER(username)=LOWER($1) LIMIT 1",[username]);
  if (exists.rowCount) return json({ error:"username_taken",message:"That username is already in use." },409,origin);

  const orderNsu = "HUB-" + randomUUID().replace(/-/g,"").toUpperCase();
  const validUntil = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  const payload = {
    handle,
    order_nsu: orderNsu,
    redirect_url: SITE_RETURN_URL,
    webhook: {
      url: "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/webhooks/infinitepay",
      events: ["paid","settled","refunded","canceled","payment_failed"]
    },
    items: [{ quantity:1, price:Number(plan.price_cents), description:"SOUTHSTAR HUB — " + plan.name }],
    options: { single_payment:true, valid_until:validUntil, payment_methods_enabled:["pix","credit_card"] }
  };
  let checkout;
  try {
    const response = await fetch(INFINITEPAY_API + "/links", {
      method:"POST",
      headers:{"Content-Type":"application/json","X-Api-Key":apiKey},
      body:JSON.stringify(payload),
      signal:AbortSignal.timeout(15000)
    });
    const result = await response.json().catch(()=>({}));
    if (!response.ok || typeof result.url !== "string" || !/^https:\/\//.test(result.url)) {
      console.error("[hub-api] InfinitePay link creation failed",response.status,JSON.stringify(result).slice(0,1000));
      return json({error:"checkout_creation_failed",message:"We could not create your payment checkout. Please try again shortly."},502,origin);
    }
    checkout = result;
  } catch (error) {
    console.error("[hub-api] InfinitePay request failed",error.message);
    return json({error:"checkout_unavailable",message:"The payment service did not respond. Please try again shortly."},502,origin);
  }

  const hash = await passwordHash(password);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const userResult = await client.query(
      "INSERT INTO public.users(username,password_hash,status) VALUES($1,$2,'pending') RETURNING id,username",
      [username,hash]
    );
    const user = userResult.rows[0];
    const subResult = await client.query(
      "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency) VALUES($1,$2,'pending_review',$3,$4) RETURNING id",
      [user.id,planId,plan.price_cents,plan.currency]
    );
    await client.query(
      "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,provider_invoice_slug,checkout_url,amount_cents,currency,status) VALUES($1,$2,'infinitepay',$3,$3,$4,$5,$6,$7,'pending_review')",
      [user.id,subResult.rows[0].id,orderNsu,checkout.invoice_slug || null,checkout.url,plan.price_cents,plan.currency]
    );
    await client.query(
      "INSERT INTO public.audit_log(event_type,entity_type,entity_id,details) VALUES('checkout_created','user',$1,jsonb_build_object('plan_id',$2::text,'provider','infinitepay','order_nsu',$3))",
      [user.id,planId,orderNsu]
    );
    await client.query("COMMIT");
    return json({ok:true,status:"awaiting_payment",checkoutUrl:checkout.url,orderNsu:orderNsu},201,origin);
  } catch (error) {
    await client.query("ROLLBACK").catch(()=>{});
    if (error.code==="23505") return json({error:"username_taken",message:"That username is already in use."},409,origin);
    console.error("[hub-api] checkout record failed",error.message);
    return json({error:"checkout_record_failed",message:"The checkout was created, but we could not save the account request. Please contact support before paying."},500,origin);
  } finally { client.release(); }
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
  const payload = {
    handle,
    order_nsu:orderNsu,
    redirect_url:RENEWAL_RETURN_URL,
    webhook:{
      url:"https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/webhooks/infinitepay",
      events:["paid","settled","refunded","canceled","payment_failed"]
    },
    items:[{quantity:1,price:Number(plan.price_cents),description:"SOUTHSTAR HUB — "+plan.name+" monthly renewal"}],
    options:{single_payment:true,valid_until:validUntil,payment_methods_enabled:["pix","credit_card"]}
  };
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
    await client.query(
      "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'membership_renewal_checkout_created','subscription',$2,jsonb_build_object('plan_id',$3::text,'provider','infinitepay','order_nsu',$4))",
      [user.id,subResult.rows[0].id,planId,orderNsu]
    );
    await client.query("COMMIT");
    return json({ok:true,status:"awaiting_payment",checkoutUrl:checkout.url,orderNsu},201,origin);
  } catch (error) {
    await client.query("ROLLBACK").catch(()=>{});
    console.error("[hub-api] renewal record failed",error.message);
    return json({error:"renewal_record_failed",message:"The renewal checkout was created, but we could not save it. Please contact support before paying."},500,origin);
  } finally {
    client.release();
  }
}

async function confirmInfinitePayPayment(orderNsu, transactionNsu, invoiceSlug, receiptUrl, captureMethod) {
  if (!orderNsu || !transactionNsu || !invoiceSlug) return {ok:false,reason:"missing_payment_reference"};
  const existing = await pool.query(
    "SELECT p.id,p.status,p.amount_cents,p.user_id,p.subscription_id,p.provider_invoice_slug FROM public.payments p WHERE p.provider='infinitepay' AND p.provider_order_id=$1 LIMIT 1",
    [orderNsu]
  );
  const payment = existing.rows[0];
  if (!payment) return {ok:false,reason:"unknown_order"};
  if (payment.status==="approved") return {ok:true,alreadyConfirmed:true};
  const apiKey = process.env.INFINITEPAY_API_KEY;
  const handle = process.env.INFINITEPAY_HANDLE;
  if (!apiKey || !handle) throw new Error("InfinitePay API key or merchant handle is not configured.");

  const response = await fetch(INFINITEPAY_API + "/payment_check", {
    method:"POST",
    headers:{"Content-Type":"application/json","X-Api-Key":apiKey},
    body:JSON.stringify({handle:handle,order_nsu:orderNsu,transaction_nsu:transactionNsu,slug:invoiceSlug}),
    signal:AbortSignal.timeout(12000)
  });
  const result = await response.json().catch(()=>({}));
  if (!response.ok || result.success !== true || result.paid !== true)
    return {ok:false,reason:"payment_not_confirmed"};
  if (Number(result.amount) !== Number(payment.amount_cents))
    return {ok:false,reason:"amount_mismatch"};

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      "SELECT id,status,user_id,subscription_id,amount_cents FROM public.payments WHERE id=$1 FOR UPDATE",
      [payment.id]
    );
    const row = locked.rows[0];
    if (row.status==="approved") {
      await client.query("COMMIT");
      return {ok:true,alreadyConfirmed:true};
    }
    if (Number(row.amount_cents)!==Number(result.amount)) {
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
    await client.query(
      "INSERT INTO public.audit_log(event_type,entity_type,entity_id,details) VALUES('infinitepay_payment_confirmed','payment',$1,jsonb_build_object('order_nsu',$2,'transaction_nsu',$3,'invoice_slug',$4,'amount', $5))",
      [row.id,orderNsu,transactionNsu,invoiceSlug,Number(result.amount)]
    );
    await client.query("COMMIT");
    return {ok:true,alreadyConfirmed:false};
  } catch (error) {
    await client.query("ROLLBACK").catch(()=>{});
    if (error.code==="23505") return {ok:false,reason:"transaction_already_used"};
    throw error;
  } finally { client.release(); }
}
async function verifyPayment(req, origin) {
  const body = await bodyOf(req);
  const result = await confirmInfinitePayPayment(
    typeof body.order_nsu==="string"?body.order_nsu:"",
    typeof body.transaction_nsu==="string"?body.transaction_nsu:"",
    typeof body.slug==="string"?body.slug:"",
    typeof body.receipt_url==="string"?body.receipt_url:"",
    typeof body.capture_method==="string"?body.capture_method:""
  );
  if (!result.ok) return json({ok:false,status:"pending",reason:result.reason,message:"Payment has not yet been confirmed. Your account will be activated automatically once InfinitePay confirms it."},409,origin);
  return json({ok:true,status:"approved",alreadyConfirmed:!!result.alreadyConfirmed,message:"Payment confirmed. Your HUB account is now active. You can sign in."},200,origin);
}
async function infinitePayWebhook(req) {
  const body = await bodyOf(req);
  const orderNsu = typeof body.order_nsu==="string"?body.order_nsu:"";
  const transactionNsu = typeof body.transaction_nsu==="string"?body.transaction_nsu:"";
  const invoiceSlug = typeof body.invoice_slug==="string"?body.invoice_slug:(typeof body.slug==="string"?body.slug:"");
  if (!orderNsu || !transactionNsu || !invoiceSlug) return json({error:"invalid_webhook"},400);
  const known = await pool.query(
    "SELECT id FROM public.payments WHERE provider='infinitepay' AND provider_order_id=$1 LIMIT 1",
    [orderNsu]
  );
  if (!known.rowCount) return json({ok:true,ignored:true});
  try {
    const result = await confirmInfinitePayPayment(orderNsu,transactionNsu,invoiceSlug,
      typeof body.receipt_url==="string"?body.receipt_url:"",
      typeof body.capture_method==="string"?body.capture_method:"");
    if (!result.ok && result.reason!=="payment_not_confirmed") {
      console.warn("[hub-api] webhook not applied",result.reason);
    }
    return json({ok:true,confirmed:!!result.ok});
  } catch (error) {
    console.error("[hub-api] webhook verification failed",error.message);
    return json({error:"verification_failed"},500);
  }
}
async function login(req, origin) {
  const body = await bodyOf(req);
  const username = usernameOf(body.username);
  const password = typeof body.password==="string" ? body.password : "";
  if (!username || !password || username.length>50 || password.length>128)
    return json({ error:"invalid_credentials",message:"Your username or password is incorrect." },400,origin);
  const result = await pool.query(
    "SELECT id,username,password_hash,role,status FROM public.users WHERE LOWER(username)=LOWER($1) LIMIT 1",[username]
  );
  const user = result.rows[0];
  if (!user || !(await passwordMatches(password,user.password_hash)))
    return json({ error:"invalid_credentials",message:"Your username or password is incorrect." },401,origin);
  if (user.status==="pending")
    return json({ error:"account_pending",message:"Your account is awaiting payment confirmation. You cannot sign in yet." },403,origin);
  if (user.status!=="active")
    return json({ error:"account_blocked",message:"This account is currently unavailable. Contact the HUB administrator." },403,origin);
  const token = randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO public.sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '8 hours')",[user.id,digest(token)]);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1",[user.id]);
  await pool.query("INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id) VALUES($1,'user_signed_in','user',$1)",[user.id]);
  return json({ ok:true,accessToken:token,expiresIn:SESSION_HOURS*3600,user:{id:user.id,username:user.username,role:user.role} },200,origin);
}
async function me(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error:"unauthorized",message:"Your session is invalid or has expired." },401,origin);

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
  },200,origin);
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
  await pool.query(
    "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'system_opened','system',$2,jsonb_build_object('system_code',$3))",
    [user.id,allowed.rows[0].id,allowed.rows[0].code]
  );
  return json({ok:true,system:{code:allowed.rows[0].code,name:allowed.rows[0].name}},201,origin);
}
async function logout(req, origin) {
  const token = bearer(req);
  if (token) await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE token_hash=$1 AND revoked_at IS NULL",[digest(token)]);
  return json({ ok:true },200,origin);
}
export default {
  async fetch(req) {
    const origin = originOf(req);
    if (req.method==="OPTIONS") {
      if (!origin) return new Response(null,{status:403});
      return new Response(null,{status:204,headers:{
        "Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS",
        "Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Max-Age":"600","Vary":"Origin"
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
