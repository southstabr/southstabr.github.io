import { createHash, createHmac, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { promisify } from "node:util";
import { Pool } from "@neondatabase/serverless";
import { AUDIT_SQL } from "./modules/audit-sql.mjs";
import { readSessionCookie, buildSessionCookie, clearSessionCookie } from "./modules/session-cookie.mjs";
import { loginAttemptKey, deviceIdentityKey } from "./modules/security-identifiers.mjs";
import { pooledNeonConnectionString } from "./modules/neon-pooler.mjs";
import { createRegistrationHandler } from "./modules/registration-flow.mjs";
import { createPaymentHandlers } from "./modules/payment-flow.mjs";
import { createPaymentStatusHandler } from "./modules/payment-status.mjs";
import { createRenewalHandler } from "./modules/renewal-flow.mjs";
import { createCommercialHandlers } from "./modules/commercial-operations.mjs";
import { createFamilyManagementHandlers } from "./modules/family-management.mjs";
import { createFriendManagementHandlers } from "./modules/friend-management.mjs";
import { createAreaOperationsHandlers } from "./modules/area-operations.mjs";
import { createAdminControlHandlers } from "./modules/admin-control.mjs";
import { createAccountDirectorySynchronizer } from "./modules/account-directory-sync.mjs";
import { parseStripePaymentLinks, hasCompleteStripePaymentLinks } from "./modules/stripe-payment-links.mjs";

const scrypt = promisify(scryptCallback);
const accountContext = new AsyncLocalStorage();
function createDatabasePool(connectionString,label) {
  if(!connectionString)throw new Error(label+" database connection is not configured.");
  const database=new Pool({connectionString:pooledNeonConnectionString(connectionString,label),max:5,idleTimeoutMillis:10000,connectionTimeoutMillis:8000});
  database.on("error",error=>console.error("[southstabr-core-api] "+label+" database client error",error.message));
  return database;
}
const accountPools=Object.freeze({
  A:createDatabasePool(process.env.ACCOUNTS_A_DATABASE_URL||process.env.DATABASE_URL,"ACCOUNTS A"),
  B:createDatabasePool(process.env.ACCOUNTS_B_DATABASE_URL,"ACCOUNTS B"),
  C:createDatabasePool(process.env.ACCOUNTS_C_DATABASE_URL,"ACCOUNTS C")
});
const directoryPool=createDatabasePool(process.env.DIRECTORY_DATABASE_URL,"DIRECTORY");
const { ensureAccountDirectoryMapping } = createAccountDirectorySynchronizer({ directoryPool, accountPools });
const pool=new Proxy(Object.create(null),{
  get(_target,property) {
    const shardId=accountContext.getStore()?.shardId||"A";
    const database=accountPools[shardId]||accountPools.A;
    const value=Reflect.get(database,property,database);
    return typeof value==="function"?value.bind(database):value;
  }
});

const ALLOWED_ORIGIN = "https://southstabr.github.io";
const ALLOWED_ORIGINS = new Set([ALLOWED_ORIGIN]);
const OWNER_ONLY_COMMERCIAL_PATHS = new Set([
  "/commercial/occurrences/review",
  "/commercial/occurrences/void",
  "/commercial/contests/review",
  "/commercial/enforcement/config/publish",
  "/commercial/penalties/create",
  "/commercial/penalties/retry",
  "/commercial/policies/publish",
  "/commercial/plans/availability",
  "/commercial/plans/save",
  "/commercial/areas/save",
  "/commercial/areas/operations",
  "/commercial/areas/capacity",
  "/commercial/areas/capacity/save"
]);
// Customer sessions use a persistent, rolling 400-day idle window. There is no
// customer absolute-age cutoff; explicit logout, account deletion/status changes,
// password recovery and targeted security revocation remain authoritative.
// The administrator uses a separate 30-minute idle / 12-hour absolute policy.
const SESSION_DAYS = 400;
const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;
const PENDING_SESSION_MAX_AGE = 48 * 60 * 60;
const STRIPE_PAYMENT_LINK = process.env.STRIPE_PAYMENT_LINK || "";
const STRIPE_PAYMENT_LINK_ID = process.env.STRIPE_PAYMENT_LINK_ID || "";
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "";
const STRIPE_PAYMENT_LINKS = parseStripePaymentLinks(process.env.STRIPE_PAYMENT_LINKS || "");
const STRIPE_API_CONFIGURED = /^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(STRIPE_SECRET_KEY);
const STRIPE_PAYMENT_LINKS_CONFIGURED = hasCompleteStripePaymentLinks(
  STRIPE_PAYMENT_LINKS, STRIPE_PAYMENT_LINK, STRIPE_PAYMENT_LINK_ID
);
const STRIPE_LEGACY_LINK_VALID = typeof STRIPE_PAYMENT_LINK === "string" &&
  /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+(?:\?.*)?$/.test(STRIPE_PAYMENT_LINK) &&
  /^plink_[A-Za-z0-9]+$/.test(STRIPE_PAYMENT_LINK_ID || "");
// Existing Essential remains sellable through its verified legacy Payment Link even
// while the remaining plan-specific links are intentionally not configured.
const STRIPE_STATIC_CHECKOUT_READY = STRIPE_LEGACY_LINK_VALID || Object.keys(STRIPE_PAYMENT_LINKS).length > 0;
const AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "";
const OBSIDIAN_OWNER_SUBJECT_ID = process.env.OBSIDIAN_OWNER_SUBJECT_ID || "";
const FINANCE_TOKEN_LIFETIME_SECONDS = 120;

function json(body, status = 200, origin = null, extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin"
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Device-ID";
    headers["Access-Control-Max-Age"] = "600";
  }
  for (const [name, value] of Object.entries(extraHeaders)) {
    if (typeof value === "string") headers[name] = value;
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function originOf(req) {
  const origin = req.headers.get("origin");
  return origin && ALLOWED_ORIGINS.has(origin) ? origin : null;
}
function isDatabaseUnavailable(error) {
  const code = String(error?.code || "").toUpperCase();
  return code.startsWith("08") ||
    new Set(["ECONNREFUSED","ECONNRESET","ETIMEDOUT","EHOSTUNREACH","ENOTFOUND","EAI_AGAIN","57P01","57P02","57P03","53300","53400"]).has(code);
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
  const match = /^Bearer ([A-Za-z0-9_.-]{40,2048})$/.exec(req.headers.get("authorization") || "");
  return match ? match[1] : null;
}
function sessionToken(req) {
  return bearer(req) || readSessionCookie(req.headers.get("cookie") || "");
}
function currentShardId() {
  return accountContext.getStore()?.shardId||"A";
}
function sessionDeviceContext(req) {
  const userAgent=String(req?.headers?.get("user-agent")||"").slice(0,512);
  const address=clientAddress(req);
  return {
    deviceKeyHash:deviceIdentityKey(req?.headers?.get("x-device-id")),
    userAgentHash:digest(userAgent||"unknown"),
    clientIpHash:digest(address)
  };
}
async function reserveRegistrationShard(username) {
  const normalized=String(username||"").trim().toLowerCase();
  if(!/^[a-z0-9._-]{3,50}$/.test(normalized))return {shardId:"A",reservationId:null};
  const client=await directoryPool.connect();
  try {
    await client.query("BEGIN");
    // Serialize only competing reservations for the same username. Different
    // customers can allocate against different shard rows concurrently.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('account-reservation'))",[normalized]);
    const existingAccount=await client.query(
      "SELECT shard_id FROM public.account_directory WHERE username_normalized=$1 AND account_status<>'deleted' LIMIT 1",
      [normalized]
    );
    if(existingAccount.rowCount){
      await client.query("COMMIT");
      return {shardId:existingAccount.rows[0].shard_id,reservationId:null};
    }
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
      await client.query("UPDATE public.shard_reservations SET reservation_status='expired' WHERE reservation_id=$1",[row.reservation_id]);
    }
    // Estimate live load from authoritative, unexpired reservations. Do not
    // lock every shard or recount every account on the central DIRECTORY.
    const candidate=await client.query(
      "SELECT shard_id FROM (SELECT s.shard_id,s.account_count,s.weight,s.max_accounts,s.max_pending_reservations,(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=s.shard_id AND r.reservation_status='pending' AND r.expires_at>NOW()) AS live_reservations FROM public.shard_registry s WHERE s.enabled=TRUE) load WHERE (max_accounts IS NULL OR account_count+live_reservations<max_accounts) AND (max_pending_reservations IS NULL OR live_reservations<max_pending_reservations) ORDER BY (account_count+live_reservations)::numeric/weight ASC,shard_id ASC LIMIT 1"
    );
    if(!candidate.rowCount)throw new Error("No account shard is currently enabled.");
    const shardId=candidate.rows[0].shard_id;
    const lockedShard=await client.query("SELECT shard_id FROM public.shard_registry WHERE shard_id=$1 AND enabled=TRUE FOR UPDATE",[shardId]);
    if(!lockedShard.rowCount)throw new Error("The selected account shard was disabled during allocation.");
    await client.query("UPDATE public.shard_reservations SET reservation_status='expired' WHERE shard_id=$1 AND reservation_status='pending' AND expires_at<=NOW()",[shardId]);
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
    await client.query(
      "UPDATE public.shard_registry SET reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=$1 AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW() WHERE shard_id=$1",
      [shardId]
    );
    if(row&&row.shard_id!==shardId){
      await client.query(
        "UPDATE public.shard_registry SET reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=$1 AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW() WHERE shard_id=$1",
        [row.shard_id]
      );
    }
    await client.query("COMMIT");
    return {shardId,reservationId:reservation.rows[0].reservation_id};
  }catch(error){
    await client.query("ROLLBACK").catch(()=>{});
    throw error;
  }finally{client.release();}
}
const directorySessionCache = new Map();
const DIRECTORY_SESSION_CACHE_TTL_MS = 10_000;
const DIRECTORY_SESSION_CACHE_MAX = 5000;
function rememberDirectorySession(token,userId,shardId,expiresAt) {
  const absoluteExpiry=new Date(expiresAt).getTime();
  if(!Number.isFinite(absoluteExpiry)||absoluteExpiry<=Date.now())return;
  const key=digest(token);
  if(directorySessionCache.size>=DIRECTORY_SESSION_CACHE_MAX&&!directorySessionCache.has(key)){
    const oldest=directorySessionCache.keys().next().value;
    if(oldest)directorySessionCache.delete(oldest);
  }
  directorySessionCache.set(key,{userId,shardId,expiresAt:absoluteExpiry,cacheExpiresAt:Math.min(absoluteExpiry,Date.now()+DIRECTORY_SESSION_CACHE_TTL_MS)});
}
function forgetDirectorySession(token) {
  if(token)directorySessionCache.delete(digest(token));
}
async function resolveRequestShard(req,path) {
  if(path==="/commercial/write-conflict"&&req.method==="POST"){
    const payload=await req.clone().json().catch(()=>({}));
    const userId=typeof payload.userId==="string"?payload.userId:"";
    if(/^[0-9a-f-]{36}$/i.test(userId)){
      const mapped=await directoryPool.query("SELECT shard_id FROM public.account_directory WHERE user_id=$1 AND account_status='active' LIMIT 1",[userId]);
      return {shardId:mapped.rows[0]?.shard_id||"A",reservationId:null};
    }
    return {shardId:"A",reservationId:null};
  }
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
  if(path==="/webhooks/stripe"&&req.method==="POST"){
    const event=await req.clone().json().catch(()=>({}));
    const orderReference=typeof event?.data?.object?.client_reference_id==="string"?event.data.object.client_reference_id:"";
    if(orderReference){
      const result=await directoryPool.query(
        "SELECT shard_id FROM public.payment_directory WHERE provider='stripe' AND provider_order_id=$1 LIMIT 1",
        [orderReference]
      );
      if(result.rowCount)return {shardId:result.rows[0].shard_id,reservationId:null};
      const chargeResult=await directoryPool.query("SELECT shard_id FROM public.account_charge_directory WHERE provider='stripe' AND provider_order_id=$1 LIMIT 1",[orderReference]);
      if(chargeResult.rowCount)return {shardId:chargeResult.rows[0].shard_id,reservationId:null};
    }
    return {shardId:"A",reservationId:null};
  }
  if((path==="/auth/login"||path==="/auth/recovery/reset")&&req.method==="POST"){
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
        "SELECT shard_id FROM public.invitation_directory WHERE token_hash=$1 AND revoked_at IS NULL LIMIT 1",
        [digest(code)]
      );
      if(result.rowCount)return {shardId:result.rows[0].shard_id,reservationId:null};
    }
    return {shardId:"A",reservationId:null};
  }
  const token=sessionToken(req);
  if(token){
    const tokenHash=digest(token);
    const cached=directorySessionCache.get(tokenHash);
    if(cached&&cached.cacheExpiresAt>Date.now()&&cached.expiresAt>Date.now()){
      return {shardId:cached.shardId,userId:cached.userId,reservationId:null};
    }
    if(cached)directorySessionCache.delete(tokenHash);
    const result=await directoryPool.query(
      "SELECT sd.user_id,sd.shard_id,sd.expires_at FROM public.session_directory sd JOIN public.account_directory ad ON ad.user_id=sd.user_id AND ad.account_status='active' WHERE sd.token_hash=$1 AND sd.revoked_at IS NULL AND sd.expires_at>NOW() LIMIT 1",
      [tokenHash]
    );
    if(result.rowCount){
      rememberDirectorySession(token,result.rows[0].user_id,result.rows[0].shard_id,result.rows[0].expires_at);
      return {shardId:result.rows[0].shard_id,userId:result.rows[0].user_id,reservationId:null};
    }
    // Recover an older session from ACCOUNTS A before requiring a fresh login.
    const legacy=await accountPools.A.query(
      "SELECT user_id,expires_at FROM public.sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
      [digest(token)]
    );
    if(legacy.rowCount){
      const legacyAccount=await ensureAccountDirectoryMapping(legacy.rows[0].user_id,"A");
      if(legacyAccount.accountStatus!=="active")return {shardId:"A",reservationId:null};
      await directoryPool.query(
        "INSERT INTO public.session_directory(token_hash,user_id,shard_id,expires_at) VALUES($1,$2,'A',$3) ON CONFLICT(token_hash) DO NOTHING",
        [digest(token),legacy.rows[0].user_id,legacy.rows[0].expires_at]
      );
      rememberDirectorySession(token,legacy.rows[0].user_id,"A",legacy.rows[0].expires_at);
      return {shardId:"A",userId:legacy.rows[0].user_id,reservationId:null};
    }
  }
  return {shardId:"A",reservationId:null};
}
async function mapDirectorySession(token,userId,expiresAt,sessionId,allowPending=false) {
  const shardId=currentShardId();
  const mapping=await ensureAccountDirectoryMapping(userId,shardId);
  if(mapping.accountStatus!=="active"&&!(allowPending&&mapping.accountStatus==="pending")){
    throw new Error("This account is not active in the central DIRECTORY. Sign-in was stopped safely.");
  }
  await directoryPool.query(
    "INSERT INTO public.session_directory(token_hash,user_id,shard_id,expires_at,session_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT(token_hash) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,expires_at=EXCLUDED.expires_at,session_id=EXCLUDED.session_id,revoked_at=NULL",
    [digest(token),userId,shardId,expiresAt,sessionId]
  );
  rememberDirectorySession(token,userId,shardId,expiresAt);
}
async function commitDirectoryRegistration(userId,username,payment,accountStatus='pending') {
  const shardId=currentShardId();
  const normalized=String(username||"").trim().toLowerCase();
  const client=await directoryPool.connect();
  try{
    await client.query("BEGIN");
    const insertedMapping=await client.query(
      "INSERT INTO public.account_directory(user_id,username_normalized,shard_id,account_status) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO NOTHING RETURNING user_id",
      [userId,normalized,shardId,accountStatus]
    );
    if(insertedMapping.rowCount){
      await client.query("UPDATE public.shard_registry SET account_count=account_count+1,updated_at=NOW() WHERE shard_id=$1",[shardId]);
    }else{
      await client.query("UPDATE public.account_directory SET username_normalized=$2,shard_id=$3,account_status=$4,updated_at=NOW() WHERE user_id=$1",[userId,normalized,shardId,accountStatus]);
    }
    const contextReservation=accountContext.getStore()?.reservationId;
    if(contextReservation){
      await client.query("UPDATE public.shard_reservations SET reservation_status='committed',committed_user_id=$2,committed_at=NOW() WHERE reservation_id=$1",[contextReservation,userId]);
    }else{
      await client.query("UPDATE public.shard_reservations SET reservation_status='committed',committed_user_id=$2,committed_at=NOW() WHERE username_normalized=$1 AND reservation_status='pending'",[normalized,userId]);
    }
    await client.query("UPDATE public.shard_registry SET reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=$1 AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW() WHERE shard_id=$1",[shardId]);
    if(payment?.subscription_id){
      await client.query(
        "INSERT INTO public.subscription_directory(subscription_id,user_id,shard_id) VALUES($1,$2,$3) ON CONFLICT(subscription_id) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id",
        [payment.subscription_id,userId,shardId]
      );
    }
    if(payment?.provider_order_id&&payment?.id){
      await client.query(
        "INSERT INTO public.payment_directory(provider,provider_order_id,payment_id,subscription_id,user_id,shard_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(provider,provider_order_id) DO UPDATE SET payment_id=EXCLUDED.payment_id,subscription_id=EXCLUDED.subscription_id,user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,updated_at=NOW()",
        [payment.provider||"stripe",payment.provider_order_id,payment.id,payment.subscription_id,userId,shardId]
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
    "INSERT INTO public.payment_directory(provider,provider_order_id,payment_id,subscription_id,user_id,shard_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(provider,provider_order_id) DO UPDATE SET payment_id=EXCLUDED.payment_id,subscription_id=EXCLUDED.subscription_id,user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,updated_at=NOW()",
    [payment.provider||"stripe",payment.provider_order_id,payment.id,payment.subscription_id,userId,shardId]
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
  const tokenHash=digest(token);
  const context=accountContext.getStore();
  let userId=context?.userId||null;
  if(!userId){
    const directory=await directoryPool.query(
      "SELECT sd.user_id,sd.shard_id,sd.expires_at FROM public.session_directory sd JOIN public.account_directory ad ON ad.user_id=sd.user_id AND ad.account_status='active' WHERE sd.token_hash=$1 AND sd.revoked_at IS NULL AND sd.expires_at>NOW() LIMIT 1",
      [tokenHash]
    );
    if(!directory.rowCount||directory.rows[0].shard_id!==currentShardId())return null;
    userId=directory.rows[0].user_id;
    rememberDirectorySession(token,userId,directory.rows[0].shard_id,directory.rows[0].expires_at);
  }
  const result=await pool.query(
    "SELECT u.id,u.username,u.role,u.account_type,u.last_login_at,s.id AS session_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.user_id=$2 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active' LIMIT 1",
    [tokenHash,userId]
  );
  const authenticatedUser=result.rows[0]||null;
  // Owner identities belong exclusively to Southstabr Control and must never
  // inherit customer sessions, areas, payments or customer recovery flows.
  if(authenticatedUser?.role==="admin")return null;
  return authenticatedUser;
}

async function createPersistentSession(userId,req) {
  const token=randomBytes(32).toString("base64url");
  const device=sessionDeviceContext(req);
  const saved=await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at,device_key_hash,user_agent_hash,client_ip_hash,last_seen_at) VALUES($1,$2,NOW()+($3::int*INTERVAL '1 day'),$4,$5,$6,NOW()) RETURNING id,expires_at",
    [userId,digest(token),SESSION_DAYS,device.deviceKeyHash,device.userAgentHash,device.clientIpHash]
  );
  try{
    await mapDirectorySession(token,userId,saved.rows[0].expires_at,saved.rows[0].id);
  }catch(error){
    await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1",[saved.rows[0].id]).catch(()=>{});
    throw error;
  }
  return token;
}

async function createPendingRegistrationSession(userId,req) {
  const token=randomBytes(32).toString("base64url");
  const device=sessionDeviceContext(req);
  await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",[userId]);
  await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",[userId]);
  const saved=await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at,device_key_hash,user_agent_hash,client_ip_hash,last_seen_at) VALUES($1,$2,NOW()+INTERVAL '48 hours',$3,$4,$5,NOW()) RETURNING id,expires_at",
    [userId,digest(token),device.deviceKeyHash,device.userAgentHash,device.clientIpHash]
  );
  try {
    await mapDirectorySession(token,userId,saved.rows[0].expires_at,saved.rows[0].id,true);
  } catch(error) {
    await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1",[saved.rows[0].id]).catch(()=>{});
    throw error;
  }
  return token;
}

async function getSessionForRequest(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const result = await pool.query(
    "SELECT s.id,s.user_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active' AND u.role<>'admin' LIMIT 1",
    [digest(token)]
  );
  return result.rows[0] ? {...result.rows[0],token} : null;
}

async function extendSession(sessionId) {
  const saved=await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+($2::int*INTERVAL '1 day') WHERE id=$1 AND revoked_at IS NULL RETURNING expires_at,token_hash",
    [sessionId,SESSION_DAYS]
  );
  if(saved.rowCount)await directoryPool.query("UPDATE public.session_directory SET expires_at=$2 WHERE session_id=$1",[sessionId,saved.rows[0].expires_at]);
}

function clientAddress(req) {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  return (req.headers.get("cf-connecting-ip") || forwarded.split(",")[0] || "unknown").trim().slice(0,100) || "unknown";
}

async function loginRateLimitState(key) {
  const result=await pool.query(
    "INSERT INTO public.auth_login_attempts(attempt_key,failures,window_started_at,updated_at) VALUES($1,0,NOW(),NOW()) ON CONFLICT(attempt_key) DO UPDATE SET failures=CASE WHEN public.auth_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 0 ELSE public.auth_login_attempts.failures END,window_started_at=CASE WHEN public.auth_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN NOW() ELSE public.auth_login_attempts.window_started_at END,blocked_until=CASE WHEN public.auth_login_attempts.blocked_until<=NOW() THEN NULL ELSE public.auth_login_attempts.blocked_until END,updated_at=NOW() RETURNING failures,blocked_until",
    [key]
  );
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
function familyInvitationAttemptKey(req) {
  return loginAttemptKey("family-invitation",clientAddress(req));
}
async function familyInvitationRateLimit(req) {
  const key=familyInvitationAttemptKey(req);
  const state=await loginRateLimitState(key);
  const blockedUntil=state.blocked_until?new Date(state.blocked_until).getTime():0;
  return {key,blockedUntil:Number.isFinite(blockedUntil)?blockedUntil:0};
}
const CORE_LOGIN_URL = "https://southstabr.github.io/account/";
const CORE_RENEWAL_URL = "https://southstabr.github.io/renewal/";

async function refreshUserSession(req, user) {
  // Keep the browser cookie and server-side session rolling. Refresh the
  // database expiry before the 400-day idle window runs out, without imposing
  // an absolute age limit on customer sessions.
  await pool.query("UPDATE public.sessions SET last_seen_at=NOW() WHERE id=$1 AND revoked_at IS NULL AND last_seen_at<NOW()-INTERVAL '5 minutes'",[user.session_id]);
  const saved=await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+($2::int*INTERVAL '1 day'),last_seen_at=NOW() WHERE id=$1 AND revoked_at IS NULL AND expires_at<NOW()+INTERVAL '30 days' RETURNING expires_at",
    [user.session_id,SESSION_DAYS]
  );
  if(saved.rowCount){
    await directoryPool.query("UPDATE public.session_directory SET expires_at=$2 WHERE session_id=$1",[user.session_id,saved.rows[0].expires_at]);
    const token=sessionToken(req);
    if(token)rememberDirectorySession(token,user.id,currentShardId(),saved.rows[0].expires_at);
  }
  const token=sessionToken(req);
  return token?{"Set-Cookie":buildSessionCookie(token,SESSION_MAX_AGE)}:{};
}

async function effectiveEntitlementUserId(userId) {
  const result=await pool.query(
    "SELECT COALESCE((SELECT m.owner_user_id FROM public.account_memberships m WHERE m.member_user_id=$1 AND m.status='active' AND m.permissions @> '[\"product_access\"]'::jsonb AND EXISTS(SELECT 1 FROM public.subscriptions family_sub JOIN public.plans family_plan ON family_plan.id=family_sub.plan_id WHERE family_sub.user_id=m.owner_user_id AND family_sub.status='active' AND family_sub.current_period_end>NOW() AND family_plan.family_seats>0 AND public.subscription_has_valid_entitlement(family_sub.id)) LIMIT 1),$1::uuid) AS entitlement_user_id",
    [userId]
  );
  return result.rows[0]?.entitlement_user_id||userId;
}

async function getAreaAccessDecision(userId, areaIdentifier) {
  const activeRestriction=await getActiveAccountRestriction(userId);
  if(activeRestriction)return {allowed:false,reason:"account_restricted",restriction:activeRestriction,dashboardAvailable:true};
  const identifier=String(areaIdentifier||"").trim();
  const canonical=identifier.toUpperCase()==="MONETA"?"FINANCE":identifier.toUpperCase();
  const system=await pool.query(
    "SELECT code,name,access_key,is_active,entitlement_template FROM public.systems WHERE (code=$1 OR access_key=$2) LIMIT 1",
    [canonical,identifier]
  );
  const area=system.rows[0];
  if(!area||area.is_active!==true)return {allowed:false,reason:"area_not_registered"};
  const [operation,membership]=await Promise.all([
    directoryPool.query(
      "SELECT access_key,operational_state,status_message,reason_code,retry_after,access_policy,metadata FROM public.area_access_registry WHERE access_key=$1 LIMIT 1",
      [area.access_key]
    ),
    pool.query(
      "SELECT m.id,m.status,m.permissions,COALESCE(p.decision,'inherit') AS area_decision,p.settings AS area_settings FROM public.account_memberships m LEFT JOIN public.account_membership_area_permissions p ON p.membership_id=m.id AND p.access_key=$2 WHERE m.member_user_id=$1 ORDER BY m.created_at DESC,m.id DESC LIMIT 1",
      [userId,area.access_key]
    )
  ]);
  const registry=operation.rows[0];
  if(!registry)return {allowed:false,reason:"area_registry_unavailable",accessKey:area.access_key,system:area};
  const policy=registry.access_policy&&typeof registry.access_policy==="object"?registry.access_policy:{};
  if(!["available","degraded"].includes(registry.operational_state)||
    policy.allow_new_sessions!==true||policy.allow_reads!==true||policy.allow_writes!==true){
    return {allowed:false,reason:"area_temporarily_unavailable",accessKey:area.access_key,system:area,operations:registry};
  }
  const family=membership.rows[0]||null;
  if(family&&(
    family.status!=="active"||
    !Array.isArray(family.permissions)||
    !family.permissions.includes("product_access")||
    family.area_decision==="deny"
  )){
    return {allowed:false,reason:family.area_decision==="deny"?"family_area_disabled":"family_product_access_disabled",accessKey:area.access_key,system:area,operations:registry};
  }
  const entitlementUserId=await effectiveEntitlementUserId(userId);
  const entitlement=await pool.query(
    "SELECT s.code,s.name,s.access_key,sub.current_period_end,pae.entitlements,COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value) FROM public.plan_feature_values f WHERE f.plan_id=sub.plan_id AND f.product_code IN ('CORE','HUB')),'{}'::jsonb) AS features FROM public.systems s JOIN public.plan_area_entitlements pae ON pae.system_id=s.id AND pae.access_key=s.access_key AND pae.enabled=TRUE JOIN public.subscriptions sub ON sub.plan_id=pae.plan_id WHERE s.access_key=$1 AND s.is_active=TRUE AND sub.user_id=$2 AND sub.status='active' AND sub.current_period_end IS NOT NULL AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [area.access_key,entitlementUserId]
  );
  if(!entitlement.rowCount)return {allowed:false,reason:"payment_required",accessKey:area.access_key,system:area,operations:registry};
  let grants=entitlement.rows[0].entitlements||{};
  if(family?.area_decision==="custom"&&family.area_settings&&typeof family.area_settings==="object"){
    const custom=family.area_settings;
    const grantedCapabilities=Array.isArray(grants.capabilities)?grants.capabilities:[];
    if(Array.isArray(custom.capabilities))grants={...grants,capabilities:grantedCapabilities.filter(item=>custom.capabilities.includes(item))};
    if(custom.limits&&typeof custom.limits==="object"&&grants.limits&&typeof grants.limits==="object"){
      const limits={...grants.limits};
      for(const [key,value] of Object.entries(custom.limits)){
        if(Number.isFinite(Number(value))&&Number.isFinite(Number(limits[key])))limits[key]=Math.min(Number(value),Number(limits[key]));
      }
      grants={...grants,limits};
    }
    if(custom.features&&typeof custom.features==="object"&&!Array.isArray(custom.features)&&
      grants.features&&typeof grants.features==="object"&&!Array.isArray(grants.features)){
      const features={...grants.features};
      for(const [key,value] of Object.entries(custom.features)){
        if(typeof features[key]==="boolean"&&typeof value==="boolean")features[key]=features[key]&&value;
        else if(Number.isFinite(Number(features[key]))&&Number.isFinite(Number(value)))features[key]=Math.min(Number(features[key]),Number(value));
      }
      grants={...grants,features};
    }
  }
  return {
    allowed:true,
    accessKey:area.access_key,
    system:{code:entitlement.rows[0].code,name:entitlement.rows[0].name},
    validUntil:entitlement.rows[0].current_period_end,
    entitlements:grants,
    features:entitlement.rows[0].features||{},
    operations:{
      state:registry.operational_state,
      message:registry.status_message,
      reasonCode:registry.reason_code,
      retryAfter:registry.retry_after,
      policy
    }
  };
}

async function checkSystemAccess(req, origin) {
  const body=await bodyOf(req);
  const requestedKey=typeof body.accessKey==="string"?body.accessKey.trim():"";
  const requestedCode=typeof body.systemCode==="string"?body.systemCode.trim().toUpperCase():"";
  const identifier=requestedKey||requestedCode;
  if(!identifier||(!requestedKey&&!/^[A-Z0-9_-]{2,30}$/.test(requestedCode))||
    (requestedKey&&!/^southstabr\.area\.[a-z0-9_]+\.access$/.test(requestedKey))){
    return json({authorized:false,reason:"invalid_system",message:"The requested Southstabr area key is invalid."},400,origin);
  }
  const user=await identity(req);
  if(!user)return json({authorized:false,reason:"login_required",redirectUrl:CORE_LOGIN_URL,message:"Sign in to Southstabr Core to continue."},401,origin);
  const sessionHeaders=await refreshUserSession(req,user);
  const restriction=await getActiveAccountRestriction(user.id);
  if(restriction)return json({authorized:false,reason:"account_restricted",restriction,dashboardAvailable:true,message:"Your dashboard remains available while contracted modules are restricted."},423,origin,sessionHeaders);
  const decision=await getAreaAccessDecision(user.id,identifier);
  if(!decision.allowed){
    if(decision.reason==="area_temporarily_unavailable"||decision.reason==="area_registry_unavailable"){
      return json({
        authorized:false,reason:decision.reason,accessKey:decision.accessKey||requestedKey,
        area:decision.system||null,operations:decision.operations?{
          state:decision.operations.operational_state,
          message:decision.operations.status_message,
          reasonCode:decision.operations.reason_code,
          retryAfter:decision.operations.retry_after
        }:null,
        message:decision.operations?.status_message||"This area is temporarily unavailable while Southstabr protects service capacity."
      },503,origin,sessionHeaders);
    }
    const reason=decision.reason==="family_area_disabled"?"family_area_disabled":
      decision.reason==="family_product_access_disabled"?"family_product_access_disabled":
      decision.reason==="area_not_registered"?"area_not_registered":"payment_required";
    return json({authorized:false,reason,accessKey:decision.accessKey||requestedKey,message:reason==="family_area_disabled"?"The Family owner has disabled this area for your account.":reason==="payment_required"?"Your current membership does not include this area.":"This area is not enabled for this account."},403,origin,sessionHeaders);
  }
  return json({
    authorized:true,
    reason:"membership_active",
    accessKey:decision.accessKey,
    system:decision.system,
    validUntil:decision.validUntil,
    entitlements:decision.entitlements,
    features:decision.features,
    operations:decision.operations
  },200,origin,sessionHeaders);
}

function canonicalProductCode(value) {
  const code=String(value||"").trim().toUpperCase();
  return code==="MONETA"?"FINANCE":code;
}
async function userHasProductEntitlement(userId, productCode) {
  const decision=await getAreaAccessDecision(userId,canonicalProductCode(productCode));
  return decision.allowed===true;
}

function encodeJwtPart(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
async function createFinanceToken(req,origin) {
  const user=await identity(req);
  if(!user)return json({error:"unauthorized",message:"Sign in to Southstabr Core before opening Finance."},401,origin);
  const sessionHeaders=await refreshUserSession(req,user);
  const body=await bodyOf(req);
  const requestedKey=typeof body.accessKey==="string"?body.accessKey.trim():"southstabr.area.finance.access";
  if(requestedKey!=="southstabr.area.finance.access")
    return json({error:"invalid_area_key",reason:"area_not_registered",message:"The Finance token endpoint only issues access for the canonical Finance area key."},400,origin,sessionHeaders);
  const restriction=await getActiveAccountRestriction(user.id);
  if(restriction)return json({error:"account_restricted",restriction,dashboardAvailable:true},423,origin,sessionHeaders);
  const financeDecision=await getAreaAccessDecision(user.id,requestedKey);
  if(!financeDecision.allowed){
    const unavailable=financeDecision.reason==="area_temporarily_unavailable"||financeDecision.reason==="area_registry_unavailable";
    const familyDisabled=financeDecision.reason==="family_area_disabled"||financeDecision.reason==="family_product_access_disabled";
    return json({
      error:unavailable?"area_temporarily_unavailable":familyDisabled?financeDecision.reason:"product_access_required",
      reason:financeDecision.reason,
      message:financeDecision.operations?.status_message||"Your account does not currently have operational Finance access.",
      accessKey:financeDecision.accessKey||requestedKey,
      operations:financeDecision.operations?{state:financeDecision.operations.operational_state,retryAfter:financeDecision.operations.retry_after}:null
    },unavailable?503:403,origin,sessionHeaders);
  }
  if(financeDecision.operations?.policy?.allow_reads!==true||financeDecision.operations?.policy?.allow_writes!==true)
    return json({error:"finance_read_write_restricted",reason:"area_temporarily_unavailable",message:"Finance is temporarily running with restricted capabilities. New read-write sessions are paused.",accessKey:requestedKey},503,origin,sessionHeaders);
  if(!user.session_id||AUTH_TOKEN_SECRET.length<32)return json({error:"finance_auth_unavailable"},503,origin,sessionHeaders);
  const issuedAt=Math.floor(Date.now()/1000);
  const expiresAt=new Date((issuedAt+FINANCE_TOKEN_LIFETIME_SECONDS)*1000);
  const header=encodeJwtPart({alg:"HS256",typ:"JWT"});
  const payload=encodeJwtPart({
    iss:"southstabr-hub",aud:"southstabr-finance",sub:user.id,sid:user.session_id,
    scope:"finance:readwrite",area_access_key:requestedKey,
    iat:issuedAt,exp:issuedAt+FINANCE_TOKEN_LIFETIME_SECONDS,jti:randomUUID()
  });
  const signingInput=header+"."+payload;
  const signature=createHmac("sha256",AUTH_TOKEN_SECRET).update(signingInput).digest("base64url");
  const token=signingInput+"."+signature;
  return json({token,tokenType:"Bearer",expiresAt:expiresAt.toISOString(),userId:user.id,scope:"finance:readwrite",accessKey:requestedKey},200,origin,sessionHeaders);
}

async function getActiveAccountRestriction(userId) {
  const result=await pool.query(
    "SELECT r.id,r.owner_user_id,r.restriction_type,r.source_occurrence_id,r.applied_at,r.expires_at,"+
    "CASE WHEN r.restriction_type='penalty_pending' THEN 0 WHEN r.owner_user_id=$1 THEN 1 ELSE 2 END AS priority "+
    "FROM public.account_access_restrictions r "+
    "WHERE (r.owner_user_id=$1 OR r.owner_user_id=(SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1)) "+
    "AND r.state='active' AND r.applied_at<=NOW() AND (r.expires_at IS NULL OR r.expires_at>NOW()) "+
    "ORDER BY priority,r.applied_at DESC LIMIT 1",
    [userId]
  );
  const row=result.rows[0];
  return row?{id:row.id,ownerUserId:row.owner_user_id,type:row.restriction_type,
    sourceOccurrenceId:row.source_occurrence_id,appliedAt:row.applied_at,expiresAt:row.expires_at,
    dashboardAvailable:true,modulesRestricted:true}:null;
}

async function recordFinanceWriteConflict(req,origin) {
  const timestamp=req.headers.get("x-southstabr-timestamp")||"";
  const signature=req.headers.get("x-southstabr-signature")||"";
  if(!/^\d{13}$/.test(timestamp)||!/^[a-f0-9]{64}$/i.test(signature)||Math.abs(Date.now()-Number(timestamp))>5*60*1000)
    return json({error:"invalid_service_signature"},401,origin);
  const raw=await req.text();
  const expected=createHmac("sha256",AUTH_TOKEN_SECRET).update(timestamp+"."+raw).digest();
  const supplied=Buffer.from(signature,"hex");
  if(expected.length!==supplied.length||!timingSafeEqual(expected,supplied))
    return json({error:"invalid_service_signature"},401,origin);
  let body;
  try{body=JSON.parse(raw);}catch{return json({error:"invalid_service_payload"},400,origin);}
  const uuid=value=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  const operationId=value=>typeof value==="string"&&value.length>=16&&value.length<=160&&!/[\u0000-\u001f]/.test(value);
  if(!uuid(body.userId)||!uuid(body.activeSessionId)||!uuid(body.requestingSessionId)||
     body.activeSessionId===body.requestingSessionId||!operationId(body.activeOperationId)||
     !operationId(body.operationId)||body.activeOperationId===body.operationId||
     !["profile_save","manual_backup","import"].includes(body.operationType)||
     !["BRL","CAD","USD"].includes(body.currency))
    return json({error:"invalid_service_payload"},400,origin);
  const sessions=await pool.query(
    "SELECT id,device_key_hash,user_agent_hash,client_ip_hash FROM public.sessions "+
    "WHERE user_id=$1 AND id=ANY($2::uuid[]) AND revoked_at IS NULL AND expires_at>NOW() AND created_at>NOW()-INTERVAL '90 days'",
    [body.userId,[body.activeSessionId,body.requestingSessionId]]
  );
  if(sessions.rowCount!==2)return json({error:"sessions_not_active_or_not_same_account"},409,origin);
  const evidenceById=new Map(sessions.rows.map(row=>[row.id,row]));
  const active=evidenceById.get(body.activeSessionId),requesting=evidenceById.get(body.requestingSessionId);
  const distinctDevices=Boolean(active.device_key_hash&&requesting.device_key_hash&&active.device_key_hash!==requesting.device_key_hash);
  const distinctBrowsers=Boolean(active.user_agent_hash&&requesting.user_agent_hash&&active.user_agent_hash!==requesting.user_agent_hash);
  const fingerprint=digest([body.userId,...[body.activeSessionId,body.requestingSessionId].sort(),...[body.activeOperationId,body.operationId].sort()].join("|"));
  const context={
    confidence:"concurrent_server_write_conflict",
    operationType:body.operationType,currency:body.currency,
    activeSessionId:body.activeSessionId,requestingSessionId:body.requestingSessionId,
    sessionIds:[body.activeSessionId,body.requestingSessionId].sort(),
    activeOperationId:body.activeOperationId,operationId:body.operationId,
    deviceEvidence:{distinctDevices,distinctBrowsers,
      activeDeviceKeyHash:active.device_key_hash||null,requestingDeviceKeyHash:requesting.device_key_hash||null,
      activeBrowserHash:active.user_agent_hash||null,requestingBrowserHash:requesting.user_agent_hash||null},
    detectedAt:new Date(Number(timestamp)).toISOString(),
    explanation:"Two distinct active sessions attempted overlapping server-side writes. Device and browser fingerprints are corroborating signals only; they do not independently prove that different people were using the account."
  };
  const saved=await pool.query(
    "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,signal_fingerprint,last_seen_at,signal_count,review_status) "+
    "VALUES($1,$2,$3,'concurrent_write_detected',$4::jsonb,$5,NOW(),1,'pending') "+
    "ON CONFLICT(owner_user_id,signal_fingerprint) WHERE event_type='concurrent_write_detected' AND signal_fingerprint IS NOT NULL "+
    "DO UPDATE SET last_seen_at=NOW(),signal_count=public.account_session_events.signal_count+1,context=EXCLUDED.context "+
    "RETURNING id,review_status,signal_count",
    [body.userId,body.userId,body.requestingSessionId,JSON.stringify(context),fingerprint]
  );
  return json({ok:true,recorded:true,event:saved.rows[0],evidence:{distinctDevices,distinctBrowsers}},202,origin);
}
async function verifyFinanceToken(req,origin) {
  const token=bearer(req);
  if(!token)return json({authenticated:false,error:"unauthorized"},401,origin);
  if(token.includes(".")){
    const parts=token.split(".");
    if(parts.length!==3||AUTH_TOKEN_SECRET.length<32)return json({authenticated:false,error:"unauthorized"},401,origin);
    let header,claims;
    try{header=JSON.parse(Buffer.from(parts[0],"base64url").toString("utf8"));claims=JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8"));}
    catch{return json({authenticated:false,error:"unauthorized"},401,origin);}
    const expected=createHmac("sha256",AUTH_TOKEN_SECRET).update(parts[0]+"."+parts[1]).digest();
    let supplied;
    try{supplied=Buffer.from(parts[2],"base64url");}catch{return json({authenticated:false,error:"unauthorized"},401,origin);}
    const now=Math.floor(Date.now()/1000);
    const tokenAreaKey=claims.area_access_key||"southstabr.area.finance.access";
    if(header.alg!=="HS256"||header.typ!=="JWT"||expected.length!==supplied.length||!timingSafeEqual(expected,supplied)||
       claims.iss!=="southstabr-hub"||claims.aud!=="southstabr-finance"||claims.scope!=="finance:readwrite"||
       tokenAreaKey!=="southstabr.area.finance.access"||
       !/^[0-9a-f-]{36}$/i.test(claims.sub||"")||!/^[0-9a-f-]{36}$/i.test(claims.sid||"")||
       !Number.isInteger(claims.exp)||claims.exp<=now||claims.exp-now>120)
      return json({authenticated:false,error:"unauthorized"},401,origin);
    const session=await pool.query("SELECT u.id AS user_id,s.id AS session_id,s.expires_at FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.id=$1 AND s.user_id=$2 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active' LIMIT 1",[claims.sid,claims.sub]);
    if(!session.rowCount)return json({authenticated:false,error:"unauthorized"},401,origin);
    const restriction=await getActiveAccountRestriction(session.rows[0].user_id);
    if(restriction)return json({authenticated:false,error:"account_restricted",restriction},403,origin);
    const financeDecision=await getAreaAccessDecision(session.rows[0].user_id,tokenAreaKey);
    if(!financeDecision.allowed){
      const unavailable=financeDecision.reason==="area_temporarily_unavailable"||financeDecision.reason==="area_registry_unavailable";
      const familyDisabled=financeDecision.reason==="family_area_disabled"||financeDecision.reason==="family_product_access_disabled";
      return json({authenticated:false,error:unavailable?"area_temporarily_unavailable":familyDisabled?financeDecision.reason:"product_access_required",
        reason:financeDecision.reason,accessKey:financeDecision.accessKey||tokenAreaKey,
        message:financeDecision.operations?.status_message||null,
        operations:financeDecision.operations?{state:financeDecision.operations.operational_state,retryAfter:financeDecision.operations.retry_after}:null
      },unavailable?503:403,origin);
    }
    if(financeDecision.operations?.policy?.allow_reads!==true||financeDecision.operations?.policy?.allow_writes!==true)
      return json({authenticated:false,error:"finance_read_write_restricted",reason:"area_temporarily_unavailable",accessKey:financeDecision.accessKey},503,origin);
    return json({authenticated:true,userId:session.rows[0].user_id,sessionId:session.rows[0].session_id,scope:"finance:readwrite",accessKey:financeDecision.accessKey,expiresAt:new Date(claims.exp*1000).toISOString()},200,origin);
  }
  const result=await pool.query("SELECT u.id AS user_id,f.id AS token_id,s.id AS session_id,f.expires_at FROM public.finance_access_tokens f JOIN public.sessions s ON s.id=f.session_id AND s.user_id=f.user_id JOIN public.users u ON u.id=f.user_id WHERE f.token_hash=$1 AND f.scope='finance:readwrite' AND f.expires_at>NOW() AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active' LIMIT 1",[digest(token)]);
  const row=result.rows[0];
  if(!row)return json({authenticated:false,error:"unauthorized"},401,origin);
  const restriction=await getActiveAccountRestriction(row.user_id);
  if(restriction)return json({authenticated:false,error:"account_restricted",restriction},403,origin);
  const financeDecision=await getAreaAccessDecision(row.user_id,"southstabr.area.finance.access");
  if(!financeDecision.allowed){
    const unavailable=financeDecision.reason==="area_temporarily_unavailable"||financeDecision.reason==="area_registry_unavailable";
    const familyDisabled=financeDecision.reason==="family_area_disabled"||financeDecision.reason==="family_product_access_disabled";
    if(!unavailable){
      await pool.query("DELETE FROM public.finance_access_tokens WHERE id=$1",[row.token_id]);
      await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1",[digest(token)]);
    }
    return json({authenticated:false,error:unavailable?"area_temporarily_unavailable":familyDisabled?financeDecision.reason:"product_access_required",
      reason:financeDecision.reason,accessKey:financeDecision.accessKey||"southstabr.area.finance.access",
      message:financeDecision.operations?.status_message||null
    },unavailable?503:403,origin);
  }
  if(financeDecision.operations?.policy?.allow_reads!==true||financeDecision.operations?.policy?.allow_writes!==true)
    return json({authenticated:false,error:"finance_read_write_restricted",reason:"area_temporarily_unavailable",accessKey:financeDecision.accessKey},503,origin);
  await pool.query("UPDATE public.finance_access_tokens SET last_used_at=NOW() WHERE id=$1",[row.token_id]);
  return json({authenticated:true,userId:row.user_id,sessionId:row.session_id,scope:"finance:readwrite",expiresAt:row.expires_at},200,origin);
}

async function activeFamilyPlan(db, ownerUserId) {
  const result = await db.query(
    "SELECT sub.id,sub.current_period_end,p.name AS plan_name,p.family_seats FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [ownerUserId]
  );
  return result.rows[0] || null;
}

const familyManagement=createFamilyManagementHandlers({pool,directoryPool,identity,refreshUserSession,bodyOf,json});
const friendManagement=createFriendManagementHandlers({directoryPool,accountPools,identity,refreshUserSession,effectiveEntitlementUserId,bodyOf,json});

async function getFamilyOverview(req,origin) {
  const user=await identity(req);
  if(!user)return json({error:"unauthorized"},401,origin);
  const headers=await refreshUserSession(req,user);
  const member=await pool.query("SELECT m.id AS membership_id,m.family_id,m.owner_user_id,m.joined_at,m.status,m.permissions,owner.username AS owner_username FROM public.account_memberships m JOIN public.users owner ON owner.id=m.owner_user_id WHERE m.member_user_id=$1 AND m.status IN ('active','suspended') ORDER BY m.joined_at DESC NULLS LAST,m.id DESC LIMIT 1",[user.id]);
  if(member.rowCount) {
    const row=member.rows[0],plan=await activeFamilyPlan(pool,row.owner_user_id);
    const [history,areaRows]=await Promise.all([
      pool.query("SELECT action,details,created_at FROM public.account_relationship_history WHERE family_id=$1 AND member_user_id=$2 ORDER BY created_at DESC LIMIT 20",[row.family_id,user.id]),
      plan?pool.query(
        "SELECT s.code,s.name,s.access_key,pae.entitlements,COALESCE(mape.decision,'inherit') AS decision,mape.settings FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key LEFT JOIN public.account_membership_area_permissions mape ON mape.membership_id=$2 AND mape.access_key=pae.access_key WHERE pae.plan_id=(SELECT plan_id FROM public.subscriptions WHERE id=$1) AND pae.enabled=TRUE AND s.is_active=TRUE ORDER BY s.name",
        [plan.id,row.membership_id]
      ):Promise.resolve({rows:[]})
    ]);
    const permissions=Array.isArray(row.permissions)?row.permissions:[];
    const areas=areaRows.rows.map(area=>({...area,enabled:area.decision!=="deny"&&row.status==="active"&&permissions.includes("product_access")}));
    return json({
      role:"guest",accountType:user.account_type,familyId:row.family_id,membershipId:row.membership_id,
      relationshipStatus:row.status,joinedAt:row.joined_at,permissions,areaPermissions:areas,
      owner:{username:row.owner_username},
      plan:plan?{name:plan.plan_name,guestSeats:Number(plan.family_seats),validUntil:plan.current_period_end}:null,
      access:plan&&row.status==="active"&&permissions.includes("product_access")?"active":"suspended",
      history:history.rows
    },200,origin,headers);
  }
  const plan=await activeFamilyPlan(pool,user.id);
  const family=await pool.query("SELECT id,status,created_at FROM public.account_families WHERE owner_user_id=$1 LIMIT 1",[user.id]);
  const [guests,invitations,history,availableAreas]=await Promise.all([
    pool.query(
      "SELECT m.id,m.status,m.joined_at,m.permissions,u.username,COALESCE(profile.display_name,u.username) AS display_name,COALESCE((SELECT jsonb_object_agg(map.access_key,jsonb_build_object('decision',map.decision,'settings',map.settings)) FROM public.account_membership_area_permissions map WHERE map.membership_id=m.id),'{}'::jsonb) AS area_permissions FROM public.account_memberships m JOIN public.users u ON u.id=m.member_user_id LEFT JOIN public.account_profiles profile ON profile.user_id=u.id WHERE m.owner_user_id=$1 AND m.status='active' ORDER BY m.joined_at DESC NULLS LAST,m.id",
      [user.id]
    ),
    pool.query("SELECT id,status,created_at,expires_at FROM public.account_invitations WHERE owner_user_id=$1 AND status='pending' AND expires_at>NOW() ORDER BY created_at DESC",[user.id]),
    pool.query("SELECT action,details,created_at,member_user_id FROM public.account_relationship_history WHERE owner_user_id=$1 ORDER BY created_at DESC LIMIT 30",[user.id]),
    plan?pool.query(
      "SELECT s.code,s.name,s.access_key,pae.entitlements FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=(SELECT plan_id FROM public.subscriptions WHERE id=$1) AND pae.enabled=TRUE AND s.is_active=TRUE ORDER BY s.name",
      [plan.id]
    ):Promise.resolve({rows:[]})
  ]);
  if(plan)await pool.query("UPDATE public.users SET account_type='family_owner',updated_at=NOW() WHERE id=$1 AND account_type='individual'",[user.id]);
  const seats=plan?Number(plan.family_seats):0;
  return json({
    role:"owner",accountType:plan?"family_owner":user.account_type,
    enabled:Boolean(plan),
    family:family.rows[0]?{id:family.rows[0].id,status:family.rows[0].status,createdAt:family.rows[0].created_at}:null,
    plan:plan?{name:plan.plan_name,guestSeats:seats,validUntil:plan.current_period_end}:null,
    guestSeats:seats,guestCount:guests.rowCount,pendingInvitationCount:invitations.rowCount,
    availableSeats:Math.max(0,seats-guests.rowCount-invitations.rowCount),
    availableAreas:availableAreas.rows,
    guests:guests.rows.map(row=>({...row,permissions:Array.isArray(row.permissions)?row.permissions:[],areaPermissions:row.area_permissions||{}})),
    invitations:invitations.rows,history:history.rows
  },200,origin,headers);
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
    const familyResult=await client.query("INSERT INTO public.account_families(owner_user_id) VALUES($1) ON CONFLICT(owner_user_id) DO UPDATE SET updated_at=NOW() RETURNING id",[user.id]);
    await client.query("UPDATE public.users SET account_type='family_owner',updated_at=NOW() WHERE id=$1",[user.id]);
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
    await client.query("INSERT INTO public.account_relationship_history(family_id,owner_user_id,actor_user_id,action,details) VALUES($1,$2,$2,'guest_invited',jsonb_build_object('invitationId',$3::text))",[familyResult.rows[0].id,user.id,inserted.rows[0].id]);
    await client.query("COMMIT");
    try { await commitDirectoryInvitation(digest(token),user.id,inserted.rows[0].expires_at); }
    catch(directoryError) {
      await pool.query("UPDATE public.account_invitations SET status='revoked',revoked_at=NOW() WHERE id=$1 AND status='pending'",[inserted.rows[0].id]).catch(()=>{});
      console.error("[southstabr-core-api] family invitation routing failed",directoryError.message);
      return json({error:"invitation_routing_unavailable",message:"The invitation could not be routed safely. No usable invitation was created; try again."},503,origin,sessionHeaders);
    }
    return json({ok:true,invitation:{id:inserted.rows[0].id,expiresAt:inserted.rows[0].expires_at,uses:1},invitationUrl:"https://southstabr.github.io/account/?mode=guest&code="+encodeURIComponent(token)},201,origin,sessionHeaders);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function revokeFamilyGuest(req,origin) {
  return familyManagement.removeGuest(req,origin);
}

async function revokeFamilyInvitation(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req);
  const invitationId = typeof body.invitationId === "string" ? body.invitationId.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(invitationId)) return json({ error: "invalid_invitation" }, 400, origin, sessionHeaders);

  const client = await pool.connect();
  let invitation;
  try {
    await client.query("BEGIN");
    const selected = await client.query(
      "SELECT id,owner_user_id,token_hash FROM public.account_invitations WHERE id=$1 AND owner_user_id=$2 AND status='pending' FOR UPDATE",
      [invitationId, user.id]
    );
    if (!selected.rowCount) {
      await client.query("ROLLBACK");
      return json({ error: "invitation_not_found", message: "This invitation is no longer available." }, 404, origin, sessionHeaders);
    }
    invitation = selected.rows[0];
    await client.query(
      "UPDATE public.account_invitations SET status='revoked',revoked_at=NOW() WHERE id=$1 AND owner_user_id=$2 AND status='pending'",
      [invitation.id, user.id]
    );
    const history = await client.query(
      "INSERT INTO public.account_relationship_history(family_id,owner_user_id,actor_user_id,action,details) SELECT id,owner_user_id,owner_user_id,'invitation_revoked',jsonb_build_object('invitationId',$2::text) FROM public.account_families WHERE owner_user_id=$1 RETURNING id",
      [user.id, invitation.id]
    );
    if (!history.rowCount) throw Object.assign(new Error("The Family record required for the invitation audit was not found."), { status: 409 });
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  let directoryCleanupPending=false;
  try { await revokeDirectoryInvitation(invitation.token_hash); }
  catch(error) { directoryCleanupPending=true; console.error("[southstabr-core-api] invitation directory cleanup pending",error.message); }
  return json({ ok: true, directoryCleanupPending }, 200, origin, sessionHeaders);
}

async function verifyFamilyInvitation(req, origin) {
  const attempt=await familyInvitationRateLimit(req);
  if(attempt.blockedUntil>Date.now())return json({valid:false,error:"invitation_rate_limited",message:"Too many invitation attempts. Try again later."},429,origin,{"Retry-After":String(Math.ceil((attempt.blockedUntil-Date.now())/1000))});
  const code = new URL(req.url).searchParams.get("code") || "";
  if (code.length < 32 || code.length > 128) {
    await recordLoginFailure(attempt.key);
    return json({ valid: false, message: "This invitation link is invalid or incomplete." }, 400, origin);
  }
  const result = await pool.query(
    "SELECT i.id,i.expires_at,u.username AS owner_username,p.name AS plan_name,p.family_seats,(SELECT count(*)::int FROM public.account_memberships m WHERE m.owner_user_id=i.owner_user_id AND m.status='active') AS active_guests FROM public.account_invitations i JOIN public.users u ON u.id=i.owner_user_id JOIN public.subscriptions sub ON sub.user_id=i.owner_user_id JOIN public.plans p ON p.id=sub.plan_id WHERE i.token_hash=$1 AND i.status='pending' AND i.expires_at>NOW() AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [digest(code)]
  );
  if (!result.rowCount) {
    await recordLoginFailure(attempt.key);
    return json({ valid: false, message: "This invitation has expired, been revoked or is no longer eligible." }, 404, origin);
  }
  await clearLoginFailures(attempt.key);
  if (Number(result.rows[0].active_guests) >= Number(result.rows[0].family_seats)) {
    return json({ valid: false, message: "This Family membership has no free guest places." }, 409, origin);
  }
  return json({
    valid: true,
    ownerUsername: result.rows[0].owner_username,
    planName: result.rows[0].plan_name,
    expiresAt: result.rows[0].expires_at,
    guestSeats: Number(result.rows[0].family_seats),
    availableSeats: Number(result.rows[0].family_seats) - Number(result.rows[0].active_guests)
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
  const familyResult=await client.query(
    "INSERT INTO public.account_families(owner_user_id) VALUES($1) ON CONFLICT(owner_user_id) DO UPDATE SET updated_at=NOW() RETURNING id",
    [invite.owner_user_id]
  );
  const familyId=familyResult.rows[0].id;
  await client.query("UPDATE public.users SET account_type='family_owner',updated_at=NOW() WHERE id=$1",[invite.owner_user_id]);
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
      "UPDATE public.account_memberships SET owner_user_id=$1,family_id=$2,role='guest',permissions='[\"product_access\"]'::jsonb,status='active',invited_at=NOW(),joined_at=NOW(),removed_at=NULL WHERE id=$3",
      [invite.owner_user_id,familyId,existing.rows[0].id]
    );
  } else {
    await client.query(
      "INSERT INTO public.account_memberships(owner_user_id,member_user_id,family_id,role,permissions,status,joined_at) VALUES($1,$2,$3,'guest','[\"product_access\"]'::jsonb,'active',NOW())",
      [invite.owner_user_id,userId,familyId]
    );
  }
  await client.query("UPDATE public.users SET account_type='family_guest',updated_at=NOW() WHERE id=$1",[userId]);
  await client.query(
    "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$2,'guest_joined','{}'::jsonb)",
    [familyId,invite.owner_user_id,userId]
  );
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
  const invitationAttempt=await familyInvitationRateLimit(req);
  if(invitationAttempt.blockedUntil>Date.now())return json({error:"invitation_rate_limited",message:"Too many invitation attempts. Try again later."},429,origin,sessionHeaders);
  if (code.length < 32 || code.length > 128) {
    await recordLoginFailure(invitationAttempt.key);
    return json({ error: "invalid_invitation_code", message: "The invitation code is invalid." }, 400, origin, sessionHeaders);
  }
  if(body.termsAccepted!==true||body.privacyAccepted!==true){
    return json({error:"legal_acceptance_required",message:"Accept the current Terms of Service and Privacy Notice before joining a Family account."},400,origin,sessionHeaders);
  }
  const invitationRoute=await directoryPool.query(
    "SELECT shard_id FROM public.invitation_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
    [digest(code)]
  );
  if(!invitationRoute.rowCount){
    await recordLoginFailure(invitationAttempt.key);
    return json({error:"invitation_not_found",message:"This invitation is not registered in the central account directory."},404,origin,sessionHeaders);
  }
  if(invitationRoute.rows[0].shard_id!==currentShardId())
    return json({error:"family_shard_mismatch",message:"This account and the Family owner are stored in different account shards. The invitation cannot be linked without a safe account migration."},409,origin,sessionHeaders);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await acceptFamilyInvitationForUser(client, user.id, code);
    await client.query("INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,acceptance_source) VALUES($1,'legal-20270101-r3','legal-20270101-r4','family_invitation_acceptance') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",[user.id]);
    await client.query("COMMIT");
    await clearLoginFailures(invitationAttempt.key);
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
  const invitationAttempt=await familyInvitationRateLimit(req);
  if(invitationAttempt.blockedUntil>Date.now())return json({error:"invitation_rate_limited",message:"Too many invitation attempts. Try again later."},429,origin,{"Retry-After":String(Math.ceil((invitationAttempt.blockedUntil-Date.now())/1000))});
  if (code.length < 32 || code.length > 128) { await recordLoginFailure(invitationAttempt.key); return json({ error: "invalid_invitation_code" }, 400, origin); }
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username)) return json({ error: "invalid_username" }, 400, origin);
  if (password.length < 10 || password.length > 128) return json({ error: "invalid_password" }, 400, origin);
  if (password !== confirmation) return json({ error: "password_confirmation_mismatch" }, 400, origin);
  if (body.termsAccepted !== true || body.privacyAccepted !== true) return json({ error: "terms_acceptance_required", message:"Accept the current Terms of Service and Privacy Notice before creating a guest account." }, 400, origin);

  const client = await pool.connect();
  let createdUser;
  let alreadyAccepted = false;
  try {
    await client.query("BEGIN");
    const invitationResult = await client.query(
      "SELECT id,owner_user_id,expires_at,status,accepted_by_user_id FROM public.account_invitations WHERE token_hash=$1 FOR UPDATE",
      [digest(code)]
    );
    const invite = invitationResult.rows[0];
    if (!invite || invite.status === "revoked" || invite.status !== "pending" && invite.status !== "accepted" ||
        invite.status === "pending" && new Date(invite.expires_at) <= new Date()) {
      await client.query("ROLLBACK");
      await recordLoginFailure(invitationAttempt.key);
      return json({ error:"invitation_unavailable", message:"This Family invitation is invalid, expired or no longer available." }, 410, origin);
    }

    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [username.toLowerCase()]);
    const existing = await client.query(
      "SELECT id,username,password_hash,status,account_type,role FROM public.users WHERE LOWER(username)=LOWER($1) FOR UPDATE",
      [username]
    );

    if (existing.rowCount) {
      const row = existing.rows[0];
      if (invite.status !== "accepted" || invite.accepted_by_user_id !== row.id ||
          row.status !== "active" || row.account_type !== "family_guest") {
        await client.query("ROLLBACK");
        return json({ error: "username_unavailable", message: "That username is already registered. Sign in to the existing account, then reopen the invitation." }, 409, origin);
      }
      const acceptedMembership = await client.query(
        "SELECT id FROM public.account_memberships WHERE owner_user_id=$1 AND member_user_id=$2 AND role='guest' AND status='active' LIMIT 1",
        [invite.owner_user_id,row.id]
      );
      if (!acceptedMembership.rowCount) {
        await client.query("ROLLBACK");
        return json({error:"invitation_account_mismatch",message:"This account is not an active guest under the Family invitation."},409,origin);
      }
      const passwordValid = await passwordMatches(password,row.password_hash);
      if (!passwordValid) {
        await client.query("ROLLBACK");
        return json({error:"invalid_credentials",message:"The username or password could not be verified for this completed Family registration."},401,origin);
      }
      createdUser = {id:row.id,username:row.username,role:row.role};
      alreadyAccepted = true;
      await client.query("ROLLBACK");
    } else {
      if (invite.status !== "pending") {
        await client.query("ROLLBACK");
        return json({error:"invitation_already_used",message:"This invitation has already been accepted by another account."},409,origin);
      }
      const passwordHashValue = await passwordHash(password);
      const created = await client.query(
        "INSERT INTO public.users(username,username_normalized,password_hash,status,account_type) VALUES($1,$2,$3,'active','family_guest') RETURNING id,username,role",
        [username,username.toLowerCase(),passwordHashValue]
      );
      createdUser = created.rows[0];
      await client.query(
        "INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,acceptance_source) VALUES($1,'legal-20270101-r3','legal-20270101-r4','family_invitation') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",
        [createdUser.id]
      );
      await acceptFamilyInvitationForUser(client, createdUser.id, code);
      await client.query("COMMIT");
    }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    return json({ error: "invitation_registration_failed", message: error.message || "The invited account could not be created." }, error.status || 500, origin);
  } finally {
    client.release();
  }

  try{
    await commitDirectoryRegistration(createdUser.id,createdUser.username,null,"active");
  }catch(error){
    console.error("[southstabr-core-api] Family invite account routing failed",error.message);
    return json({error:"account_routing_unavailable",message:"The guest account is safely stored, but account routing could not be completed yet. Submit the same invitation, username and password again to resume the registration."},503,origin);
  }

  await clearLoginFailures(invitationAttempt.key);
  const token = await createPersistentSession(createdUser.id,req);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1", [createdUser.id]);
  return json({
    ok:true,
    user:{id:createdUser.id,username:createdUser.username},
    status:"active",
    resumed:alreadyAccepted
  },alreadyAccepted?200:201,origin,{"Set-Cookie":buildSessionCookie(token,SESSION_MAX_AGE)});
}

let publicPlansCache = null;
let publicPlansCacheAt = 0;
let publicPlansPromise = null;
const PUBLIC_PLANS_CACHE_TTL_MS = 60_000;
async function plans(origin) {
  const now=Date.now();
  if(publicPlansCache&&now-publicPlansCacheAt<PUBLIC_PLANS_CACHE_TTL_MS){
    return json({plans:publicPlansCache},200,origin);
  }
  if(!publicPlansPromise){
    publicPlansPromise=pool.query(
      "SELECT p.id,p.code,p.tier_code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,p.is_active,p.is_purchasable,p.family_seats,p.sort_order,ARRAY(SELECT s.code FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE AND s.is_active=TRUE ORDER BY s.code) AS system_codes,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',s.code,'name',s.name,'access_key',pae.access_key,'entitlements',pae.entitlements) ORDER BY s.code) FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE AND s.is_active=TRUE),'[]'::jsonb) AS systems,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',s.code,'accessKey',pae.access_key,'entitlements',pae.entitlements) ORDER BY s.code) FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE AND s.is_active=TRUE),'[]'::jsonb) AS area_entitlements,30 AS access_days,'one_time' AS payment_mode,COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value) FROM public.plan_feature_values f WHERE f.plan_id=p.id AND f.product_code IN ('CORE','HUB')),'{}'::jsonb) AS features FROM public.plans p WHERE p.is_active=TRUE ORDER BY p.sort_order,p.billing_interval"
    ).then(result=>result.rows);
  }
  try{
    const rows=await publicPlansPromise;
    publicPlansCache=rows;
    publicPlansCacheAt=Date.now();
    return json({plans:rows},200,origin);
  }finally{
    publicPlansPromise=null;
  }
}
const createCheckout = createRegistrationHandler({
  pool,bodyOf,json,usernameOf,passwordHash,passwordMatches,randomUUID,
  STRIPE_PAYMENT_LINK,STRIPE_PAYMENT_LINK_ID,STRIPE_PAYMENT_LINKS,STRIPE_SECRET_KEY,AUDIT_SQL,
  createPendingRegistrationSession,buildSessionCookie,PENDING_SESSION_MAX_AGE,
  commitDirectoryRegistration
});

const createLegacyRenewalCheckout = createRenewalHandler({
  pool,bodyOf,json,identity,randomUUID,STRIPE_PAYMENT_LINK,
  STRIPE_PAYMENT_LINK_ID,STRIPE_PAYMENT_LINKS,AUDIT_SQL,commitDirectoryPayment
});
const adminControl = createAdminControlHandlers({
  directoryPool,accountPools,bodyOf,json,passwordMatches,passwordHash,clearSessionCookie,
  ownerSubjectId:OBSIDIAN_OWNER_SUBJECT_ID,clientAddress,
  stripeCheckoutAvailable:STRIPE_API_CONFIGURED
});
const commercialHandlers = createCommercialHandlers({
  pool,directoryPool,accountPools,identity,adminIdentity:adminControl.identity,bodyOf,json,randomUUID,currentShardId,
  STRIPE_SECRET_KEY,commitDirectoryPayment
});
const areaOperationsHandlers=createAreaOperationsHandlers({directoryPool,accountPools,identity,adminIdentity:adminControl.identity,bodyOf,json});
const createRenewalCheckout = STRIPE_SECRET_KEY
  ? commercialHandlers.createPlanCheckout
  : createLegacyRenewalCheckout;

const {stripeWebhook} = createPaymentHandlers({
  pool,json,STRIPE_WEBHOOK_SECRET,STRIPE_PAYMENT_LINK,STRIPE_PAYMENT_LINK_ID,STRIPE_PAYMENT_LINKS,STRIPE_SECRET_KEY,AUDIT_SQL,
  onPaymentConfirmed:markDirectoryAccountActive,
  onChargeWebhook:commercialHandlers.handleChargeWebhook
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
    "SELECT id,username,password_hash,role,status,account_type FROM public.users WHERE LOWER(username)=LOWER($1) LIMIT 1",
    [username]
  );
  const user = result.rows[0];
  const passwordValid = await passwordMatches(password,user?.password_hash || DUMMY_PASSWORD_HASH);
  if (!user || !passwordValid || user.status !== "active") {
    await recordLoginFailure(attemptKey);
    return json({error:"invalid_credentials",message:"Your username or password is incorrect."},401,origin);
  }
  if(user.role==="admin"){
    return json({error:"admin_auth_required",message:"This identity can sign in only through the dedicated Southstabr Control authentication."},403,origin);
  }

  await clearLoginFailures(attemptKey);
  const token = await createPersistentSession(user.id,req);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1",[user.id]);
  let recoveryCode=null;
  const recoveryClient=await pool.connect();
  try{
    await recoveryClient.query("BEGIN");
    await recoveryClient.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('account-recovery-code'))",[user.id]);
    const activeRecovery=await recoveryClient.query("SELECT id FROM public.account_recovery_codes WHERE user_id=$1 AND used_at IS NULL AND revoked_at IS NULL LIMIT 1",[user.id]);
    if(!activeRecovery.rowCount){
      recoveryCode=randomBytes(32).toString("base64url");
      await recoveryClient.query("INSERT INTO public.account_recovery_codes(user_id,code_hash) VALUES($1,$2)",[user.id,digest(recoveryCode)]);
      await recoveryClient.query("INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'account_recovery_code_created','user',$1,'{}'::jsonb)",[user.id]);
    }
    await recoveryClient.query("COMMIT");
  }catch(error){
    await recoveryClient.query("ROLLBACK").catch(()=>{});
    throw error;
  }finally{recoveryClient.release();}
  await pool.query(
    "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id) VALUES($1,'user_signed_in','user',$1)",
    [user.id]
  );
  return json({ok:true,user:{id:user.id,username:user.username,role:user.role,accountType:user.account_type},expiresIn:SESSION_MAX_AGE,recoveryCode},200,origin,
    {"Set-Cookie":buildSessionCookie(token,SESSION_MAX_AGE)});
}
async function createRecoveryCode(req,origin) {
  const user=await identity(req);
  if(!user||user.role==="admin")return json({error:"unauthorized"},401,origin);
  const sessionHeaders=await refreshUserSession(req,user);
  const code=randomBytes(32).toString("base64url");
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("UPDATE public.account_recovery_codes SET revoked_at=NOW() WHERE user_id=$1 AND used_at IS NULL AND revoked_at IS NULL",[user.id]);
    await client.query("INSERT INTO public.account_recovery_codes(user_id,code_hash) VALUES($1,$2)",[user.id,digest(code)]);
    await client.query("INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'account_recovery_code_created','user',$1,'{}'::jsonb)",[user.id]);
    await client.query("COMMIT");
  }catch(error){
    await client.query("ROLLBACK").catch(()=>{});
    throw error;
  }finally{client.release();}
  return json({ok:true,recoveryCode:code,message:"Save this code somewhere private. It is shown only once and replaces any previous recovery code."},201,origin,sessionHeaders);
}

async function resetPasswordWithRecoveryCode(req,origin) {
  const body=await bodyOf(req);
  const username=usernameOf(body.username);
  const code=typeof body.recoveryCode==="string"?body.recoveryCode.trim():"";
  const password=typeof body.password==="string"?body.password:"";
  const confirmation=typeof body.passwordConfirmation==="string"?body.passwordConfirmation:"";
  if(!/^[A-Za-z0-9._-]{3,50}$/.test(username)||!/^[A-Za-z0-9_-]{40,100}$/.test(code)||password.length<10||password.length>128||password!==confirmation){
    return json({error:"recovery_invalid",message:"The recovery details are invalid or the code has already been used."},400,origin);
  }
  const attemptKey=loginAttemptKey(username,clientAddress(req));
  const limitState=await loginRateLimitState(attemptKey);
  if(limitState.blocked_until&&new Date(limitState.blocked_until).getTime()>Date.now())
    return json({error:"too_many_attempts",message:"Too many recovery attempts. Please wait 15 minutes before trying again."},429,origin);
  const userResult=await pool.query("SELECT id,username,role FROM public.users WHERE username_normalized=$1 LIMIT 1",[username.toLowerCase()]);
  const target=userResult.rows[0];
  if(!target){await recordLoginFailure(attemptKey);return json({error:"recovery_invalid",message:"The recovery details are invalid or the code has already been used."},400,origin);}
  if(target.role==="admin")return await adminControl.recoverPrimaryPassword(req,origin,{username,recoveryCode:code,password,passwordConfirmation:confirmation});
  const client=await pool.connect();
  let sessionIds=[];
  const replacementRecoveryCode=randomBytes(32).toString("base64url");
  try{
    await client.query("BEGIN");
    const saved=await client.query("SELECT id FROM public.account_recovery_codes WHERE user_id=$1 AND code_hash=$2 AND used_at IS NULL AND revoked_at IS NULL FOR UPDATE",[target.id,digest(code)]);
    if(!saved.rowCount){
      await client.query("ROLLBACK");
      await recordLoginFailure(attemptKey);
      return json({error:"recovery_invalid",message:"The recovery details are invalid or the code has already been used."},400,origin);
    }
    const passwordDigest=await passwordHash(password);
    const sessions=await client.query("SELECT id FROM public.sessions WHERE user_id=$1 AND revoked_at IS NULL",[target.id]);
    sessionIds=sessions.rows.map(row=>row.id);
    await client.query("UPDATE public.sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",[target.id]);
    await client.query("UPDATE public.users SET password_hash=$2,password_changed_at=NOW(),updated_at=NOW() WHERE id=$1",[target.id,passwordDigest]);
    await client.query("UPDATE public.account_recovery_codes SET used_at=NOW() WHERE id=$1",[saved.rows[0].id]);
    await client.query("UPDATE public.account_recovery_codes SET revoked_at=NOW() WHERE user_id=$1 AND used_at IS NULL AND revoked_at IS NULL",[target.id]);
    await client.query("INSERT INTO public.account_recovery_codes(user_id,code_hash) VALUES($1,$2)",[target.id,digest(replacementRecoveryCode)]);
    await client.query("INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'password_recovered','user',$1,'{}'::jsonb)",[target.id]);
    await client.query("COMMIT");
  }catch(error){
    await client.query("ROLLBACK").catch(()=>{});
    throw error;
  }finally{client.release();}
  await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",[target.id]);
  for(const sessionId of sessionIds){
    const removed=await pool.query("DELETE FROM public.finance_access_tokens WHERE session_id=$1 RETURNING token_hash",[sessionId]);
    for(const item of removed.rows)await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1",[item.token_hash]);
  }
  await clearLoginFailures(attemptKey);
  return json({ok:true,recoveryCode:replacementRecoveryCode,message:"Your password has been reset. Save the replacement recovery code before signing in again."},200,origin,{"Set-Cookie":clearSessionCookie()});
}

async function me(req, origin) {
  const token = sessionToken(req);
  const user = await identity(req);
  if (!user) return token
    ? json({error:"session_expired",message:"Your session is invalid, revoked or has expired."},401,origin)
    : json({error:"unauthorized",message:"Sign in to Southstabr Core to continue."},401,origin);
  const sessionHeaders = await refreshUserSession(req,user);

  // Fetch the complete dashboard profile in one database round-trip. Identity
  // remains verified against the account shard before this aggregate executes.
  const profile = await pool.query(
    `WITH owner AS (
       SELECT COALESCE((
         SELECT m.owner_user_id FROM public.account_memberships m
          WHERE m.member_user_id=$1 AND m.status='active'
            AND m.permissions @> '["product_access"]'::jsonb
            AND EXISTS(SELECT 1 FROM public.subscriptions family_sub JOIN public.plans family_plan ON family_plan.id=family_sub.plan_id WHERE family_sub.user_id=m.owner_user_id AND family_sub.status='active' AND family_sub.current_period_end>NOW() AND family_plan.family_seats>0 AND public.subscription_has_valid_entitlement(family_sub.id))
          LIMIT 1
       ),$1) AS user_id
     ),
     subscription_row AS (
       SELECT sub.id,sub.plan_id,sub.status,sub.price_cents,sub.currency,
         sub.current_period_start,sub.current_period_end,sub.cancel_at_period_end,
         p.code AS plan_code,p.tier_code,p.name AS plan_name,p.billing_interval,
         30 AS access_days,CASE WHEN sub.billing_mode='stripe_subscription' THEN 'automatic' ELSE 'one_time' END AS payment_mode,sub.billing_mode,p.family_seats,
         p.price_cents AS current_plan_price_cents,
         COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value)
           FROM public.plan_feature_values f
           WHERE f.plan_id=p.id AND f.product_code IN ('CORE','HUB')),'{}'::jsonb) AS features,
         grant_record.grant_type,grant_record.ends_at AS grant_ends_at
       FROM public.subscriptions sub
       JOIN public.plans p ON p.id=sub.plan_id
       LEFT JOIN LATERAL (
         SELECT grant_type,ends_at
         FROM public.subscription_grants
         WHERE subscription_id=sub.id AND revoked_at IS NULL
           AND starts_at<=NOW() AND ends_at>NOW()
         ORDER BY created_at DESC LIMIT 1
       ) grant_record ON TRUE
       WHERE sub.user_id=(SELECT user_id FROM owner)
         AND sub.status IN ('active','past_due','expired','canceled')
       ORDER BY sub.created_at DESC LIMIT 1
     ),
     active_access AS (
       SELECT EXISTS(
         SELECT 1 FROM public.subscriptions sub
         WHERE sub.user_id=(SELECT user_id FROM owner)
           AND sub.status='active' AND sub.current_period_end>NOW()
           AND public.subscription_has_valid_entitlement(sub.id)
       ) AS active
     ),
     systems AS (
       SELECT s.code,s.name,s.access_key,pae.entitlements,
         (membership.id IS NULL OR (membership.status='active' AND membership.permissions @> '["product_access"]'::jsonb AND COALESCE(area_permission.decision,'inherit')<>'deny')) AS family_allowed
       FROM public.subscriptions sub
       JOIN public.plan_area_entitlements pae ON pae.plan_id=sub.plan_id AND pae.enabled=TRUE
       JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key
       LEFT JOIN public.account_memberships membership ON membership.member_user_id=$1
       LEFT JOIN public.account_membership_area_permissions area_permission ON area_permission.membership_id=membership.id AND area_permission.access_key=s.access_key
       WHERE sub.user_id=(SELECT user_id FROM owner)
         AND sub.status='active'
         AND public.subscription_has_valid_entitlement(sub.id)
         AND sub.current_period_end>NOW() AND s.is_active=TRUE
       GROUP BY s.code,s.name,s.access_key,pae.entitlements,family_allowed
     ),
     pending_row AS (
       SELECT sub.id AS subscription_id,sub.plan_id,sub.price_cents,sub.currency,
         p.name AS plan_name,p.billing_interval,COALESCE(pay.checkout_url,pay.provider_receipt_url) AS checkout_url,pay.provider_invoice_id,pay.due_at,pay.created_at
       FROM public.payments pay
       JOIN public.subscriptions sub ON sub.id=pay.subscription_id
       JOIN public.plans p ON p.id=sub.plan_id
       WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review'
       ORDER BY pay.created_at DESC LIMIT 1
     ),
     activity_rows AS (
       SELECT event_type,entity_type,details,created_at
       FROM public.audit_log WHERE actor_user_id=$1
       ORDER BY created_at DESC LIMIT 8
     ),
     profile_row AS (
       SELECT public_profile_id,display_name FROM public.account_profiles WHERE user_id=$1
     ),
     account_row AS (
       SELECT u.account_type,
         COALESCE(m.family_id,f.id) AS family_id,
         COALESCE(m.owner_user_id,u.id) AS owner_user_id,
         family_owner.username AS owner_username,
         m.role AS membership_role,m.status AS membership_status,
         COALESCE(m.permissions,'[]'::jsonb) AS permissions,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE (SELECT count(*)::int FROM public.account_memberships gm WHERE gm.owner_user_id=u.id AND gm.status='active') END AS guest_count,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE COALESCE((SELECT p.family_seats FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=u.id AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 ORDER BY sub.current_period_end DESC LIMIT 1),0) END AS guest_limit,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE (SELECT count(*)::int FROM public.account_warnings w WHERE w.owner_user_id=u.id AND w.state='issued') END AS warnings_count,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE (SELECT count(*)::int FROM public.account_charges ch WHERE ch.owner_user_id=u.id AND ch.status IN ('awaiting_payment','overdue','manual_review')) END AS pending_charge_count
       FROM public.users u
       LEFT JOIN LATERAL (SELECT family_id,owner_user_id,role,status,permissions FROM public.account_memberships WHERE member_user_id=u.id ORDER BY created_at DESC LIMIT 1) m ON TRUE
       LEFT JOIN public.account_families f ON f.owner_user_id=u.id
       LEFT JOIN public.users family_owner ON family_owner.id=m.owner_user_id
       WHERE u.id=$1
     )
     SELECT
       (SELECT active FROM active_access) AS has_access,
       (SELECT current_period_end FROM subscription_row) AS valid_until,
       (SELECT to_jsonb(s) FROM subscription_row s) AS subscription,
       (SELECT to_jsonb(p) FROM pending_row p) AS pending_checkout,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('code',code,'name',name) ORDER BY name) FROM systems),'[]'::jsonb) AS systems,
       COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at DESC) FROM activity_rows a),'[]'::jsonb) AS recent_activity,
       (SELECT to_jsonb(a) FROM account_row a) AS account,
       (SELECT to_jsonb(p) FROM profile_row p) AS profile`,
    [user.id]
  );
  const row=profile.rows[0]||{};
  const accountRow=row.account||{};
  const profileRow=row.profile||{};
  const hasAccess=row.has_access===true;
  const pendingCheckout=row.pending_checkout||null;
  const accessStatus=hasAccess?"active":pendingCheckout?"payment_pending":"renewal_due";
  let availableSystems=[];
  let areaStatuses=[];
  let areaAvailabilityVerified=false;
  const candidateSystems=hasAccess?(Array.isArray(row.systems)?row.systems:[]):[];
  try{
    const keys=candidateSystems.map(item=>item.access_key).filter(Boolean);
    const operational=keys.length?await directoryPool.query(
      "SELECT access_key,operational_state,status_message,reason_code,retry_after,access_policy FROM public.area_access_registry WHERE access_key=ANY($1::text[])",
      [keys]
    ):{rows:[]};
    const statusByKey=new Map(operational.rows.map(item=>[item.access_key,item]));
    areaStatuses=candidateSystems.map(item=>{
      const state=statusByKey.get(item.access_key);
      const policy=state?.access_policy||{};
      const familyAllowed=item.family_allowed!==false;
      const available=Boolean(familyAllowed&&state&&["available","degraded"].includes(state.operational_state)&&policy.allow_new_sessions===true&&policy.allow_reads===true&&policy.allow_writes===true);
      return {...item,familyAllowed,available,operationalState:state?.operational_state||"unknown",statusMessage:state?.status_message||null,reasonCode:!familyAllowed?"family_area_disabled":state?.reason_code||"area_registry_unavailable",retryAfter:state?.retry_after||null};
    });
    availableSystems=areaStatuses.filter(item=>item.available);
    areaAvailabilityVerified=true;
  }catch(error){
    areaStatuses=candidateSystems.map(item=>({...item,available:false,operationalState:"unknown",reasonCode:"area_registry_unavailable",statusMessage:"Area availability could not be verified."}));
    console.error("[southstabr-core-api] area availability could not be loaded",error.message);
  }
  return json({
    user:{id:user.id,username:user.username,role:user.role,accountType:accountRow.account_type||user.account_type,lastLoginAt:user.last_login_at},
    profile:{publicId:profileRow.public_profile_id||null,displayName:profileRow.display_name||user.username},
    account:{
      type:accountRow.account_type||user.account_type||"individual",
      familyId:accountRow.family_id||null,
      relationshipStatus:accountRow.membership_status||null,
      role:accountRow.membership_role||(accountRow.account_type==="family_owner"?"owner":"individual"),
      owner:accountRow.owner_user_id?{id:accountRow.owner_user_id,username:accountRow.owner_username||user.username}:null,
      permissions:Array.isArray(accountRow.permissions)?accountRow.permissions:[],
      guestCount:Number(accountRow.guest_count||0),
      guestLimit:accountRow.guest_limit===null||accountRow.guest_limit===undefined?0:Number(accountRow.guest_limit),
      warningsCount:Number(accountRow.warnings_count||0),
      pendingChargeCount:Number(accountRow.pending_charge_count||0)
    },
    access:{status:accessStatus,validUntil:hasAccess?row.valid_until??null:null},
    subscription:row.subscription||null,
    pendingCheckout,
    systems:availableSystems,
    areaStatuses,
    areaAvailabilityVerified,
    recentActivity:row.recent_activity||[]
  },200,origin,sessionHeaders);
}
async function trackAccess(req, origin) {
  const user=await identity(req);
  if(!user)return json({error:"unauthorized",message:"Your session is invalid or has expired."},401,origin);
  const body=await bodyOf(req);
  const requested=typeof body.accessKey==="string"?body.accessKey.trim():
    typeof body.systemCode==="string"?body.systemCode.trim().toUpperCase():"";
  if(!requested)return json({error:"invalid_system",message:"Choose an area access key."},400,origin);
  const decision=await getAreaAccessDecision(user.id,requested);
  if(!decision.allowed)return json({
    error:decision.reason||"access_not_included",
    message:decision.operations?.status_message||"This area is not available to this account.",
    accessKey:decision.accessKey||requested,
    operations:decision.operations?{state:decision.operations.operational_state,retryAfter:decision.operations.retry_after}:null
  },decision.reason==="area_temporarily_unavailable"||decision.reason==="area_registry_unavailable"?503:403,origin);
  const system=await pool.query("SELECT id,code,name FROM public.systems WHERE access_key=$1 AND is_active=TRUE LIMIT 1",[decision.accessKey]);
  if(!system.rowCount)return json({error:"area_not_registered"},503,origin);
  await pool.query(AUDIT_SQL.systemOpened,[user.id,system.rows[0].id,system.rows[0].code]);
  return json({ok:true,system:{code:system.rows[0].code,name:system.rows[0].name,accessKey:decision.accessKey}},201,origin);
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
    forgetDirectorySession(token);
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
        "Access-Control-Allow-Headers":"Content-Type, Authorization, X-Device-ID","Access-Control-Allow-Credentials":"true","Access-Control-Max-Age":"600","Vary":"Origin"
      }});
    }
    if (req.headers.has("origin") && !origin) return json({error:"origin_not_allowed"},403);
    const path = new URL(req.url).pathname.replace(/\/+$/,"") || "/";
    const isAdminPath = path === "/admin" || path.startsWith("/admin/");
    if ((isAdminPath || OWNER_ONLY_COMMERCIAL_PATHS.has(path)) && origin !== ALLOWED_ORIGIN) {
      return json({error:"admin_origin_forbidden",message:"Administrator endpoints are restricted to the Southstabr GitHub Pages origin and a verified owner session."},403,origin);
    }
    try {
      const requestContext=await resolveRequestShard(req,path);
      return await accountContext.run(requestContext,async()=>{
      try {
      if (req.method==="GET" && path==="/health") {
        const [accountsA,accountsB,directory]=await Promise.all([
          accountPools.A.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists,to_regclass('public.plans') IS NOT NULL AS plans_table_exists,to_regprocedure('public.subscription_has_valid_entitlement(uuid)') IS NOT NULL AS entitlement_function_exists,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_006_account_relationship_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_007_family_history_owner_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_008_family_guest_account_invariant')) AS account_integrity_migration,(SELECT is_nullable='NO' FROM information_schema.columns WHERE table_schema='public' AND table_name='account_memberships' AND column_name='family_id') AS family_membership_required,EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_memberships_guest_permissions_check' AND convalidated) AS guest_permissions_constrained,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_009_account_profiles') AS profile_identity_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_003_two_area_plan_access') AS plan_area_access_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_004_social_friend_entitlement') AS social_entitlements_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_005_stripe_plan_catalogue') AS stripe_plan_catalogue_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_006_keyed_area_entitlements') AS keyed_area_entitlements_ready,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_001') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_002') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_003') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_004') AND to_regclass('public.account_contest_decision_events') IS NOT NULL) AS account_sharing_ready,to_regclass('public.plan_area_entitlements') IS NOT NULL AS plan_area_entitlements_table,to_regclass('public.account_membership_area_permissions') IS NOT NULL AS membership_area_permissions_table")
            .then(result=>({state:"connected",database:result.rows[0].database_name,accountTableExists:result.rows[0].account_table_exists,plansTableExists:result.rows[0].plans_table_exists,entitlementFunctionExists:result.rows[0].entitlement_function_exists,accountIntegrityMigration:result.rows[0].account_integrity_migration,familyMembershipRequired:result.rows[0].family_membership_required,guestPermissionsConstrained:result.rows[0].guest_permissions_constrained,profileIdentityReady:result.rows[0].profile_identity_ready,planAreaAccessReady:result.rows[0].plan_area_access_ready,socialEntitlementsReady:result.rows[0].social_entitlements_ready,stripePlanCatalogueReady:result.rows[0].stripe_plan_catalogue_ready,keyedAreaEntitlementsReady:result.rows[0].keyed_area_entitlements_ready,accountSharingReady:result.rows[0].account_sharing_ready,planAreaEntitlementsTable:result.rows[0].plan_area_entitlements_table,membershipAreaPermissionsTable:result.rows[0].membership_area_permissions_table}))
            .catch(()=>({state:"unavailable"})),
          accountPools.B.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists,to_regclass('public.plans') IS NOT NULL AS plans_table_exists,to_regprocedure('public.subscription_has_valid_entitlement(uuid)') IS NOT NULL AS entitlement_function_exists,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_006_account_relationship_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_007_family_history_owner_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_008_family_guest_account_invariant')) AS account_integrity_migration,(SELECT is_nullable='NO' FROM information_schema.columns WHERE table_schema='public' AND table_name='account_memberships' AND column_name='family_id') AS family_membership_required,EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_memberships_guest_permissions_check' AND convalidated) AS guest_permissions_constrained,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_009_account_profiles') AS profile_identity_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_003_two_area_plan_access') AS plan_area_access_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_004_social_friend_entitlement') AS social_entitlements_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_005_stripe_plan_catalogue') AS stripe_plan_catalogue_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_006_keyed_area_entitlements') AS keyed_area_entitlements_ready,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_001') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_002') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_003') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_004') AND to_regclass('public.account_contest_decision_events') IS NOT NULL) AS account_sharing_ready,to_regclass('public.plan_area_entitlements') IS NOT NULL AS plan_area_entitlements_table,to_regclass('public.account_membership_area_permissions') IS NOT NULL AS membership_area_permissions_table")
            .then(result=>({state:"connected",database:result.rows[0].database_name,accountTableExists:result.rows[0].account_table_exists,plansTableExists:result.rows[0].plans_table_exists,entitlementFunctionExists:result.rows[0].entitlement_function_exists,accountIntegrityMigration:result.rows[0].account_integrity_migration,familyMembershipRequired:result.rows[0].family_membership_required,guestPermissionsConstrained:result.rows[0].guest_permissions_constrained,profileIdentityReady:result.rows[0].profile_identity_ready,planAreaAccessReady:result.rows[0].plan_area_access_ready,socialEntitlementsReady:result.rows[0].social_entitlements_ready,stripePlanCatalogueReady:result.rows[0].stripe_plan_catalogue_ready,keyedAreaEntitlementsReady:result.rows[0].keyed_area_entitlements_ready,accountSharingReady:result.rows[0].account_sharing_ready,planAreaEntitlementsTable:result.rows[0].plan_area_entitlements_table,membershipAreaPermissionsTable:result.rows[0].membership_area_permissions_table}))
            .catch(()=>({state:"unavailable"})),
          directoryPool.query("SELECT current_database() AS database_name,(SELECT count(*)::int FROM public.shard_registry WHERE enabled) AS active_shards,(SELECT count(*)::int FROM public.account_directory) AS mapped_accounts,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_002_friend_relationships') AS friend_relationships_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_007_global_area_operations') AS area_operations_ready,to_regclass('public.area_access_registry') IS NOT NULL AS area_registry_table,to_regclass('public.area_access_audit') IS NOT NULL AS area_access_audit_table,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_008_area_capacity_policies') AS area_capacity_policies_ready,to_regclass('public.area_capacity_policies') IS NOT NULL AS area_capacity_policies_table")
            .then(result=>({state:"connected",database:result.rows[0].database_name,activeShards:result.rows[0].active_shards,mappedAccounts:result.rows[0].mapped_accounts,friendRelationshipsReady:result.rows[0].friend_relationships_ready,areaOperationsReady:result.rows[0].area_operations_ready,areaRegistryTable:result.rows[0].area_registry_table,areaAccessAuditTable:result.rows[0].area_access_audit_table,areaCapacityPoliciesReady:result.rows[0].area_capacity_policies_ready,areaCapacityPoliciesTable:result.rows[0].area_capacity_policies_table}))
            .catch(()=>({state:"unavailable"}))
        ]);
        const accountsC=await accountPools.C.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists,to_regclass('public.plans') IS NOT NULL AS plans_table_exists,to_regprocedure('public.subscription_has_valid_entitlement(uuid)') IS NOT NULL AS entitlement_function_exists,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_006_account_relationship_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_007_family_history_owner_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_008_family_guest_account_invariant')) AS account_integrity_migration,(SELECT is_nullable='NO' FROM information_schema.columns WHERE table_schema='public' AND table_name='account_memberships' AND column_name='family_id') AS family_membership_required,EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_memberships_guest_permissions_check' AND convalidated) AS guest_permissions_constrained,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_009_account_profiles') AS profile_identity_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_003_two_area_plan_access') AS plan_area_access_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_004_social_friend_entitlement') AS social_entitlements_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_005_stripe_plan_catalogue') AS stripe_plan_catalogue_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_006_keyed_area_entitlements') AS keyed_area_entitlements_ready,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_001') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_002') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_003') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2027_01_01_004') AND to_regclass('public.account_contest_decision_events') IS NOT NULL) AS account_sharing_ready,to_regclass('public.plan_area_entitlements') IS NOT NULL AS plan_area_entitlements_table,to_regclass('public.account_membership_area_permissions') IS NOT NULL AS membership_area_permissions_table")
            .then(result=>({state:"connected",database:result.rows[0].database_name,accountTableExists:result.rows[0].account_table_exists,plansTableExists:result.rows[0].plans_table_exists,entitlementFunctionExists:result.rows[0].entitlement_function_exists,accountIntegrityMigration:result.rows[0].account_integrity_migration,familyMembershipRequired:result.rows[0].family_membership_required,guestPermissionsConstrained:result.rows[0].guest_permissions_constrained,profileIdentityReady:result.rows[0].profile_identity_ready,planAreaAccessReady:result.rows[0].plan_area_access_ready,socialEntitlementsReady:result.rows[0].social_entitlements_ready,stripePlanCatalogueReady:result.rows[0].stripe_plan_catalogue_ready,keyedAreaEntitlementsReady:result.rows[0].keyed_area_entitlements_ready,accountSharingReady:result.rows[0].account_sharing_ready,planAreaEntitlementsTable:result.rows[0].plan_area_entitlements_table,membershipAreaPermissionsTable:result.rows[0].membership_area_permissions_table}))
            .catch(()=>({state:"unavailable"}));
        const stripeApiConfigured=STRIPE_API_CONFIGURED;
        const stripePaymentLinksConfigured=STRIPE_PAYMENT_LINKS_CONFIGURED;
        const stripeCheckoutConfigured=stripeApiConfigured||STRIPE_STATIC_CHECKOUT_READY;
        const stripeWebhookConfigured=typeof STRIPE_WEBHOOK_SECRET==="string"&&STRIPE_WEBHOOK_SECRET.startsWith("whsec_");
        const coreReady=accountsA.state==="connected"&&accountsA.accountTableExists===true&&accountsA.plansTableExists===true&&accountsA.entitlementFunctionExists===true&&accountsA.accountIntegrityMigration===true&&accountsA.familyMembershipRequired===true&&accountsA.guestPermissionsConstrained===true&&accountsA.profileIdentityReady===true&&accountsA.planAreaAccessReady===true&&accountsA.socialEntitlementsReady===true&&accountsA.stripePlanCatalogueReady===true&&accountsA.keyedAreaEntitlementsReady===true&&accountsA.accountSharingReady===true&&accountsA.planAreaEntitlementsTable===true&&accountsA.membershipAreaPermissionsTable===true&&
          accountsB.state==="connected"&&accountsB.accountTableExists===true&&accountsB.plansTableExists===true&&accountsB.entitlementFunctionExists===true&&accountsB.accountIntegrityMigration===true&&accountsB.familyMembershipRequired===true&&accountsB.guestPermissionsConstrained===true&&accountsB.profileIdentityReady===true&&accountsB.planAreaAccessReady===true&&accountsB.socialEntitlementsReady===true&&accountsB.stripePlanCatalogueReady===true&&accountsB.keyedAreaEntitlementsReady===true&&accountsB.accountSharingReady===true&&accountsB.planAreaEntitlementsTable===true&&accountsB.membershipAreaPermissionsTable===true&&
          accountsC.state==="connected"&&accountsC.accountTableExists===true&&accountsC.plansTableExists===true&&accountsC.entitlementFunctionExists===true&&accountsC.accountIntegrityMigration===true&&accountsC.familyMembershipRequired===true&&accountsC.guestPermissionsConstrained===true&&accountsC.profileIdentityReady===true&&accountsC.planAreaAccessReady===true&&accountsC.socialEntitlementsReady===true&&accountsC.stripePlanCatalogueReady===true&&accountsC.keyedAreaEntitlementsReady===true&&accountsC.accountSharingReady===true&&accountsC.planAreaEntitlementsTable===true&&accountsC.membershipAreaPermissionsTable===true&&
          directory.state==="connected"&&directory.activeShards===3&&directory.friendRelationshipsReady===true&&directory.areaOperationsReady===true&&directory.areaRegistryTable===true&&directory.areaAccessAuditTable===true&&directory.areaCapacityPoliciesReady===true&&directory.areaCapacityPoliciesTable===true;
        const commerceReady=stripeCheckoutConfigured&&stripeWebhookConfigured;
        const ok=coreReady;
        return json({
          ok,
          coreReady,
          commerceReady,
          service:"Southstabr Core API",
          databases:{accountsA,accountsB,accountsC,directory},
          routing:{strategy:"least-loaded-shard",defaultShard:"A",activeShards:directory.activeShards},
          payments:"stripe",
          stripeCheckoutConfigured,
          stripeWebhookConfigured,
          stripeApiConfigured,
          stripePaymentLinksConfigured,
          stripeStaticCheckoutReady:STRIPE_STATIC_CHECKOUT_READY,
          adminAccessMode: "github-pages-same-origin-admin-session", adminRegistryEnabled: true
        },ok?200:503,origin);
      }
      if (req.method==="GET" && path==="/admin/auth/status") return await adminControl.status(req,origin);
      if (req.method==="POST" && path==="/admin/auth/bootstrap") return await adminControl.bootstrap(req,origin);
      if (req.method==="POST" && path==="/admin/auth/login") return await adminControl.login(req,origin);
      if (req.method==="GET" && path==="/admin/auth/me") return await adminControl.me(req,origin);
      if (req.method==="POST" && path==="/admin/auth/logout") return await adminControl.logout(req,origin);
      if (req.method==="GET" && path==="/admin/overview") return await adminControl.overview(req,origin);
      if (req.method==="GET" && path==="/admin/contests") return await adminControl.contests(req,origin);
      if (req.method==="GET" && path==="/admin/accounts") return await adminControl.accounts(req,origin);
      if (req.method==="GET" && path==="/admin/plans") return await adminControl.plans(req,origin);
      if (req.method==="GET" && path==="/admin/commercial") return await adminControl.commercial(req,origin);
      if (req.method==="GET" && path==="/admin/areas") return await adminControl.areas(req,origin);
      if (req.method==="POST" && path==="/admin/contests/review") return await commercialHandlers.reviewContest(req,origin);
      if (req.method==="GET" && path==="/admin/audit") return await adminControl.audit(req,origin);
      if (req.method==="POST" && path==="/finance/token") return await createFinanceToken(req,origin);
      if (req.method==="POST" && path==="/finance/token/verify") return await verifyFinanceToken(req,origin);
      if (req.method==="POST" && path==="/commercial/write-conflict") return await recordFinanceWriteConflict(req,origin);
      if (req.method==="GET" && path==="/account/family") return await getFamilyOverview(req,origin);
      if (req.method==="GET" && path==="/account/friends") return await friendManagement.overview(req,origin);
      if (req.method==="POST" && path==="/account/friends/requests") return await friendManagement.sendRequest(req,origin);
      if (req.method==="POST" && path==="/account/friends/requests/accept") return await friendManagement.acceptRequest(req,origin);
      if (req.method==="POST" && path==="/account/friends/requests/decline") return await friendManagement.declineRequest(req,origin);
      if (req.method==="POST" && path==="/account/friends/requests/cancel") return await friendManagement.cancelRequest(req,origin);
      if (req.method==="POST" && path==="/account/friends/favourites") return await friendManagement.setFavourite(req,origin);
      if (req.method==="POST" && path==="/account/friends/remove") return await friendManagement.removeFriend(req,origin);
      if (req.method==="POST" && path==="/account/profile/display-name") return await friendManagement.updateDisplayName(req,origin);
      if (req.method==="POST" && path==="/account/family/invitations") return await createFamilyInvitation(req,origin);
      if (req.method==="POST" && path==="/account/family/remove") return await revokeFamilyGuest(req,origin);
      if (req.method==="POST" && path==="/account/family/members/permissions") return await familyManagement.setGuestPermissions(req,origin);
      if (req.method==="POST" && path==="/account/family/leave") return await familyManagement.leaveFamily(req,origin,"leave");
      if (req.method==="POST" && path==="/account/family/convert") return await familyManagement.leaveFamily(req,origin,"convert");
      if (req.method==="POST" && path==="/account/family/invitations/revoke") return await revokeFamilyInvitation(req,origin);
      if (req.method==="GET" && path==="/account/invitations/verify") return await verifyFamilyInvitation(req,origin);
      if (req.method==="POST" && path==="/account/invitations/accept") return await acceptFamilyInvitation(req,origin);
      if (req.method==="POST" && path==="/account/invitations/register") return await registerFamilyInvitation(req,origin);
      if (req.method==="GET" && path==="/areas/status") return await areaOperationsHandlers.status(req,origin);
      if (req.method==="POST" && path==="/commercial/areas/save") return await areaOperationsHandlers.saveArea(req,origin);
      if (req.method==="POST" && path==="/commercial/areas/operations") return await areaOperationsHandlers.setOperations(req,origin);
      if (req.method==="GET" && path==="/commercial/areas/capacity") return await areaOperationsHandlers.getCapacityPolicies(req,origin);
      if (req.method==="POST" && path==="/commercial/areas/capacity/save") return await areaOperationsHandlers.saveCapacityPolicy(req,origin);
      if (req.method==="POST" && path==="/access/check") return await checkSystemAccess(req,origin);
      if (req.method==="GET" && path==="/plans") return await plans(origin);
      if (req.method==="GET" && path==="/commercial/overview") return await commercialHandlers.overview(req,origin);
      if (req.method==="POST" && path==="/checkout/create") return await createCheckout(req,origin);
      if (req.method==="POST" && path==="/subscriptions/renew") return await createRenewalCheckout(req,origin);
      if (req.method==="POST" && path==="/subscriptions/checkout") return await createRenewalCheckout(req,origin);
      if (req.method==="POST" && path==="/subscriptions/change/preview") return await commercialHandlers.previewPlanChange(req,origin);
      if (req.method==="POST" && path==="/subscriptions/change") return await commercialHandlers.changePlan(req,origin);
      if (req.method==="POST" && path==="/subscriptions/change/cancel") return await commercialHandlers.cancelPlanChange(req,origin);
      if (req.method==="POST" && path==="/commercial/occurrences/review") return await commercialHandlers.reviewOccurrence(req,origin);
      if (req.method==="POST" && path==="/commercial/occurrences/void") return await commercialHandlers.voidOccurrence(req,origin);
      if (req.method==="POST" && path==="/commercial/occurrences/contest") return await commercialHandlers.submitOccurrenceContest(req,origin);
      if (req.method==="POST" && path==="/commercial/contests/review") return await commercialHandlers.reviewContest(req,origin);
      if (req.method==="POST" && path==="/commercial/enforcement/config/publish") return await commercialHandlers.publishEnforcementConfig(req,origin);
       if (req.method==="POST" && path==="/commercial/penalties/create") return await commercialHandlers.createPenaltyCheckout(req,origin);
      if (req.method==="POST" && path==="/commercial/penalties/retry") return await commercialHandlers.retryPenaltyCheckout(req,origin);
      if (req.method==="POST" && path==="/commercial/warnings/acknowledge") return await commercialHandlers.acknowledgeWarning(req,origin);
      if (req.method==="POST" && path==="/commercial/policies/publish") return await commercialHandlers.publishPolicy(req,origin);
      if (req.method==="POST" && path==="/commercial/plans/availability") return await commercialHandlers.setPlanAvailability(req,origin);
      if (req.method==="POST" && path==="/commercial/plans/save") return await commercialHandlers.savePlan(req,origin);
      // Payment status is account-scoped; Stripe webhooks verify the raw signed body.
      if (req.method==="GET" && path==="/payments/current") return await currentPayment(req,origin);
      if (req.method==="POST" && path==="/webhooks/stripe") return await stripeWebhook(req);
      if (req.method==="POST" && path==="/auth/login") return await login(req,origin);
      if (req.method==="POST" && path==="/auth/recovery/create") return await createRecoveryCode(req,origin);
      if (req.method==="POST" && path==="/auth/recovery/reset") return await resetPasswordWithRecoveryCode(req,origin);
      if (req.method==="GET" && path==="/auth/me") return await me(req,origin);
      if (req.method==="POST" && path==="/activity/access") return await trackAccess(req,origin);
      if (req.method==="POST" && path==="/auth/logout") return await logout(req,origin);
      return json({error:"not_found"},404,origin);
      } catch (error) {
        const databaseUnavailable=isDatabaseUnavailable(error);
        const status=databaseUnavailable?503:(Number.isInteger(error.status)?error.status:500);
        if(status>=500)console.error("[southstabr-core-api] request failed",error.message);
        return json({error:databaseUnavailable?"database_unavailable":status>=500?"internal_error":"invalid_request",
          message:databaseUnavailable?"The account data service is temporarily unavailable. No account operation was confirmed.":status>=500?"The service could not complete this request.":error.message},status,origin);
      }
      });
    } catch(error) {
      const status=Number.isInteger(error.status)?error.status:503;
      if(status>=500)console.error("[southstabr-core-api] shard resolution failed",error.message);
      return json({error:"routing_unavailable",message:"The account routing service is temporarily unavailable."},status>=500?503:status,origin);
    }
  }
};

// Rebuild trigger: Neon Functions deployments use the generated, self-contained dist/index.mjs bundle.
