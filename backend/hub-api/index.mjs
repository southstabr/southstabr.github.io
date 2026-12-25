import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Pool } from "@neondatabase/serverless";

const scrypt = promisify(scryptCallback);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
pool.on("error", (error) => console.error("[hub-api] database client error", error.message));

const ALLOWED_ORIGIN = "https://southstabr.github.io";
const SESSION_HOURS = 8;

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
    `SELECT u.id, u.username, u.role, s.id AS session_id
     FROM public.sessions s JOIN public.users u ON u.id=s.user_id
     WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.status='active'
     LIMIT 1`, [digest(token)]
  );
  return result.rows[0] || null;
}
async function plans(origin) {
  const result = await pool.query(
    `SELECT p.id,p.code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,
      COALESCE(json_agg(json_build_object('code',s.code,'name',s.name))
        FILTER (WHERE s.id IS NOT NULL),'[]'::json) AS systems
     FROM public.plans p
     LEFT JOIN public.plan_system_access psa ON psa.plan_id=p.id
     LEFT JOIN public.systems s ON s.id=psa.system_id AND s.is_active=TRUE
     WHERE p.is_active=TRUE GROUP BY p.id ORDER BY p.sort_order,p.price_cents`
  );
  return json({ plans: result.rows }, 200, origin);
}
async function register(req, origin) {
  const body = await bodyOf(req);
  const username = usernameOf(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  const planId = typeof body.planId === "string" ? body.planId : "";
  const pixId = typeof body.pixTransactionId === "string" ? body.pixTransactionId.trim() : "";
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username))
    return json({ error:"invalid_username", message:"Use 3–50 characters: letters, numbers, full stops, underscores, or hyphens." },400,origin);
  if (password.length < 10 || password.length > 128)
    return json({ error:"invalid_password", message:"Your password must contain 10–128 characters." },400,origin);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(planId))
    return json({ error:"invalid_plan", message:"Choose an available subscription plan." },400,origin);
  if (pixId.length < 5 || pixId.length > 150 || /[\r\n]/.test(pixId))
    return json({ error:"invalid_pix_reference", message:"Enter a valid Pix transaction reference." },400,origin);

  const hash = await passwordHash(password);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const planResult = await client.query(
      "SELECT id,price_cents,currency FROM public.plans WHERE id=$1 AND is_active=TRUE FOR SHARE", [planId]
    );
    const plan = planResult.rows[0];
    if (!plan) {
      await client.query("ROLLBACK");
      return json({ error:"plan_unavailable", message:"That plan is no longer available." },409,origin);
    }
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
      "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,amount_cents,currency,status) VALUES($1,$2,'pix_manual',$3,$4,$5,'pending_review')",
      [user.id,subResult.rows[0].id,pixId,plan.price_cents,plan.currency]
    );
    await client.query(
      "INSERT INTO public.audit_log(event_type,entity_type,entity_id,details) VALUES('registration_submitted','user',$1,jsonb_build_object('plan_id',$2::text))",
      [user.id,planId]
    );
    await client.query("COMMIT");
    return json({ ok:true,status:"pending_review",username:user.username,
      message:"Registration submitted. Access is enabled only after the Pix payment is manually verified and approved." },201,origin);
  } catch (error) {
    await client.query("ROLLBACK").catch(()=>{});
    if (error.code==="23505" && error.constraint==="users_username_unique")
      return json({ error:"username_taken",message:"That username is already in use." },409,origin);
    if (error.code==="23505" && error.constraint==="payments_pix_transaction_unique")
      return json({ error:"pix_reference_used",message:"That Pix transaction reference has already been submitted." },409,origin);
    console.error("[hub-api] registration failed",error.message);
    return json({ error:"registration_failed",message:"We could not submit your registration. Please try again later." },500,origin);
  } finally { client.release(); }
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
    return json({ error:"account_pending",message:"Your account is awaiting manual payment review. You cannot sign in yet." },403,origin);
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
    `SELECT DISTINCT s.code,s.name FROM public.subscriptions sub
     JOIN public.payments pay ON pay.subscription_id=sub.id
     JOIN public.plan_system_access psa ON psa.plan_id=sub.plan_id
     JOIN public.systems s ON s.id=psa.system_id
     WHERE sub.user_id=$1 AND sub.status='active' AND pay.status='approved'
       AND (sub.current_period_end IS NULL OR sub.current_period_end>NOW()) AND s.is_active=TRUE
     ORDER BY s.name`,[user.id]
  );
  return json({ user:{id:user.id,username:user.username,role:user.role},systems:access.rows },200,origin);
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
        return json({ok:true,service:"SOUTHSTAR HUB API",database:"connected"},200,origin);
      }
      if (req.method==="GET" && path==="/plans") return await plans(origin);
      if (req.method==="POST" && path==="/auth/register") return await register(req,origin);
      if (req.method==="POST" && path==="/auth/login") return await login(req,origin);
      if (req.method==="GET" && path==="/auth/me") return await me(req,origin);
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
