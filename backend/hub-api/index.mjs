import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Pool } from "@neondatabase/serverless";
import { AUDIT_SQL } from "./modules/audit-sql.mjs";
import { buildInfinitePayCheckoutPayload } from "./modules/checkout-payload.mjs";
import { readSessionCookie, buildSessionCookie, clearSessionCookie } from "./modules/session-cookie.mjs";
import { loginAttemptKey } from "./modules/security-identifiers.mjs";
import { createRegistrationHandler } from "./modules/registration-flow.mjs";
import { createPaymentHandlers } from "./modules/payment-flow.mjs";
import { createPaymentStatusHandler } from "./modules/payment-status.mjs";
import { createRenewalHandler } from "./modules/renewal-flow.mjs";

const scrypt = promisify(scryptCallback);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
pool.on("error", (error) => console.error("[hub-api] database client error", error.message));
const contentPool = new Pool({ connectionString: process.env.CONTENT_DATABASE_URL, max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
contentPool.on("error", (error) => console.error("[hub-api] content database client error", error.message));

const ALLOWED_ORIGIN = "https://southstabr.github.io";
const SESSION_DAYS = 365;
const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;
const PENDING_SESSION_MAX_AGE = 48 * 60 * 60;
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
    headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, OPTIONS";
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
async function bodyOf(req, maxLength = 10000) {
  if (!(req.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    throw Object.assign(new Error("Content-Type must be application/json."), { status: 415 });
  }
  const raw = await req.text();
  if (raw.length > maxLength) throw Object.assign(new Error("Request body is too large."), { status: 413 });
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

// Equalise the expensive password check for usernames that are not registered.
const DUMMY_PASSWORD_HASH = "scrypt$32768$8$1$2e8ae4ecf79aedd5fd757d01d24ddc73$0684431ddb428d4a013090296eca53423f78cce0bddaa15222888e00f4dbf2f673c075e2693cc554722c9882d779f30f035a47c5dc650aa10402773b618505a9";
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
    "INSERT INTO public.sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '365 days')",
    [userId,digest(token)]
  );
  return token;
}

async function createPendingRegistrationSession(userId) {
  const token = randomBytes(32).toString("base64url");
  await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",[userId]);
  await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '48 hours')",
    [userId,digest(token)]
  );
  return token;
}

async function getSessionForRequest(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const result = await pool.query(
    "SELECT id,user_id FROM public.sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
    [digest(token)]
  );
  return result.rows[0] ? {...result.rows[0],token} : null;
}

async function extendSession(sessionId) {
  await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+INTERVAL '365 days' WHERE id=$1 AND revoked_at IS NULL",
    [sessionId]
  );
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

async function refreshUserSession(req, user) {
  await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+INTERVAL '365 days' WHERE id=$1 AND revoked_at IS NULL",
    [user.session_id]
  );
  const token = sessionToken(req);
  return token ? { "Set-Cookie": buildSessionCookie(token, SESSION_MAX_AGE) } : {};
}

async function checkSystemAccess(req, origin) {
  const body = await bodyOf(req);
  const systemCode = typeof body.systemCode === "string" ? body.systemCode.trim().toUpperCase() : "";
  if (!/^[A-Z0-9_-]{2,30}$/.test(systemCode)) {
    return json({ authorized: false, reason: "invalid_system", message: "The requested SOUTHSTAR product is invalid." }, 400, origin);
  }
  const user = await identity(req);
  if (!user) {
    return json({ authorized: false, reason: "login_required", redirectUrl: HUB_LOGIN_URL, message: "Sign in to SOUTHSTAR HUB to continue." }, 401, origin);
  }
  const sessionHeaders = await refreshUserSession(req, user);
  const access = await pool.query(
    "SELECT s.code,s.name,sub.current_period_end FROM public.systems s JOIN public.plan_system_access psa ON psa.system_id=s.id JOIN public.subscriptions sub ON sub.plan_id=psa.plan_id WHERE s.code=$1 AND s.is_active=TRUE AND sub.user_id=$2 AND sub.status='active' AND sub.current_period_end IS NOT NULL AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [systemCode, user.id]
  );
  if (!access.rowCount) {
    return json({ authorized: false, reason: "payment_required", redirectUrl: HUB_RENEWAL_URL, message: "Your SOUTHSTAR membership needs to be renewed." }, 403, origin, sessionHeaders);
  }
  return json({
    authorized: true,
    reason: "membership_active",
    system: { code: access.rows[0].code, name: access.rows[0].name },
    validUntil: access.rows[0].current_period_end
  }, 200, origin, sessionHeaders);
}

async function readContentDocument(req, origin, productCode) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Your session is invalid or has expired." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const result = await contentPool.query(
    "SELECT schema_version,revision,payload,updated_at FROM public.content_documents WHERE user_id=$1 AND product_code=$2 AND document_key='workspace' LIMIT 1",
    [user.id, productCode]
  );
  const row = result.rows[0];
  return json({
    ok: true,
    document: row ? {
      schemaVersion: Number(row.schema_version),
      revision: Number(row.revision),
      payload: row.payload,
      updatedAt: row.updated_at
    } : null
  }, 200, origin, sessionHeaders);
}

async function writeContentDocument(req, origin, productCode) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Your session is invalid or has expired." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req, 4 * 1024 * 1024);
  const payload = body && typeof body.payload === "object" && body.payload !== null && !Array.isArray(body.payload)
    ? body.payload : null;
  const schemaVersion = Number.isInteger(body?.schemaVersion) && body.schemaVersion > 0 ? body.schemaVersion : 1;
  const expectedRevision = body?.expectedRevision;
  if (!payload || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    return json({ error: "invalid_content_document", message: "A content object and expected revision are required." }, 400, origin, sessionHeaders);
  }
  if (JSON.stringify(payload).length > 3_800_000) {
    return json({ error: "content_too_large", message: "This workspace is too large to synchronise in one request." }, 413, origin, sessionHeaders);
  }
  const client = await contentPool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))", [user.id, productCode]);
    const currentResult = await client.query(
      "SELECT schema_version,revision,payload,updated_at FROM public.content_documents WHERE user_id=$1 AND product_code=$2 AND document_key='workspace' FOR UPDATE",
      [user.id, productCode]
    );
    const current = currentResult.rows[0] || null;
    if (!current && expectedRevision !== 0) {
      await client.query("ROLLBACK");
      return json({ error: "content_revision_conflict", currentRevision: 0, message: "The server copy changed. Your local copy has been preserved." }, 409, origin, sessionHeaders);
    }
    if (current && Number(current.revision) !== expectedRevision) {
      await client.query("ROLLBACK");
      return json({ error: "content_revision_conflict", currentRevision: Number(current.revision), message: "The server copy changed elsewhere. Your local copy has been preserved." }, 409, origin, sessionHeaders);
    }
    let saved;
    if (!current) {
      const inserted = await client.query(
        "INSERT INTO public.content_documents(user_id,product_code,document_key,schema_version,revision,payload) VALUES($1,$2,'workspace',$3,1,$4::jsonb) RETURNING revision,updated_at",
        [user.id, productCode, schemaVersion, JSON.stringify(payload)]
      );
      saved = inserted.rows[0];
    } else {
      await client.query(
        "INSERT INTO public.content_document_revisions(user_id,product_code,document_key,revision,schema_version,payload) VALUES($1,$2,'workspace',$3,$4,$5::jsonb) ON CONFLICT DO NOTHING",
        [user.id, productCode, Number(current.revision), Number(current.schema_version), JSON.stringify(current.payload)]
      );
      const updated = await client.query(
        "UPDATE public.content_documents SET schema_version=$3,revision=revision+1,payload=$4::jsonb,updated_at=NOW() WHERE user_id=$1 AND product_code=$2 AND document_key='workspace' AND revision=$5 RETURNING revision,updated_at",
        [user.id, productCode, schemaVersion, JSON.stringify(payload), expectedRevision]
      );
      if (!updated.rowCount) {
        await client.query("ROLLBACK");
        return json({ error: "content_revision_conflict", message: "The server copy changed during this save. Your local copy has been preserved." }, 409, origin, sessionHeaders);
      }
      saved = updated.rows[0];
    }
    await client.query(
      "DELETE FROM public.content_document_revisions WHERE user_id=$1 AND product_code=$2 AND document_key='workspace' AND revision NOT IN (SELECT revision FROM public.content_document_revisions WHERE user_id=$1 AND product_code=$2 AND document_key='workspace' ORDER BY revision DESC LIMIT 20)",
      [user.id, productCode]
    );
    await client.query("COMMIT");
    return json({ ok: true, revision: Number(saved.revision), updatedAt: saved.updated_at }, 200, origin, sessionHeaders);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error.code === "23505") {
      return json({ error: "content_revision_conflict", message: "Another device created this workspace first. Your local copy has been preserved." }, 409, origin, sessionHeaders);
    }
    throw error;
  } finally {
    client.release();
  }
}

async function plans(origin) {
  const result = await pool.query(
    "SELECT p.id,p.code,p.tier_code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,p.is_active,p.family_seats FROM public.plans p ORDER BY p.sort_order,p.billing_interval"
  );
  return json({ plans: result.rows }, 200, origin);
}
const createCheckout = createRegistrationHandler({
  pool,bodyOf,json,usernameOf,passwordHash,passwordMatches,randomUUID,
  buildInfinitePayCheckoutPayload,SITE_RETURN_URL,AUDIT_SQL,INFINITEPAY_API,
  createPendingRegistrationSession,buildSessionCookie,PENDING_SESSION_MAX_AGE
});

const createRenewalCheckout = createRenewalHandler({
  pool,bodyOf,json,identity,randomUUID,buildInfinitePayCheckoutPayload,
  RENEWAL_RETURN_URL,AUDIT_SQL,INFINITEPAY_API
});

const {verifyPayment,infinitePayWebhook} = createPaymentHandlers({
  pool,bodyOf,json,INFINITEPAY_API,getSessionForRequest,extendSession,
  SESSION_MAX_AGE,buildSessionCookie,AUDIT_SQL
});
const currentPayment = createPaymentStatusHandler({
  pool,getSessionForRequest,extendSession,buildSessionCookie,SESSION_MAX_AGE,json
});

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
  const passwordValid = await passwordMatches(password,user?.password_hash || DUMMY_PASSWORD_HASH);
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
  await pool.query("UPDATE public.sessions SET expires_at=NOW()+INTERVAL '365 days' WHERE id=$1 AND revoked_at IS NULL",[user.session_id]);

  const access = await pool.query(
    "SELECT DISTINCT s.code,s.name FROM public.subscriptions sub JOIN public.plan_system_access psa ON psa.plan_id=sub.plan_id JOIN public.systems s ON s.id=psa.system_id WHERE sub.user_id=$1 AND sub.status='active' AND public.subscription_has_valid_entitlement(sub.id) AND sub.current_period_end>NOW() AND s.is_active=TRUE ORDER BY s.name",
    [user.id]
  );
  const subscription = await pool.query(
    "SELECT sub.id,sub.plan_id,sub.status,sub.price_cents,sub.currency,sub.current_period_start,sub.current_period_end,sub.cancel_at_period_end,p.code AS plan_code,p.tier_code,p.name AS plan_name,p.billing_interval,p.family_seats,grant_record.grant_type,grant_record.ends_at AS grant_ends_at FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id LEFT JOIN LATERAL (SELECT grant_type,ends_at FROM public.subscription_grants WHERE subscription_id=sub.id AND revoked_at IS NULL AND starts_at<=NOW() AND ends_at>NOW() ORDER BY created_at DESC LIMIT 1) grant_record ON TRUE WHERE sub.user_id=$1 AND sub.status IN ('active','expired','canceled') ORDER BY sub.created_at DESC LIMIT 1",
    [user.id]
  );
  const pending = await pool.query(
    "SELECT sub.id AS subscription_id,sub.plan_id,sub.price_cents,sub.currency,p.name AS plan_name,p.billing_interval,pay.checkout_url,pay.due_at,pay.created_at FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status IN ('pending_review','expired') AND pay.due_at>NOW() ORDER BY pay.created_at DESC LIMIT 1",
    [user.id]
  );
  const accessCheck = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM public.subscriptions sub WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id)) AS active",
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
    "SELECT s.id,s.code,s.name FROM public.systems s JOIN public.plan_system_access psa ON psa.system_id=s.id JOIN public.subscriptions sub ON sub.plan_id=psa.plan_id WHERE s.code=$1 AND s.is_active=TRUE AND sub.user_id=$2 AND sub.status='active' AND public.subscription_has_valid_entitlement(sub.id) AND (sub.current_period_end IS NULL OR sub.current_period_end>NOW()) LIMIT 1",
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
        "Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, PUT, OPTIONS",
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
      if (req.method==="GET" && path==="/content/moneta") return await readContentDocument(req,origin,"MONETA");
      if (req.method==="PUT" && path==="/content/moneta") return await writeContentDocument(req,origin,"MONETA");
      if (req.method==="GET" && path==="/content/dictionary") return await readContentDocument(req,origin,"DICTIONARY");
      if (req.method==="PUT" && path==="/content/dictionary") return await writeContentDocument(req,origin,"DICTIONARY");
      if (req.method==="POST" && path==="/access/check") return await checkSystemAccess(req,origin);
      if (req.method==="GET" && path==="/plans") return await plans(origin);
      if (req.method==="POST" && path==="/checkout/create") return await createCheckout(req,origin);
      if (req.method==="POST" && path==="/subscriptions/renew") return await createRenewalCheckout(req,origin);
      // The account payment screen reads only the authenticated user’s latest InfinitePay order.
      if (req.method==="GET" && path==="/payments/current") return await currentPayment(req,origin);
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
