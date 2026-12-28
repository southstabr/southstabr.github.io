import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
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
const accountContext = new AsyncLocalStorage();
function createDatabasePool(connectionString,label) {
  if(!connectionString)throw new Error(label+" database connection is not configured.");
  const database=new Pool({connectionString,max:5,idleTimeoutMillis:10000,connectionTimeoutMillis:8000});
  database.on("error",error=>console.error("[hub-api] "+label+" database client error",error.message));
  return database;
}
const accountPools=Object.freeze({
  A:createDatabasePool(process.env.ACCOUNTS_A_DATABASE_URL||process.env.DATABASE_URL,"ACCOUNTS A"),
  B:createDatabasePool(process.env.ACCOUNTS_B_DATABASE_URL,"ACCOUNTS B")
});
const directoryPool=createDatabasePool(process.env.DIRECTORY_DATABASE_URL,"DIRECTORY");
const pool=new Proxy(Object.create(null),{
  get(_target,property) {
    const shardId=accountContext.getStore()?.shardId||"A";
    const database=accountPools[shardId]||accountPools.A;
    const value=Reflect.get(database,property,database);
    return typeof value==="function"?value.bind(database):value;
  }
});
const contentPool = new Pool({ connectionString: process.env.CONTENT_DATABASE_URL, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
contentPool.on("error", (error) => console.error("[hub-api] legacy content database client error", error.message));

const ALLOWED_ORIGIN = "https://southstabr.github.io";
const SESSION_DAYS = 30;
const SESSION_ABSOLUTE_DAYS = 90;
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
function currentShardId() {
  return accountContext.getStore()?.shardId||"A";
}
async function reserveRegistrationShard(username) {
  const normalized=String(username||"").trim().toLowerCase();
  if(!/^[a-z0-9._-]{3,50}$/.test(normalized))return {shardId:"A",reservationId:null};
  const existingAccount=await directoryPool.query(
    "SELECT shard_id FROM public.account_directory WHERE username_normalized=$1 AND account_status<>'deleted' LIMIT 1",
    [normalized]
  );
  if(existingAccount.rowCount)return {shardId:existingAccount.rows[0].shard_id,reservationId:null};
  const client=await directoryPool.connect();
  try {
    await client.query("BEGIN");
    const existing=await client.query(
      "SELECT reservation_id,shard_id,reservation_status,expires_at FROM public.shard_reservations WHERE username_normalized=$1 FOR UPDATE",
      [normalized]
    );
    const row=existing.rows[0];
    if(row?.reservation_status==="pending"&&new Date(row.expires_at).getTime()>Date.now()){
      await client.query("COMMIT");
      return {shardId:row.shard_id,reservationId:row.reservation_id};
    }
    if(row?.reservation_status==="pending"){
      await client.query("UPDATE public.shard_registry SET reserved_count=GREATEST(0,reserved_count-1),updated_at=NOW() WHERE shard_id=$1",[row.shard_id]);
      await client.query("UPDATE public.shard_reservations SET reservation_status='expired' WHERE reservation_id=$1",[row.reservation_id]);
    }
    const selected=await client.query(
      "SELECT shard_id FROM public.shard_registry WHERE enabled=TRUE ORDER BY (account_count+reserved_count)::numeric/weight ASC,shard_id ASC LIMIT 1 FOR UPDATE"
    );
    if(!selected.rowCount)throw new Error("No account shard is currently enabled.");
    const shardId=selected.rows[0].shard_id;
    let reservation;
    if(row){
      reservation=await client.query(
        "UPDATE public.shard_reservations SET shard_id=$2,reservation_status='pending',created_at=NOW(),expires_at=NOW()+INTERVAL '30 minutes',committed_user_id=NULL,committed_at=NULL WHERE reservation_id=$1 RETURNING reservation_id",
        [row.reservation_id,shardId]
      );
    }else{
      reservation=await client.query(
        "INSERT INTO public.shard_reservations(username_normalized,shard_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 minutes') RETURNING reservation_id",
        [normalized,shardId]
      );
    }
    await client.query("UPDATE public.shard_registry SET reserved_count=reserved_count+1,updated_at=NOW() WHERE shard_id=$1",[shardId]);
    await client.query("COMMIT");
    return {shardId,reservationId:reservation.rows[0].reservation_id};
  }catch(error){
    await client.query("ROLLBACK").catch(()=>{});
    throw error;
  }finally{client.release();}
}
async function resolveRequestShard(req,path) {
  if(path==="/health"||path==="/plans")return {shardId:"A",reservationId:null};
  if(path==="/finance/token/verify"){
    const token=bearer(req);
    if(!token)return {shardId:"A",reservationId:null};
    const result=await directoryPool.query(
      "SELECT shard_id FROM public.finance_token_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
      [digest(token)]
    );
    return {shardId:result.rows[0]?.shard_id||"A",reservationId:null};
  }
  if(path==="/webhooks/infinitepay"&&req.method==="POST"){
    const body=await req.clone().json().catch(()=>({}));
    const orderNsu=typeof body.order_nsu==="string"?body.order_nsu:"";
    if(orderNsu){
      const result=await directoryPool.query("SELECT shard_id FROM public.payment_directory WHERE provider='infinitepay' AND provider_order_id=$1 LIMIT 1",[orderNsu]);
      if(result.rowCount)return {shardId:result.rows[0].shard_id,reservationId:null};
    }
    return {shardId:"A",reservationId:null};
  }
  if(path==="/auth/login"&&req.method==="POST"){
    const body=await req.clone().json().catch(()=>({}));
    const normalized=usernameOf(body.username).toLowerCase();
    const result=await directoryPool.query("SELECT shard_id FROM public.account_directory WHERE username_normalized=$1 AND account_status<>'deleted' LIMIT 1",[normalized]);
    return {shardId:result.rows[0]?.shard_id||"A",reservationId:null};
  }
  if(path==="/checkout/create"&&req.method==="POST"){
    const body=await req.clone().json().catch(()=>({}));
    const reservation=await reserveRegistrationShard(usernameOf(body.username));
    return reservation;
  }
  if((path==="/account/invitations/verify"&&req.method==="GET")||
     (path==="/account/invitations/register"&&req.method==="POST")){
    let code="";
    if(req.method==="GET")code=new URL(req.url).searchParams.get("code")||"";
    else {const body=await req.clone().json().catch(()=>({}));code=typeof body.code==="string"?body.code:"";}
    if(code){
      const result=await directoryPool.query(
        "SELECT shard_id FROM public.invitation_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
        [digest(code)]
      );
      if(result.rowCount)return {shardId:result.rows[0].shard_id,reservationId:null};
    }
    return {shardId:"A",reservationId:null};
  }
  const token=sessionToken(req);
  if(token){
    const result=await directoryPool.query(
      "SELECT shard_id FROM public.session_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
      [digest(token)]
    );
    if(result.rowCount)return {shardId:result.rows[0].shard_id,reservationId:null};
    // Recover an older session from ACCOUNTS A before requiring a fresh login.
    const legacy=await accountPools.A.query(
      "SELECT user_id,expires_at FROM public.sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
      [digest(token)]
    );
    if(legacy.rowCount){
      await directoryPool.query(
        "INSERT INTO public.session_directory(token_hash,user_id,shard_id,expires_at) VALUES($1,$2,'A',$3) ON CONFLICT(token_hash) DO NOTHING",
        [digest(token),legacy.rows[0].user_id,legacy.rows[0].expires_at]
      );
      return {shardId:"A",reservationId:null};
    }
  }
  return {shardId:"A",reservationId:null};
}
async function mapDirectorySession(token,userId,expiresAt,sessionId) {
  const shardId=currentShardId();
  await directoryPool.query(
    "INSERT INTO public.session_directory(token_hash,user_id,shard_id,expires_at,session_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT(token_hash) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,expires_at=EXCLUDED.expires_at,session_id=EXCLUDED.session_id,revoked_at=NULL",
    [digest(token),userId,shardId,expiresAt,sessionId]
  );
}
async function commitDirectoryRegistration(userId,username,payment,accountStatus='pending') {
  const shardId=currentShardId();
  const normalized=String(username||"").trim().toLowerCase();
  const client=await directoryPool.connect();
  try{
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO public.account_directory(user_id,username_normalized,shard_id,account_status) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET username_normalized=EXCLUDED.username_normalized,shard_id=EXCLUDED.shard_id,account_status=EXCLUDED.account_status,updated_at=NOW()",
      [userId,normalized,shardId,accountStatus]
    );
    const contextReservation=accountContext.getStore()?.reservationId;
    if(contextReservation){
      await client.query("UPDATE public.shard_reservations SET reservation_status='committed',committed_user_id=$2,committed_at=NOW() WHERE reservation_id=$1",[contextReservation,userId]);
    }else{
      await client.query("UPDATE public.shard_reservations SET reservation_status='committed',committed_user_id=$2,committed_at=NOW() WHERE username_normalized=$1 AND reservation_status='pending'",[normalized,userId]);
    }
    await client.query("UPDATE public.shard_registry SET account_count=(SELECT count(*) FROM public.account_directory a WHERE a.shard_id=$1 AND a.account_status<>'deleted'),reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=$1 AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW() WHERE shard_id=$1",[shardId]);
    if(payment?.subscription_id){
      await client.query(
        "INSERT INTO public.subscription_directory(subscription_id,user_id,shard_id) VALUES($1,$2,$3) ON CONFLICT(subscription_id) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id",
        [payment.subscription_id,userId,shardId]
      );
    }
    if(payment?.provider_order_id&&payment?.id){
      await client.query(
        "INSERT INTO public.payment_directory(provider,provider_order_id,payment_id,subscription_id,user_id,shard_id) VALUES('infinitepay',$1,$2,$3,$4,$5) ON CONFLICT(provider,provider_order_id) DO UPDATE SET payment_id=EXCLUDED.payment_id,subscription_id=EXCLUDED.subscription_id,user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,updated_at=NOW()",
        [payment.provider_order_id,payment.id,payment.subscription_id,userId,shardId]
      );
    }
    await client.query("COMMIT");
  }catch(error){await client.query("ROLLBACK").catch(()=>{});throw error;}
  finally{client.release();}
}
async function commitDirectoryPayment(userId,payment) {
  if(!payment?.id||!payment?.subscription_id||!payment?.provider_order_id)return;
  const shardId=currentShardId();
  await directoryPool.query(
    "INSERT INTO public.payment_directory(provider,provider_order_id,payment_id,subscription_id,user_id,shard_id) VALUES('infinitepay',$1,$2,$3,$4,$5) ON CONFLICT(provider,provider_order_id) DO UPDATE SET payment_id=EXCLUDED.payment_id,subscription_id=EXCLUDED.subscription_id,user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,updated_at=NOW()",
    [payment.provider_order_id,payment.id,payment.subscription_id,userId,shardId]
  );
  await directoryPool.query(
    "INSERT INTO public.subscription_directory(subscription_id,user_id,shard_id) VALUES($1,$2,$3) ON CONFLICT(subscription_id) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id",
    [payment.subscription_id,userId,shardId]
  );
}
async function markDirectoryAccountActive(userId) {
  await directoryPool.query("UPDATE public.account_directory SET account_status='active',updated_at=NOW() WHERE user_id=$1",[userId]);
}
async function commitDirectoryInvitation(tokenHash,ownerUserId,expiresAt) {
  await directoryPool.query(
    "INSERT INTO public.invitation_directory(token_hash,owner_user_id,shard_id,expires_at) VALUES($1,$2,$3,$4) ON CONFLICT(token_hash) DO UPDATE SET owner_user_id=EXCLUDED.owner_user_id,shard_id=EXCLUDED.shard_id,expires_at=EXCLUDED.expires_at,revoked_at=NULL",
    [tokenHash,ownerUserId,currentShardId(),expiresAt]
  );
}
async function revokeDirectoryInvitation(tokenHash) {
  if(tokenHash)await directoryPool.query("UPDATE public.invitation_directory SET revoked_at=NOW() WHERE token_hash=$1",[tokenHash]);
}

async function identity(req) {
  const token=sessionToken(req);
  if(!token)return null;
  const directory=await directoryPool.query(
    "SELECT user_id,shard_id FROM public.session_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
    [digest(token)]
  );
  if(!directory.rowCount||directory.rows[0].shard_id!==currentShardId())return null;
  const result=await pool.query(
    "SELECT u.id,u.username,u.role,u.last_login_at,u.preferred_language,u.preferred_language_updated_at,u.preferred_theme,u.preferred_theme_updated_at,s.id AS session_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.user_id=$2 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND s.created_at>NOW()-($3::int*INTERVAL '1 day') AND u.status='active' LIMIT 1",
    [digest(token),directory.rows[0].user_id,SESSION_ABSOLUTE_DAYS]
  );
  return result.rows[0]||null;
}

async function createPersistentSession(userId) {
  const token=randomBytes(32).toString("base64url");
  const saved=await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+($3::int*INTERVAL '1 day')) RETURNING id,expires_at",
    [userId,digest(token),SESSION_DAYS]
  );
  try{
    await mapDirectorySession(token,userId,saved.rows[0].expires_at,saved.rows[0].id);
  }catch(error){
    await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1",[saved.rows[0].id]).catch(()=>{});
    throw error;
  }
  return token;
}

async function createPendingRegistrationSession(userId) {
  const token=randomBytes(32).toString("base64url");
  await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",[userId]);
  await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",[userId]);
  const saved=await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '48 hours') RETURNING id,expires_at",
    [userId,digest(token)]
  );
  await mapDirectorySession(token,userId,saved.rows[0].expires_at,saved.rows[0].id);
  return token;
}

async function getSessionForRequest(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const result = await pool.query(
    "SELECT id,user_id FROM public.sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() AND created_at>NOW()-($2::int*INTERVAL '1 day') LIMIT 1",
    [digest(token),SESSION_ABSOLUTE_DAYS]
  );
  return result.rows[0] ? {...result.rows[0],token} : null;
}

async function extendSession(sessionId) {
  const saved=await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+($2::int*INTERVAL '1 day') WHERE id=$1 AND revoked_at IS NULL AND created_at>NOW()-($3::int*INTERVAL '1 day') RETURNING expires_at,token_hash",
    [sessionId,SESSION_DAYS,SESSION_ABSOLUTE_DAYS]
  );
  if(saved.rowCount)await directoryPool.query("UPDATE public.session_directory SET expires_at=$2 WHERE session_id=$1",[sessionId,saved.rows[0].expires_at]);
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
  const saved=await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+($2::int*INTERVAL '1 day') WHERE id=$1 AND revoked_at IS NULL AND created_at>NOW()-($3::int*INTERVAL '1 day') RETURNING expires_at",
    [user.session_id,SESSION_DAYS,SESSION_ABSOLUTE_DAYS]
  );
  if(saved.rowCount)await directoryPool.query("UPDATE public.session_directory SET expires_at=$2 WHERE session_id=$1",[user.session_id,saved.rows[0].expires_at]);
  const token=sessionToken(req);
  return token?{"Set-Cookie":buildSessionCookie(token,SESSION_MAX_AGE)}:{};
}

async function checkSystemAccess(req, origin) {
  const body = await bodyOf(req);
  const requestedSystemCode = typeof body.systemCode === "string" ? body.systemCode.trim().toUpperCase() : "";
  const systemCode = requestedSystemCode === "MONETA" ? "FINANCE" : requestedSystemCode;
  if (!/^[A-Z0-9_-]{2,30}$/.test(systemCode)) {
    return json({ authorized: false, reason: "invalid_system", message: "The requested SOUTHSTAR product is invalid." }, 400, origin);
  }
  const user = await identity(req);
  if (!user) {
    return json({ authorized: false, reason: "login_required", redirectUrl: HUB_LOGIN_URL, message: "Sign in to SOUTHSTAR HUB to continue." }, 401, origin);
  }
  const sessionHeaders = await refreshUserSession(req, user);
  const access = await pool.query(
    "SELECT s.code,s.name,sub.current_period_end,COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value) FROM public.plan_feature_values f WHERE f.plan_id=sub.plan_id AND f.product_code='HUB'),'{}'::jsonb) AS features FROM public.systems s JOIN public.plan_system_access psa ON psa.system_id=s.id JOIN public.subscriptions sub ON sub.plan_id=psa.plan_id WHERE s.code=$1 AND s.is_active=TRUE AND sub.user_id=COALESCE((SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$2 AND status='active' LIMIT 1),$2) AND sub.status='active' AND sub.current_period_end IS NOT NULL AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [systemCode, user.id]
  );
  if (!access.rowCount) {
    return json({ authorized: false, reason: "payment_required", redirectUrl: HUB_RENEWAL_URL, message: "Your SOUTHSTAR membership needs to be renewed." }, 403, origin, sessionHeaders);
  }
  return json({
    authorized: true,
    reason: "membership_active",
    system: { code: access.rows[0].code, name: access.rows[0].name },
    validUntil: access.rows[0].current_period_end,
    entitlements: access.rows[0].features || {}
  }, 200, origin, sessionHeaders);
}

function canonicalProductCode(value) {
  const code=String(value||"").trim().toUpperCase();
  return code==="MONETA"?"FINANCE":code;
}
async function userHasProductEntitlement(userId, productCode) {
  const result = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM public.systems s JOIN public.plan_system_access psa ON psa.system_id=s.id JOIN public.subscriptions sub ON sub.plan_id=psa.plan_id WHERE s.code=$2 AND s.is_active=TRUE AND sub.user_id=COALESCE((SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1),$1) AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id)) AS allowed",
    [userId, canonicalProductCode(productCode)]
  );
  return result.rows[0]?.allowed === true;
}

function encodeJwtPart(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
async function createFinanceToken(req,origin) {
  const user=await identity(req);
  if(!user)return json({error:"unauthorized",message:"Sign in to SOUTHSTAR HUB before opening Finance."},401,origin);
  const sessionHeaders=await refreshUserSession(req,user);
  if(!await userHasProductEntitlement(user.id,"FINANCE")) {
    return json({error:"product_access_required",message:"Your current membership does not include Finance."},403,origin,sessionHeaders);
  }
  if(!user.session_id)return json({error:"finance_auth_unavailable"},503,origin,sessionHeaders);
  const token=randomBytes(32).toString("base64url");
  const expiresAt=new Date(Date.now()+5*60*1000);
  await pool.query(
    "DELETE FROM public.finance_access_tokens WHERE expires_at<NOW()-INTERVAL '1 day'"
  );
  const tokenHash=digest(token);
  await pool.query(
    "INSERT INTO public.finance_access_tokens(token_hash,user_id,session_id,scope,expires_at) VALUES($1,$2,$3,'finance:readwrite',$4)",
    [tokenHash,user.id,user.session_id,expiresAt]
  );
  try{
    await directoryPool.query(
      "INSERT INTO public.finance_token_directory(token_hash,user_id,shard_id,expires_at) VALUES($1,$2,$3,$4) ON CONFLICT(token_hash) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,expires_at=EXCLUDED.expires_at,revoked_at=NULL",
      [tokenHash,user.id,currentShardId(),expiresAt]
    );
  }catch(error){
    await pool.query("DELETE FROM public.finance_access_tokens WHERE token_hash=$1",[tokenHash]).catch(()=>{});
    throw error;
  }
  return json({
    token,
    tokenType:"Bearer",
    expiresAt:expiresAt.toISOString(),
    userId:user.id,
    scope:"finance:readwrite"
  },200,origin,sessionHeaders);
}

async function verifyFinanceToken(req,origin) {
  const token=bearer(req);
  if(!token)return json({authenticated:false,error:"unauthorized"},401,origin);
  const result=await pool.query(
    "SELECT u.id AS user_id,f.id AS token_id,f.expires_at FROM public.finance_access_tokens f JOIN public.sessions s ON s.id=f.session_id AND s.user_id=f.user_id JOIN public.users u ON u.id=f.user_id WHERE f.token_hash=$1 AND f.scope='finance:readwrite' AND f.expires_at>NOW() AND s.revoked_at IS NULL AND s.expires_at>NOW() AND s.created_at>NOW()-($2::int*INTERVAL '1 day') AND u.status='active' LIMIT 1",
    [digest(token),SESSION_ABSOLUTE_DAYS]
  );
  const row=result.rows[0];
  if(!row)return json({authenticated:false,error:"unauthorized"},401,origin);
  if(!await userHasProductEntitlement(row.user_id,"FINANCE")) {
    await pool.query("DELETE FROM public.finance_access_tokens WHERE id=$1",[row.token_id]);
    await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1",[digest(token)]);
    return json({authenticated:false,error:"product_access_required"},403,origin);
  }
  await pool.query("UPDATE public.finance_access_tokens SET last_used_at=NOW() WHERE id=$1",[row.token_id]);
  return json({
    authenticated:true,
    userId:row.user_id,
    scope:"finance:readwrite",
    expiresAt:row.expires_at
  },200,origin);
}

async function readContentDocument(req, origin, productCode) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Your session is invalid or has expired." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  if (!await userHasProductEntitlement(user.id, productCode)) {
    return json({ error: "product_access_required", message: "Your current membership does not include this product." }, 403, origin, sessionHeaders);
  }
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
  if (!await userHasProductEntitlement(user.id, productCode)) {
    return json({ error: "product_access_required", message: "Your current membership does not include this product." }, 403, origin, sessionHeaders);
  }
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

async function deleteContentDocument(req,origin,productCode) {
  const user=await identity(req);
  if(!user)return json({error:"unauthorized"},401,origin);
  const sessionHeaders=await refreshUserSession(req,user);
  if(!await userHasProductEntitlement(user.id,productCode)) {
    return json({error:"product_access_required"},403,origin,sessionHeaders);
  }
  const requested=new URL(req.url).searchParams.get("expectedRevision");
  const expectedRevision=Number(requested);
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1) {
    return json({error:"expected_revision_required"},400,origin,sessionHeaders);
  }
  const client=await contentPool.connect();
  try {
    await client.query("BEGIN");
    const current=await client.query(
      "SELECT revision FROM public.content_documents WHERE user_id=$1 AND product_code=$2 AND document_key='workspace' FOR UPDATE",
      [user.id,productCode]
    );
    if(!current.rowCount) {
      await client.query("ROLLBACK");
      return json({ok:true,deleted:false},200,origin,sessionHeaders);
    }
    if(Number(current.rows[0].revision)!==expectedRevision) {
      await client.query("ROLLBACK");
      return json({error:"content_revision_conflict",currentRevision:Number(current.rows[0].revision)},409,origin,sessionHeaders);
    }
    await client.query(
      "DELETE FROM public.content_document_revisions WHERE user_id=$1 AND product_code=$2 AND document_key='workspace'",
      [user.id,productCode]
    );
    await client.query(
      "DELETE FROM public.content_documents WHERE user_id=$1 AND product_code=$2 AND document_key='workspace' AND revision=$3",
      [user.id,productCode,expectedRevision]
    );
    await client.query("COMMIT");
    return json({ok:true,deleted:true,verifiedRevision:expectedRevision},200,origin,sessionHeaders);
  } catch(error) {
    await client.query("ROLLBACK").catch(()=>{});
    throw error;
  } finally {
    client.release();
  }
}

async function activeFamilyPlan(db, ownerUserId) {
  const result = await db.query(
    "SELECT sub.id,sub.current_period_end,p.name AS plan_name,p.family_seats FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [ownerUserId]
  );
  return result.rows[0] || null;
}

async function getFamilyOverview(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const membership = await pool.query(
    "SELECT m.owner_user_id,owner.username AS owner_username FROM public.account_memberships m JOIN public.users owner ON owner.id=m.owner_user_id WHERE m.member_user_id=$1 AND m.status='active' LIMIT 1",
    [user.id]
  );
  if (membership.rowCount) {
    const ownerId = membership.rows[0].owner_user_id;
    const plan = await activeFamilyPlan(pool, ownerId);
    return json({
      role: "guest",
      owner: { username: membership.rows[0].owner_username },
      plan: plan ? { name: plan.plan_name, guestSeats: Number(plan.family_seats), validUntil: plan.current_period_end } : null,
      access: plan ? "active" : "suspended"
    }, 200, origin, sessionHeaders);
  }
  const plan = await activeFamilyPlan(pool, user.id);
  if (!plan) return json({ role: "owner", enabled: false, guestSeats: 0, guests: [], invitations: [] }, 200, origin, sessionHeaders);
  const [guests, invitations] = await Promise.all([
    pool.query(
      "SELECT m.id,m.status,m.joined_at,u.username FROM public.account_memberships m JOIN public.users u ON u.id=m.member_user_id WHERE m.owner_user_id=$1 AND m.status='active' ORDER BY m.joined_at DESC NULLS LAST",
      [user.id]
    ),
    pool.query(
      "SELECT id,status,created_at,expires_at FROM public.account_invitations WHERE owner_user_id=$1 AND status='pending' AND expires_at>NOW() ORDER BY created_at DESC",
      [user.id]
    )
  ]);
  return json({
    role: "owner",
    enabled: true,
    plan: { name: plan.plan_name, guestSeats: Number(plan.family_seats), validUntil: plan.current_period_end },
    guests: guests.rows,
    invitations: invitations.rows
  }, 200, origin, sessionHeaders);
}

async function createFamilyInvitation(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const existingMembership = await pool.query(
    "SELECT 1 FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",
    [user.id]
  );
  if (existingMembership.rowCount) {
    return json({ error: "family_guest_cannot_invite", message: "A guest account cannot create invitations for another Family membership." }, 403, origin, sessionHeaders);
  }
  const client = await pool.connect();
  const token = randomBytes(32).toString("base64url");
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('family-seats'))", [user.id]);
    const plan = await activeFamilyPlan(client, user.id);
    if (!plan) {
      await client.query("ROLLBACK");
      return json({ error: "family_plan_required", message: "An active Family membership is required to invite guests." }, 403, origin, sessionHeaders);
    }
    const counts = await client.query(
      "SELECT (SELECT count(*) FROM public.account_memberships WHERE owner_user_id=$1 AND status='active')::int AS active_guests,(SELECT count(*) FROM public.account_invitations WHERE owner_user_id=$1 AND status='pending' AND expires_at>NOW())::int AS pending_invitations",
      [user.id]
    );
    const occupied = Number(counts.rows[0].active_guests) + Number(counts.rows[0].pending_invitations);
    if (occupied >= Number(plan.family_seats)) {
      await client.query("ROLLBACK");
      return json({ error: "family_seats_full", message: "All guest places included in this membership are already in use." }, 409, origin, sessionHeaders);
    }
    const inserted = await client.query(
      "INSERT INTO public.account_invitations(owner_user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '7 days') RETURNING id,expires_at",
      [user.id, digest(token)]
    );
    await client.query("COMMIT");
    await commitDirectoryInvitation(digest(token),user.id,inserted.rows[0].expires_at);
    return json({
      ok: true,
      invitation: { id: inserted.rows[0].id, expiresAt: inserted.rows[0].expires_at },
      invitationUrl: "https://southstabr.github.io/invite/?code=" + encodeURIComponent(token)
    }, 201, origin, sessionHeaders);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function revokeFamilyGuest(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req);
  const membershipId = typeof body.membershipId === "string" ? body.membershipId : "";
  if (!membershipId) return json({ error: "invalid_membership" }, 400, origin, sessionHeaders);
  const result = await pool.query(
    "UPDATE public.account_memberships SET status='removed',removed_at=NOW() WHERE id=$1 AND owner_user_id=$2 AND status='active' RETURNING id",
    [membershipId, user.id]
  );
  if (!result.rowCount) return json({ error: "guest_not_found", message: "This guest is no longer linked to your account." }, 404, origin, sessionHeaders);
  return json({ ok: true }, 200, origin, sessionHeaders);
}

async function revokeFamilyInvitation(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req);
  const invitationId = typeof body.invitationId === "string" ? body.invitationId : "";
  if (!invitationId) return json({ error: "invalid_invitation" }, 400, origin, sessionHeaders);
  const result = await pool.query(
    "UPDATE public.account_invitations SET status='revoked',revoked_at=NOW() WHERE id=$1 AND owner_user_id=$2 AND status='pending' RETURNING id,token_hash",
    [invitationId, user.id]
  );
  if (!result.rowCount) return json({ error: "invitation_not_found", message: "This invitation is no longer available." }, 404, origin, sessionHeaders);
  await revokeDirectoryInvitation(result.rows[0].token_hash);
  return json({ ok: true }, 200, origin, sessionHeaders);
}

async function verifyFamilyInvitation(req, origin) {
  const code = new URL(req.url).searchParams.get("code") || "";
  if (code.length < 32 || code.length > 128) {
    return json({ valid: false, message: "This invitation link is invalid or incomplete." }, 400, origin);
  }
  const result = await pool.query(
    "SELECT i.id,i.expires_at,u.username AS owner_username,p.name AS plan_name,p.family_seats FROM public.account_invitations i JOIN public.users u ON u.id=i.owner_user_id JOIN public.subscriptions sub ON sub.user_id=i.owner_user_id JOIN public.plans p ON p.id=sub.plan_id WHERE i.token_hash=$1 AND i.status='pending' AND i.expires_at>NOW() AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [digest(code)]
  );
  if (!result.rowCount) {
    return json({ valid: false, message: "This invitation has expired, been revoked or is no longer eligible." }, 404, origin);
  }
  return json({
    valid: true,
    ownerUsername: result.rows[0].owner_username,
    planName: result.rows[0].plan_name,
    expiresAt: result.rows[0].expires_at,
    guestSeats: Number(result.rows[0].family_seats)
  }, 200, origin);
}

async function acceptFamilyInvitationForUser(client, userId, code) {
  const invitation = await client.query(
    "SELECT id,owner_user_id,expires_at,status FROM public.account_invitations WHERE token_hash=$1 FOR UPDATE",
    [digest(code)]
  );
  const invite = invitation.rows[0];
  if (!invite || invite.status !== "pending" || new Date(invite.expires_at) <= new Date()) {
    throw Object.assign(new Error("This invitation has expired or is no longer available."), { status: 410 });
  }
  if (invite.owner_user_id === userId) {
    throw Object.assign(new Error("You cannot accept your own invitation."), { status: 409 });
  }
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('family-seats'))", [invite.owner_user_id]);
  const plan = await activeFamilyPlan(client, invite.owner_user_id);
  if (!plan) throw Object.assign(new Error("The owner's Family membership is no longer active."), { status: 409 });
  const count = await client.query(
    "SELECT count(*)::int AS active_guests FROM public.account_memberships WHERE owner_user_id=$1 AND status='active'",
    [invite.owner_user_id]
  );
  if (Number(count.rows[0].active_guests) >= Number(plan.family_seats)) {
    throw Object.assign(new Error("This Family membership has no free guest places."), { status: 409 });
  }
  const existing = await client.query(
    "SELECT id,status FROM public.account_memberships WHERE member_user_id=$1 LIMIT 1",
    [userId]
  );
  if (existing.rows[0]?.status === "active") {
    throw Object.assign(new Error("This account is already linked to a Family membership."), { status: 409 });
  }
  const owned = await client.query(
    "SELECT 1 FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 LIMIT 1",
    [userId]
  );
  if (owned.rowCount) {
    throw Object.assign(new Error("An account that owns an active Family membership cannot join another Family membership as a guest."), { status: 409 });
  }
  if (existing.rowCount) {
    await client.query(
      "UPDATE public.account_memberships SET owner_user_id=$1,role='guest',status='active',invited_at=NOW(),joined_at=NOW(),removed_at=NULL WHERE id=$2",
      [invite.owner_user_id, existing.rows[0].id]
    );
  } else {
    await client.query(
      "INSERT INTO public.account_memberships(owner_user_id,member_user_id,role,status,joined_at) VALUES($1,$2,'guest','active',NOW())",
      [invite.owner_user_id,userId]
    );
  }
  await client.query(
    "UPDATE public.account_invitations SET status='accepted',accepted_by_user_id=$2,accepted_at=NOW() WHERE id=$1",
    [invite.id,userId]
  );
}

async function acceptFamilyInvitation(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Sign in before accepting a Family invitation." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (code.length < 32 || code.length > 128) {
    return json({ error: "invalid_invitation_code", message: "The invitation code is invalid." }, 400, origin, sessionHeaders);
  }
  const invitationRoute=await directoryPool.query(
    "SELECT shard_id FROM public.invitation_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
    [digest(code)]
  );
  if(!invitationRoute.rowCount)
    return json({error:"invitation_not_found",message:"This invitation is not registered in the central account directory."},404,origin,sessionHeaders);
  if(invitationRoute.rows[0].shard_id!==currentShardId())
    return json({error:"family_shard_mismatch",message:"This account and the Family owner are stored in different account shards. The invitation cannot be linked without a safe account migration."},409,origin,sessionHeaders);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await acceptFamilyInvitationForUser(client, user.id, code);
    await client.query("COMMIT");
    return json({ ok: true, message: "Your account has joined the Family membership." }, 200, origin, sessionHeaders);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    return json({ error: "invitation_not_accepted", message: error.message || "The invitation could not be accepted." }, error.status || 500, origin, sessionHeaders);
  } finally {
    client.release();
  }
}

async function registerFamilyInvitation(req, origin) {
  const body = await bodyOf(req);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const username = usernameOf(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  const confirmation = typeof body.passwordConfirmation === "string" ? body.passwordConfirmation : "";
  if (code.length < 32 || code.length > 128) return json({ error: "invalid_invitation_code" }, 400, origin);
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username)) return json({ error: "invalid_username" }, 400, origin);
  if (password.length < 10 || password.length > 128) return json({ error: "invalid_password" }, 400, origin);
  if (password !== confirmation) return json({ error: "password_confirmation_mismatch" }, 400, origin);
  if (body.termsAccepted !== true) return json({ error: "terms_acceptance_required" }, 400, origin);
  const passwordHashValue = await passwordHash(password);
  const client = await pool.connect();
  let createdUser;
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [username.toLowerCase()]);
    const existing = await client.query("SELECT id FROM public.users WHERE LOWER(username)=LOWER($1) FOR UPDATE", [username]);
    if (existing.rowCount) {
      await client.query("ROLLBACK");
      return json({ error: "username_unavailable", message: "That username is already registered. Sign in to the existing account, then reopen the invitation." }, 409, origin);
    }
    const created = await client.query(
      "INSERT INTO public.users(username,password_hash,status) VALUES($1,$2,'active') RETURNING id,username,role",
      [username,passwordHashValue]
    );
    createdUser = created.rows[0];
    await client.query(
      "INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,acceptance_source) VALUES($1,'2026-12-26','2026-12-26','family_invitation') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",
      [createdUser.id]
    );
    await acceptFamilyInvitationForUser(client, createdUser.id, code);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    return json({ error: "invitation_registration_failed", message: error.message || "The invited account could not be created." }, error.status || 500, origin);
  } finally {
    client.release();
  }
  try{
    await commitDirectoryRegistration(createdUser.id,createdUser.username,null,"active");
  }catch(error){
    console.error("[hub-api] Family invite account routing failed",error.message);
    return json({error:"account_routing_unavailable",message:"The invited account was created, but central account routing could not be completed. Retry the invitation link."},503,origin);
  }
  const token = await createPersistentSession(createdUser.id);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1", [createdUser.id]);
  return json({ ok: true, user: { id: createdUser.id, username: createdUser.username }, status: "active" }, 201, origin,
    { "Set-Cookie": buildSessionCookie(token, SESSION_MAX_AGE) });
}

async function plans(origin) {
  const result = await pool.query(
    "SELECT p.id,p.code,p.tier_code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,p.is_active,p.family_seats,COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value) FROM public.plan_feature_values f WHERE f.plan_id=p.id AND f.product_code='HUB'),'{}'::jsonb) AS features FROM public.plans p ORDER BY p.sort_order,p.billing_interval"
  );
  return json({ plans: result.rows }, 200, origin);
}
const createCheckout = createRegistrationHandler({
  pool,bodyOf,json,usernameOf,passwordHash,passwordMatches,randomUUID,
  buildInfinitePayCheckoutPayload,SITE_RETURN_URL,AUDIT_SQL,INFINITEPAY_API,
  createPendingRegistrationSession,buildSessionCookie,PENDING_SESSION_MAX_AGE,
  commitDirectoryRegistration
});

const createRenewalCheckout = createRenewalHandler({
  pool,bodyOf,json,identity,randomUUID,buildInfinitePayCheckoutPayload,
  RENEWAL_RETURN_URL,AUDIT_SQL,INFINITEPAY_API,
  commitDirectoryPayment
});

const {verifyPayment,infinitePayWebhook} = createPaymentHandlers({
  pool,bodyOf,json,INFINITEPAY_API,getSessionForRequest,extendSession,
  SESSION_MAX_AGE,buildSessionCookie,AUDIT_SQL,onPaymentConfirmed:markDirectoryAccountActive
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
  await pool.query("UPDATE public.sessions SET expires_at=NOW()+($2::int*INTERVAL '1 day') WHERE id=$1 AND revoked_at IS NULL AND created_at>NOW()-($3::int*INTERVAL '1 day')",[user.session_id,SESSION_DAYS,SESSION_ABSOLUTE_DAYS]);

  const access = await pool.query(
    "SELECT DISTINCT s.code,s.name FROM public.subscriptions sub JOIN public.plan_system_access psa ON psa.plan_id=sub.plan_id JOIN public.systems s ON s.id=psa.system_id WHERE sub.user_id=COALESCE((SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1),$1) AND sub.status='active' AND public.subscription_has_valid_entitlement(sub.id) AND sub.current_period_end>NOW() AND s.is_active=TRUE ORDER BY s.name",
    [user.id]
  );
  const subscription = await pool.query(
    "SELECT sub.id,sub.plan_id,sub.status,sub.price_cents,sub.currency,sub.current_period_start,sub.current_period_end,sub.cancel_at_period_end,p.code AS plan_code,p.tier_code,p.name AS plan_name,p.billing_interval,p.family_seats,p.price_cents AS current_plan_price_cents,COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value) FROM public.plan_feature_values f WHERE f.plan_id=p.id AND f.product_code='HUB'),'{}'::jsonb) AS features,grant_record.grant_type,grant_record.ends_at AS grant_ends_at FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id LEFT JOIN LATERAL (SELECT grant_type,ends_at FROM public.subscription_grants WHERE subscription_id=sub.id AND revoked_at IS NULL AND starts_at<=NOW() AND ends_at>NOW() ORDER BY created_at DESC LIMIT 1) grant_record ON TRUE WHERE sub.user_id=COALESCE((SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1),$1) AND sub.status IN ('active','expired','canceled') ORDER BY sub.created_at DESC LIMIT 1",
    [user.id]
  );
  const pending = await pool.query(
    "SELECT sub.id AS subscription_id,sub.plan_id,sub.price_cents,sub.currency,p.name AS plan_name,p.billing_interval,pay.checkout_url,pay.due_at,pay.created_at FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='infinitepay' AND pay.status IN ('pending_review','expired') AND pay.due_at>NOW() ORDER BY pay.created_at DESC LIMIT 1",
    [user.id]
  );
  const accessCheck = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM public.subscriptions sub WHERE sub.user_id=COALESCE((SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1),$1) AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id)) AS active",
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
    user:{id:user.id,username:user.username,role:user.role,lastLoginAt:user.last_login_at,preferredLanguage:user.preferred_language??null,preferredLanguageUpdatedAt:user.preferred_language_updated_at??null,preferredTheme:user.preferred_theme??"light",preferredThemeUpdatedAt:user.preferred_theme_updated_at??null},
    access:{status:accessStatus,validUntil:hasAccess?subscription.rows[0]?.current_period_end??null:null},
    subscription:subscription.rows[0] || null,
    pendingCheckout,
    systems:hasAccess?access.rows:[],
    recentActivity:activity.rows
  },200,origin,activeToken?{"Set-Cookie":buildSessionCookie(activeToken,SESSION_MAX_AGE)}:{});
}
const SUPPORTED_INTERFACE_LANGUAGES = new Set(["pt-BR", "es-AR", "en-CA"]);

async function readLanguagePreference(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Sign in to read your account language preference." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  return json({
    userId: user.id,
    language: user.preferred_language ?? null,
    updatedAt: user.preferred_language_updated_at ?? null,
    supportedLanguages: [...SUPPORTED_INTERFACE_LANGUAGES]
  }, 200, origin, sessionHeaders);
}

async function writeLanguagePreference(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Sign in to change your account language preference." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req, 2048);
  if (typeof body?.expectedUserId !== "string" || body.expectedUserId !== user.id) {
    return json({error:"account_context_changed",message:"The signed-in account changed. Reload before saving this preference."},409,origin,sessionHeaders);
  }
  const language = typeof body?.language === "string" ? body.language : "";
  if (!SUPPORTED_INTERFACE_LANGUAGES.has(language)) {
    return json({
      error: "unsupported_language",
      message: "Choose one of the supported interface languages.",
      supportedLanguages: [...SUPPORTED_INTERFACE_LANGUAGES]
    }, 400, origin, sessionHeaders);
  }
  const result = await pool.query(
    "UPDATE public.users SET preferred_language=$2,preferred_language_updated_at=NOW(),updated_at=NOW() WHERE id=$1 RETURNING preferred_language,preferred_language_updated_at",
    [user.id, language]
  );
  const saved = result.rows[0];
  if (!saved) return json({ error: "account_not_found" }, 404, origin, sessionHeaders);
  return json({
    ok: true,
    userId: user.id,
    language: saved.preferred_language,
    updatedAt: saved.preferred_language_updated_at
  }, 200, origin, sessionHeaders);
}

async function readThemePreference(req,origin){
  const user=await identity(req);if(!user)return json({error:"unauthorized"},401,origin);
  const headers=await refreshUserSession(req,user);
  return json({userId:user.id,theme:user.preferred_theme??"light",updatedAt:user.preferred_theme_updated_at??null},200,origin,headers);
}
async function writeThemePreference(req,origin){
  const user=await identity(req);if(!user)return json({error:"unauthorized"},401,origin);
  const headers=await refreshUserSession(req,user),body=await bodyOf(req,2048);
  if (typeof body?.expectedUserId !== "string" || body.expectedUserId !== user.id) {
    return json({error:"account_context_changed",message:"The signed-in account changed. Reload before saving this preference."},409,origin,headers);
  }
  const value=typeof body?.theme==="string"?body.theme:"";
  if(!["light","dark"].includes(value))return json({error:"unsupported_theme",message:"Choose either the light or dark theme."},400,origin,headers);
  const result=await pool.query("UPDATE public.users SET preferred_theme=$2,preferred_theme_updated_at=NOW(),updated_at=NOW() WHERE id=$1 RETURNING preferred_theme,preferred_theme_updated_at",[user.id,value]);
  const saved=result.rows[0];if(!saved)return json({error:"account_not_found"},404,origin,headers);
  return json({ok:true,userId:user.id,theme:saved.preferred_theme,updatedAt:saved.preferred_theme_updated_at},200,origin,headers);
}
async function trackAccess(req, origin) {
  const user = await identity(req);
  if (!user) return json({error:"unauthorized",message:"Your session is invalid or has expired."},401,origin);
  const body = await bodyOf(req);
  const systemCode = typeof body.systemCode==="string" ? body.systemCode.trim().toUpperCase() : "";
  if (!/^[A-Z0-9_-]{2,30}$/.test(systemCode))
    return json({error:"invalid_system",message:"Choose a valid SOUTHSTAR system."},400,origin);
  const allowed = await pool.query(
    "SELECT s.id,s.code,s.name FROM public.systems s JOIN public.plan_system_access psa ON psa.system_id=s.id JOIN public.subscriptions sub ON sub.plan_id=psa.plan_id WHERE s.code=$1 AND s.is_active=TRUE AND sub.user_id=COALESCE((SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$2 AND status='active' LIMIT 1),$2) AND sub.status='active' AND public.subscription_has_valid_entitlement(sub.id) AND (sub.current_period_end IS NULL OR sub.current_period_end>NOW()) LIMIT 1",
    [systemCode,user.id]
  );
  if (!allowed.rowCount)
    return json({error:"access_not_included",message:"This system is not currently included in your active subscription."},403,origin);
  await pool.query(AUDIT_SQL.systemOpened,[user.id,allowed.rows[0].id,allowed.rows[0].code]);
  return json({ok:true,system:{code:allowed.rows[0].code,name:allowed.rows[0].name}},201,origin);
}
async function logout(req, origin) {
  const token=sessionToken(req);
  if(token){
    const tokenHash=digest(token);
    const session=await pool.query("SELECT id FROM public.sessions WHERE token_hash=$1 AND revoked_at IS NULL",[tokenHash]);
    if(session.rowCount){
      const financeTokens=await pool.query("DELETE FROM public.finance_access_tokens WHERE session_id=$1 RETURNING token_hash",[session.rows[0].id]);
      for(const item of financeTokens.rows)await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1",[item.token_hash]);
      await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1 AND revoked_at IS NULL",[session.rows[0].id]);
    }
    await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE token_hash=$1",[tokenHash]);
  }
  return json({ok:true},200,origin,{"Set-Cookie":clearSessionCookie()});
}
export default {
  async fetch(req) {
    const origin = originOf(req);
    if (req.method==="OPTIONS") {
      if (!origin) return new Response(null,{status:403});
      return new Response(null,{status:204,headers:{
        "Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Credentials":"true","Access-Control-Max-Age":"600","Vary":"Origin"
      }});
    }
    if (req.headers.has("origin") && !origin) return json({error:"origin_not_allowed"},403);
    const path = new URL(req.url).pathname.replace(/\/+$/,"") || "/";
    try {
      const requestContext=await resolveRequestShard(req,path);
      return await accountContext.run(requestContext,async()=>{
      try {
      if (req.method==="GET" && path==="/health") {
        const [accountsA,accountsB,directory,content]=await Promise.all([
          accountPools.A.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists")
            .then(result=>({state:"connected",database:result.rows[0].database_name,accountTableExists:result.rows[0].account_table_exists}))
            .catch(()=>({state:"unavailable"})),
          accountPools.B.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists,to_regclass('public.plans') IS NOT NULL AS plans_table_exists")
            .then(result=>({state:"connected",database:result.rows[0].database_name,accountTableExists:result.rows[0].account_table_exists,plansTableExists:result.rows[0].plans_table_exists}))
            .catch(()=>({state:"unavailable"})),
          directoryPool.query("SELECT current_database() AS database_name,(SELECT count(*)::int FROM public.shard_registry WHERE enabled) AS active_shards,(SELECT count(*)::int FROM public.account_directory) AS mapped_accounts")
            .then(result=>({state:"connected",database:result.rows[0].database_name,activeShards:result.rows[0].active_shards,mappedAccounts:result.rows[0].mapped_accounts}))
            .catch(()=>({state:"unavailable"})),
          contentPool.query("SELECT current_database() AS database_name,to_regclass('public.content_documents') IS NOT NULL AS content_table_exists")
            .then(async result=>{
              const meta=result.rows[0];
              if(!meta.content_table_exists)return {state:"missing_table",database:meta.database_name,contentTableExists:false,documentCounts:[]};
              const counts=await contentPool.query("SELECT product_code,count(*)::int AS count FROM public.content_documents GROUP BY product_code ORDER BY product_code");
              return {state:"connected",database:meta.database_name,contentTableExists:true,documentCounts:counts.rows};
            })
            .catch(()=>({state:"unavailable"}))
        ]);
        const ok=accountsA.state==="connected"&&accountsB.state==="connected"&&accountsB.plansTableExists===true&&directory.state==="connected"&&directory.activeShards===2;
        const safeHost=value=>{try{return new URL(value).hostname;}catch{return null;}};
        return json({
          ok,
          service:"SOUTHSTAR HUB API",
          databases:{
            accountsA:{...accountsA,host:safeHost(process.env.ACCOUNTS_A_DATABASE_URL||process.env.DATABASE_URL)},
            accountsB:{...accountsB,host:safeHost(process.env.ACCOUNTS_B_DATABASE_URL)},
            directory:{...directory,host:safeHost(process.env.DIRECTORY_DATABASE_URL)},
            legacyContent:{...content,host:safeHost(process.env.CONTENT_DATABASE_URL)}
          },
          routing:{strategy:"least-loaded-shard",defaultShard:"A",activeShards:directory.activeShards},
          payments:"infinitepay"
        },ok?200:503,origin);
      }
      if (req.method==="POST" && path==="/finance/token") return await createFinanceToken(req,origin);
      if (req.method==="POST" && path==="/finance/token/verify") return await verifyFinanceToken(req,origin);
      if (req.method==="DELETE" && path==="/content/moneta") return await deleteContentDocument(req,origin,"MONETA");
      if (req.method==="GET" && path==="/content/moneta") return await readContentDocument(req,origin,"MONETA");
      if (req.method==="PUT" && path==="/content/moneta") return await writeContentDocument(req,origin,"MONETA");
      if (req.method==="GET" && path==="/content/dictionary") return await readContentDocument(req,origin,"DICTIONARY");
      if (req.method==="PUT" && path==="/content/dictionary") return await writeContentDocument(req,origin,"DICTIONARY");
      if (req.method==="GET" && path==="/account/family") return await getFamilyOverview(req,origin);
      if (req.method==="POST" && path==="/account/family/invitations") return await createFamilyInvitation(req,origin);
      if (req.method==="POST" && path==="/account/family/remove") return await revokeFamilyGuest(req,origin);
      if (req.method==="POST" && path==="/account/family/invitations/revoke") return await revokeFamilyInvitation(req,origin);
      if (req.method==="GET" && path==="/account/invitations/verify") return await verifyFamilyInvitation(req,origin);
      if (req.method==="POST" && path==="/account/invitations/accept") return await acceptFamilyInvitation(req,origin);
      if (req.method==="POST" && path==="/account/invitations/register") return await registerFamilyInvitation(req,origin);
      if (req.method==="POST" && path==="/access/check") return await checkSystemAccess(req,origin);
      if (req.method==="GET" && path==="/plans") return await plans(origin);
      if (req.method==="POST" && path==="/checkout/create") return await createCheckout(req,origin);
      if (req.method==="POST" && path==="/subscriptions/renew") return await createRenewalCheckout(req,origin);
      // The account payment screen reads only the authenticated user’s latest InfinitePay order.
      if (req.method==="GET" && path==="/payments/current") return await currentPayment(req,origin);
      if (req.method==="POST" && path==="/payments/verify") return await verifyPayment(req,origin);
      if (req.method==="POST" && path==="/webhooks/infinitepay") return await infinitePayWebhook(req);
      if (req.method==="POST" && path==="/auth/login") return await login(req,origin);
      if (req.method==="GET" && path==="/preferences/language") return await readLanguagePreference(req,origin);
      if (req.method==="PUT" && path==="/preferences/language") return await writeLanguagePreference(req,origin);
      if (req.method==="GET" && path==="/preferences/theme") return await readThemePreference(req,origin);
      if (req.method==="PUT" && path==="/preferences/theme") return await writeThemePreference(req,origin);
      if (req.method==="GET" && path==="/auth/me") return await me(req,origin);
      if (req.method==="POST" && path==="/activity/access") return await trackAccess(req,origin);
      if (req.method==="POST" && path==="/auth/logout") return await logout(req,origin);
      return json({error:"not_found"},404,origin);
      } catch (error) {
        const status=Number.isInteger(error.status)?error.status:500;
        if(status>=500)console.error("[hub-api] request failed",error.message);
        return json({error:status>=500?"internal_error":"invalid_request",
          message:status>=500?"The service could not complete this request.":error.message},status,origin);
      }
      });
    } catch(error) {
      const status=Number.isInteger(error.status)?error.status:503;
      if(status>=500)console.error("[hub-api] shard resolution failed",error.message);
      return json({error:"routing_unavailable",message:"The account routing service is temporarily unavailable."},status>=500?503:status,origin);
    }
  }
};

// Rebuild trigger: Neon Functions deployments use the generated, self-contained dist/index.mjs bundle.
