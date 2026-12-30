import { createHash, createHmac, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE = "__Host-southstabr-control";
const IDLE_SECONDS = 30 * 60;
const ABSOLUTE_SECONDS = 12 * 60 * 60;

export function createAdminControlHandlers(deps) {
  const { directoryPool, accountPools, bodyOf, json, passwordMatches, AUTH_TOKEN_SECRET, clientAddress, stripeCheckoutAvailable = false } = deps;
  const hash = value => createHash("sha256").update(String(value)).digest("hex");
  const encryptionKey = createHash("sha256").update(String(AUTH_TOKEN_SECRET || "")).update(":southstabr-control-mfa:v1").digest();

  function cookieToken(req) {
    const source = String(req.headers.get("cookie") || "");
    const part = source.split(";").map(value => value.trim()).find(value => value.startsWith(COOKIE + "="));
    return part ? part.slice(COOKIE.length + 1) : "";
  }
  function cookie(token, maxAge) {
    return COOKIE + "=" + (token || "") + "; Path=/; Max-Age=" + maxAge + "; Secure; HttpOnly; SameSite=None; Partitioned";
  }
  function encryptSecret(secret) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
    return { secret_ciphertext: encrypted.toString("base64url"), secret_iv: iv.toString("base64url"), secret_tag: cipher.getAuthTag().toString("base64url") };
  }
  function decryptSecret(row) {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey, Buffer.from(String(row.secret_iv).trim(), "base64url"));
    decipher.setAuthTag(Buffer.from(String(row.secret_tag).trim(), "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(row.secret_ciphertext, "base64url")), decipher.final()]).toString("utf8");
  }
  function base32Encode(buffer) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0, value = 0, output = "";
    for (const byte of buffer) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        output += alphabet[(value >>> (bits - 5)) & 31];
        bits -= 5;
        value &= (1 << bits) - 1;
      }
    }
    if (bits) output += alphabet[(value << (5 - bits)) & 31];
    return output;
  }
  function base32Decode(input) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0, value = 0;
    const bytes = [];
    for (const char of String(input).toUpperCase().replace(/=+$/g, "").replace(/\s/g, "")) {
      const digit = alphabet.indexOf(char);
      if (digit < 0) throw new Error("Invalid MFA secret.");
      value = (value << 5) | digit;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes.push((value >>> bits) & 255);
        value &= (1 << bits) - 1;
      }
    }
    return Buffer.from(bytes);
  }
  function totp(secret, timestamp = Date.now()) {
    const counter = BigInt(Math.floor(timestamp / 30000));
    const message = Buffer.alloc(8);
    message.writeBigUInt64BE(counter);
    const digest = createHmac("sha1", base32Decode(secret)).update(message).digest();
    const offset = digest[digest.length - 1] & 15;
    const binary = ((digest[offset] & 127) << 24) | ((digest[offset + 1] & 255) << 16) | ((digest[offset + 2] & 255) << 8) | (digest[offset + 3] & 255);
    return String(binary % 1000000).padStart(6, "0");
  }
  function verifyTotp(secret, value) {
    const code = String(value || "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) return false;
    const expected = Buffer.from(code);
    for (const offset of [-30000, 0, 30000]) {
      const actual = Buffer.from(totp(secret, Date.now() + offset));
      if (actual.length === expected.length && timingSafeEqual(actual, expected)) return true;
    }
    return false;
  }
  function requestFingerprints(req) {
    const address = String(clientAddress?.(req) || "unknown");
    const agent = String(req.headers.get("user-agent") || "unknown").slice(0, 512);
    return { ip: hash(address), agent: hash(agent) };
  }
  function attemptKey(username, req) {
    const fingerprints = requestFingerprints(req);
    return hash("owner-auth:" + String(username || "").toLowerCase().trim() + ":" + fingerprints.ip);
  }
  async function blocked(key) {
    const result = await directoryPool.query("SELECT blocked_until FROM public.platform_admin_auth_attempts WHERE attempt_key=$1", [key]);
    return Boolean(result.rows[0]?.blocked_until && new Date(result.rows[0].blocked_until).getTime() > Date.now());
  }
  async function failed(key) {
    await directoryPool.query(
      "INSERT INTO public.platform_admin_auth_attempts(attempt_key,failures,window_started_at,updated_at) VALUES($1,1,NOW(),NOW()) ON CONFLICT(attempt_key) DO UPDATE SET failures=CASE WHEN public.platform_admin_auth_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 1 ELSE public.platform_admin_auth_attempts.failures+1 END,window_started_at=CASE WHEN public.platform_admin_auth_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN NOW() ELSE public.platform_admin_auth_attempts.window_started_at END,blocked_until=CASE WHEN (CASE WHEN public.platform_admin_auth_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 1 ELSE public.platform_admin_auth_attempts.failures+1 END)>=5 THEN NOW()+INTERVAL '15 minutes' ELSE NULL END,updated_at=NOW()",
      [key]
    );
  }
  async function success(key) {
    await directoryPool.query("DELETE FROM public.platform_admin_auth_attempts WHERE attempt_key=$1", [key]);
  }
  async function ownerCandidate(username) {
    const candidates = [];
    for (const [shardId, database] of Object.entries(accountPools)) {
      const result = await database.query("SELECT id,username,username_normalized,password_hash,role,status FROM public.users WHERE username_normalized=$1 LIMIT 2", [username.toLowerCase()]);
      for (const row of result.rows) candidates.push({ ...row, shardId });
    }
    return candidates;
  }
  async function allAdminCandidates() {
    const candidates = [];
    for (const [shardId, database] of Object.entries(accountPools)) {
      const result = await database.query("SELECT id,username,username_normalized,password_hash,role,status FROM public.users WHERE role='admin' AND status='active' LIMIT 2");
      for (const row of result.rows) candidates.push({ ...row, shardId });
    }
    return candidates;
  }
  async function readOwner() {
    const result = await directoryPool.query("SELECT singleton,user_id,shard_id,status,created_at,verified_at FROM public.platform_administrator WHERE singleton=TRUE LIMIT 1");
    return result.rows[0] || null;
  }
  async function status(_req, origin) {
    try {
      const [owner, candidates] = await Promise.all([readOwner(), allAdminCandidates()]);
      return json({
        ok: true,
        ownerConfigured: Boolean(owner && owner.status === "active"),
        ownerPendingMfa: Boolean(owner && owner.status === "pending_mfa"),
        ownerStatus: owner?.status || "unclaimed",
        eligibleAdminAccounts: candidates.length,
        setupAvailable: !owner && candidates.length === 1,
        databases: { directory: "connected", accounts: { A: "connected", B: "connected", C: "connected" } }
      }, 200, origin);
    } catch {
      return json({ error: "admin_status_unavailable", message: "Owner setup status could not be verified." }, 503, origin);
    }
  }
  async function bootstrap(req, origin) {
    const body = await bodyOf(req, 12000);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json({ error: "too_many_attempts", message: "Too many owner setup attempts. Try again in 15 minutes." }, 429, origin);
    if (!/^[a-z0-9._-]{3,50}$/.test(username) || password.length < 1 || password.length > 128) {
      await failed(key);
      return json({ error: "invalid_owner_credentials", message: "The administrator account could not be verified." }, 400, origin);
    }
    const existingOwner = await readOwner();
    if (existingOwner) return json({ error: "owner_already_claimed", message: "The single administrator slot has already been claimed." }, 409, origin);
    const [matches, allAdmins] = await Promise.all([ownerCandidate(username), allAdminCandidates()]);
    const candidate = matches[0];
    const valid = matches.length === 1 && allAdmins.length === 1 && allAdmins[0].id === candidate?.id &&
      allAdmins[0].shardId === candidate?.shardId && candidate.role === "admin" && candidate.status === "active" &&
      await passwordMatches(password, candidate.password_hash);
    if (!valid) {
      await failed(key);
      return json({ error: "owner_account_not_eligible", message: "An active administrator account with these credentials was not found as the only admin account across the three connected account databases. No new account was created." }, 403, origin);
    }
    const secret = base32Encode(randomBytes(20));
    const encrypted = encryptSecret(secret);
    const client = await directoryPool.connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query("SELECT singleton FROM public.platform_administrator WHERE singleton=TRUE FOR UPDATE");
      if (locked.rowCount) {
        await client.query("ROLLBACK");
        return json({ error: "owner_already_claimed", message: "The single administrator slot has already been claimed." }, 409, origin);
      }
      await client.query("INSERT INTO public.platform_administrator(singleton,user_id,shard_id,status) VALUES(TRUE,$1,$2,'pending_mfa')", [candidate.id, candidate.shardId]);
      await client.query("INSERT INTO public.platform_admin_mfa(user_id,shard_id,secret_ciphertext,secret_iv,secret_tag) VALUES($1,$2,$3,$4,$5)", [candidate.id, candidate.shardId, encrypted.secret_ciphertext, encrypted.secret_iv, encrypted.secret_tag]);
      await client.query(
        "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,'owner_mfa_enrolment_started','platform_administrator',$1,'Initial single-owner binding', '{}'::jsonb, $2::jsonb, 'success', $3)",
        [candidate.id, JSON.stringify({ status: "pending_mfa", shardId: candidate.shardId }), origin]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
    await success(key);
    const label = encodeURIComponent("Southstabr Control:" + candidate.username);
    const uri = "otpauth://totp/" + label + "?secret=" + secret + "&issuer=Southstabr%20Control&algorithm=SHA1&digits=6&period=30";
    return json({ ok: true, mfaSetupRequired: true, secret, otpauthUri: uri, message: "Save this authenticator secret. It is shown only during initial owner enrolment." }, 201, origin);
  }
  async function mfaSetup(req, origin) {
    const body = await bodyOf(req, 8000);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json({ error: "too_many_attempts", message: "Too many MFA setup attempts. Try again in 15 minutes." }, 429, origin);
    const owner = await readOwner();
    if (!owner || owner.status !== "pending_mfa") {
      return json({ error: "owner_setup_unavailable", message: "No pending owner MFA enrolment is available." }, 409, origin);
    }
    const database = accountPools[owner.shard_id];
    const result = await database.query("SELECT id,username,password_hash,role,status FROM public.users WHERE id=$1 AND username_normalized=$2 LIMIT 1", [owner.user_id, username]);
    const user = result.rows[0];
    const mfa = await directoryPool.query("SELECT secret_ciphertext,secret_iv,secret_tag FROM public.platform_admin_mfa WHERE user_id=$1 AND shard_id=$2 LIMIT 1", [owner.user_id, owner.shard_id]);
    if (!user || user.role !== "admin" || user.status !== "active" || !await passwordMatches(password, user.password_hash) || !mfa.rowCount) {
      await failed(key);
      return json({ error: "owner_setup_invalid", message: "The administrator credentials are invalid." }, 403, origin);
    }
    try {
      const secret = decryptSecret(mfa.rows[0]);
      const label = encodeURIComponent("Southstabr Control:" + user.username);
      const otpauthUri = "otpauth://totp/" + label + "?secret=" + secret + "&issuer=Southstabr%20Control&algorithm=SHA1&digits=6&period=30";
      await success(key);
      return json({ ok: true, secret, otpauthUri }, 200, origin);
    } catch {
      return json({ error: "mfa_secret_unavailable" }, 503, origin);
    }
  }
  async function activateMfa(req, origin) {
    const body = await bodyOf(req, 8000);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json({ error: "too_many_attempts", message: "Too many MFA verification attempts. Try again in 15 minutes." }, 429, origin);
    const owner = await readOwner();
    if (!owner || owner.status !== "pending_mfa" || !/^[a-z0-9._-]{3,50}$/.test(username)) {
      await failed(key);
      return json({ error: "owner_setup_unavailable", message: "No pending owner MFA enrolment is available." }, 409, origin);
    }
    const database = accountPools[owner.shard_id];
    const result = await database.query("SELECT id,username,password_hash,role,status FROM public.users WHERE id=$1 AND username_normalized=$2 LIMIT 1", [owner.user_id, username]);
    const user = result.rows[0];
    const mfa = await directoryPool.query("SELECT secret_ciphertext,secret_iv,secret_tag FROM public.platform_admin_mfa WHERE user_id=$1 AND shard_id=$2 LIMIT 1", [owner.user_id, owner.shard_id]);
    if (!user || user.role !== "admin" || user.status !== "active" || !await passwordMatches(password, user.password_hash) || !mfa.rowCount) {
      await failed(key);
      return json({ error: "owner_setup_invalid", message: "The administrator credentials or MFA setup are invalid." }, 403, origin);
    }
    let secret = "";
    try { secret = decryptSecret(mfa.rows[0]); } catch { return json({ error: "mfa_secret_unavailable" }, 503, origin); }
    if (!verifyTotp(secret, body.code)) {
      await failed(key);
      return json({ error: "invalid_mfa_code", message: "The authenticator code is invalid or expired." }, 401, origin);
    }
    const client = await directoryPool.connect();
    try {
      await client.query("BEGIN");
      await client.query("UPDATE public.platform_admin_mfa SET enabled_at=NOW(),updated_at=NOW() WHERE user_id=$1 AND shard_id=$2 AND enabled_at IS NULL", [owner.user_id, owner.shard_id]);
      await client.query("UPDATE public.platform_administrator SET status='active',verified_at=NOW() WHERE singleton=TRUE AND user_id=$1 AND shard_id=$2 AND status='pending_mfa'", [owner.user_id, owner.shard_id]);
      await client.query(
        "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,'owner_mfa_activated','platform_administrator',$1,'Initial owner MFA verification', $2::jsonb, $3::jsonb, 'success', $4)",
        [owner.user_id, JSON.stringify({ status: "pending_mfa" }), JSON.stringify({ status: "active", mfa: "enabled" }), origin]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
    await success(key);
    return json({ ok: true, ownerActivated: true, message: "Owner identity and MFA are active. Sign in with your password and authenticator code." }, 200, origin);
  }
  async function identity(req) {
    const token = cookieToken(req);
    if (!token || token.length < 40) return null;
    const result = await directoryPool.query(
      "SELECT s.id AS session_id,s.user_id,s.shard_id,a.status AS owner_status FROM public.platform_admin_sessions s JOIN public.platform_administrator a ON a.singleton=TRUE AND a.user_id=s.user_id AND a.shard_id=s.shard_id JOIN public.platform_admin_mfa m ON m.user_id=s.user_id AND m.shard_id=s.shard_id AND m.enabled_at IS NOT NULL WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.idle_expires_at>NOW() AND s.absolute_expires_at>NOW() AND a.status='active' LIMIT 1",
      [hash(token)]
    );
    const session = result.rows[0];
    if (!session) return null;
    const database = accountPools[session.shard_id];
    if (!database) return null;
    const account = await database.query("SELECT id,username,role,status FROM public.users WHERE id=$1 LIMIT 1", [session.user_id]);
    const user = account.rows[0];
    if (!user || user.role !== "admin" || user.status !== "active") return null;
    await directoryPool.query("UPDATE public.platform_admin_sessions SET last_seen_at=NOW(),idle_expires_at=LEAST(NOW()+INTERVAL '30 minutes',absolute_expires_at) WHERE id=$1 AND revoked_at IS NULL", [session.session_id]);
    return { id: user.id, username: user.username, role: "admin", shardId: session.shard_id, adminSessionId: session.session_id };
  }
  async function login(req, origin) {
    const body = await bodyOf(req, 8000);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json({ error: "too_many_attempts", message: "Too many administrator sign-in attempts. Try again in 15 minutes." }, 429, origin);
    const owner = await readOwner();
    if (!owner || owner.status !== "active" || !/^[a-z0-9._-]{3,50}$/.test(username)) {
      await failed(key);
      return json({ error: "invalid_owner_credentials", message: "Administrator credentials or authenticator code are invalid." }, 401, origin);
    }
    const database = accountPools[owner.shard_id];
    const result = await database.query("SELECT id,username,password_hash,role,status FROM public.users WHERE id=$1 AND username_normalized=$2 LIMIT 1", [owner.user_id, username]);
    const user = result.rows[0];
    const mfa = await directoryPool.query("SELECT secret_ciphertext,secret_iv,secret_tag,enabled_at FROM public.platform_admin_mfa WHERE user_id=$1 AND shard_id=$2 LIMIT 1", [owner.user_id, owner.shard_id]);
    const validPassword = Boolean(user && user.role === "admin" && user.status === "active") && await passwordMatches(password, user?.password_hash || "");
    let validCode = false;
    if (validPassword && mfa.rows[0]?.enabled_at) {
      try { validCode = verifyTotp(decryptSecret(mfa.rows[0]), body.code); } catch { validCode = false; }
    }
    if (!validPassword || !validCode) {
      await failed(key);
      return json({ error: "invalid_owner_credentials", message: "Administrator credentials or authenticator code are invalid." }, 401, origin);
    }
    const token = randomBytes(32).toString("base64url");
    const fingerprints = requestFingerprints(req);
    const client = await directoryPool.connect();
    try {
      await client.query("BEGIN");
      // Serialize owner sign-ins against the single DIRECTORY owner row. This
      // makes the one-active-session rule atomic even under simultaneous logins.
      // Keep this lookup and session insertion inside the same locked transaction.
      const ownerLock = await client.query(
        "SELECT singleton,user_id,shard_id,status FROM public.platform_administrator WHERE singleton=TRUE FOR UPDATE"
      );
      const lockedOwner = ownerLock.rows[0];
      if (!lockedOwner || lockedOwner.status !== "active" ||
          lockedOwner.user_id !== user.id || lockedOwner.shard_id !== owner.shard_id) {
        await client.query("ROLLBACK");
        return json({ error: "owner_configuration_changed", message: "The owner configuration changed. Refresh the sign-in page and try again." }, 409, origin);
      }
      const activeSession = await client.query(
        "SELECT id FROM public.platform_admin_sessions WHERE user_id=$1 AND shard_id=$2 AND revoked_at IS NULL AND idle_expires_at>NOW() AND absolute_expires_at>NOW() LIMIT 1 FOR UPDATE",
        [user.id, owner.shard_id]
      );
      if (activeSession.rowCount) {
        await client.query("ROLLBACK");
        return json({
          error: "owner_session_in_use",
          message: "The administrator account is already active on another session. Use LOG OUT on the active session before signing in here."
        }, 409, origin);
      }
      await client.query(
        "INSERT INTO public.platform_admin_sessions(token_hash,user_id,shard_id,idle_expires_at,absolute_expires_at,mfa_verified_at,ip_hash,user_agent_hash) VALUES($1,$2,$3,NOW()+INTERVAL '30 minutes',NOW()+INTERVAL '12 hours',NOW(),$4,$5)",
        [hash(token), user.id, owner.shard_id, fingerprints.ip, fingerprints.agent]
      );
      await client.query(
        "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,'owner_signed_in','platform_administrator',$1,'Owner sign-in with MFA', '{}'::jsonb, $2::jsonb, 'success', $3)",
        [user.id, JSON.stringify({ shardId: owner.shard_id, mfa: "verified" }), origin]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
    await success(key);
    return json({ ok: true, user: { username: user.username, role: "admin" }, expiresIn: ABSOLUTE_SECONDS }, 200, origin, { "Set-Cookie": cookie(token, ABSOLUTE_SECONDS) });
  }
  async function me(req, origin) {
    const user = await identity(req);
    if (!user) return json({ error: "unauthorized" }, 401, origin, { "Set-Cookie": cookie("", 0) });
    return json({ ok: true, user: { username: user.username, role: user.role, shardId: user.shardId } }, 200, origin);
  }
  async function logout(req, origin) {
    const token = cookieToken(req);
    if (token) await directoryPool.query("UPDATE public.platform_admin_sessions SET revoked_at=NOW() WHERE token_hash=$1 AND revoked_at IS NULL", [hash(token)]);
    return json({ ok: true }, 200, origin, { "Set-Cookie": cookie("", 0) });
  }
  async function requireOwner(req, origin) {
    const user = await identity(req);
    return user || { response: json({ error: "admin_unauthorized", message: "An active owner session with verified MFA is required." }, 401, origin) };
  }
  async function overview(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const safe = async task => { try { return await task(); } catch { return null; } };
    const directory = await safe(async () => {
      const result = await directoryPool.query(
        "SELECT (SELECT count(*)::int FROM public.account_directory WHERE account_status<>'deleted') AS mapped_accounts,(SELECT count(*)::int FROM public.account_directory WHERE account_status='active') AS active_accounts,(SELECT count(*)::int FROM public.shard_registry WHERE enabled=TRUE) AS active_shards,(SELECT count(*)::int FROM public.payment_directory) AS routed_payments,(SELECT count(*)::int FROM public.invitation_directory) AS invitations,(SELECT count(*)::int FROM public.area_access_registry) AS registered_areas,(SELECT count(*)::int FROM public.platform_admin_audit) AS audit_events"
      );
      const shards = await directoryPool.query("SELECT shard_id,enabled,account_count,reserved_count,max_accounts,max_pending_reservations,connection_limit,updated_at FROM public.shard_registry ORDER BY shard_id");
      return { state: "connected", metrics: result.rows[0], shards: shards.rows };
    });
    const shardResults = await Promise.all(Object.entries(accountPools).map(async ([shardId, database]) => {
      const data = await safe(async () => {
        const result = await database.query(
          "SELECT (SELECT count(*)::int FROM public.users) AS total_users,(SELECT count(*)::int FROM public.users WHERE status='active') AS active_users,(SELECT count(*)::int FROM public.users WHERE role='admin') AS admin_users,(SELECT count(*)::int FROM public.subscriptions WHERE status='active') AS active_subscriptions,(SELECT count(*)::int FROM public.account_occurrence_contests WHERE status='pending') AS pending_contests,(SELECT count(*)::int FROM public.account_occurrences) AS occurrences,(SELECT count(*)::int FROM public.account_charges WHERE status IN ('draft','awaiting_payment','manual_review','overdue')) AS open_charges,(SELECT count(*)::int FROM public.payments) AS payment_records"
        );
        return { state: "connected", ...result.rows[0] };
      });
      return [shardId, data || { state: "unavailable" }];
    }));
    return json({ ok: true, owner: { username: auth.username, shardId: auth.shardId }, databases: { directory: directory || { state: "unavailable" }, accounts: Object.fromEntries(shardResults) } }, 200, origin);
  }
  async function contests(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const statusParam = new URL(req.url).searchParams.get("status") || "pending";
    const statuses = ["pending", "accepted", "rejected", "withdrawn"];
    const status = statuses.includes(statusParam) ? statusParam : "pending";
    const rows = await Promise.all(Object.entries(accountPools).map(async ([shardId, database]) => {
      const result = await database.query(
        "SELECT c.id,c.occurrence_id,c.owner_user_id,c.submitted_by_user_id,c.reason,c.status,c.resolution_note,c.submitted_at,c.reviewed_at,o.occurrence_number,o.occurrence_type,o.status AS occurrence_status,o.detected_at,o.context,o.review_note,COALESCE(p.display_name,u.username,'Account') AS account_display_name,u.username AS account_username,COALESCE(su.username,'Account') AS submitted_by_username FROM public.account_occurrence_contests c JOIN public.account_occurrences o ON o.id=c.occurrence_id AND o.owner_user_id=c.owner_user_id LEFT JOIN public.users u ON u.id=c.owner_user_id LEFT JOIN public.account_profiles p ON p.user_id=u.id LEFT JOIN public.users su ON su.id=c.submitted_by_user_id WHERE c.status=$1 ORDER BY c.submitted_at DESC LIMIT 100",
        [status]
      );
      return result.rows.map(row => ({ ...row, shardId }));
    }));
    const items = rows.flat().sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()).slice(0, 200);
    return json({ ok: true, status, total: items.length, contests: items }, 200, origin);
  }
  async function accounts(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const url = new URL(req.url);
    const query = String(url.searchParams.get("q") || "").trim().slice(0, 80);
    const statusFilter = String(url.searchParams.get("status") || "").trim();
    const results = await Promise.all(Object.entries(accountPools).map(async ([shardId, database]) => {
      const result = await database.query(
        "SELECT u.id,u.username,u.role,u.status,u.account_type,u.created_at,u.last_login_at,p.display_name,(SELECT count(*)::int FROM public.subscriptions s WHERE s.user_id=u.id AND s.status='active' AND s.current_period_end>NOW()) AS active_subscriptions FROM public.users u LEFT JOIN public.account_profiles p ON p.user_id=u.id WHERE ($1='' OR u.username ILIKE '%'||$1||'%' OR COALESCE(p.display_name,'') ILIKE '%'||$1||'%') AND ($2='' OR u.status=$2) ORDER BY u.created_at DESC LIMIT 100",
        [query, statusFilter]
      );
      return result.rows.map(row => ({ ...row, shardId }));
    }));
    const rows = results.flat().sort((a,b) => new Date(b.created_at)-new Date(a.created_at)).slice(0,200);
    return json({ ok: true, total: rows.length, accounts: rows }, 200, origin);
  }
  async function plans(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const database = accountPools.A;
    const result = await database.query(
      "SELECT p.id,p.code,p.tier_code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,p.is_active,p.is_purchasable,p.family_seats,p.sort_order,p.billing_mode,p.stripe_price_id,p.stripe_recurring_price_id,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',s.code,'name',s.name,'accessKey',pae.access_key,'entitlements',pae.entitlements) ORDER BY s.code) FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE),'[]'::jsonb) AS areas FROM public.plans p ORDER BY p.sort_order,p.billing_interval"
    );
    return json({ ok: true, plans: result.rows, sourceShard: "A" }, 200, origin);
  }
  async function areas(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const [registry,capacity] = await Promise.all([
      directoryPool.query("SELECT access_key,system_code,display_name,description,operational_state,status_message,reason_code,retry_after,access_policy,updated_at,state_changed_at FROM public.area_access_registry ORDER BY display_name"),
      directoryPool.query("SELECT scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,last_triggered_at,last_recovered_at,updated_at FROM public.area_capacity_policies ORDER BY scope_key")
    ]);
    const shardSystems = await Promise.all(Object.entries(accountPools).map(async ([shardId,database]) => {
      const result=await database.query("SELECT code,name,access_key,is_active,description FROM public.systems ORDER BY name");
      return [shardId,result.rows];
    }));
    return json({ok:true,areas:registry.rows,capacityPolicies:capacity.rows,shardSystems:Object.fromEntries(shardSystems)},200,origin);
  }
  async function commercial(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const shards = await Promise.all(Object.entries(accountPools).map(async ([shardId, database]) => {
      const [subscriptions, changes, charges, payments, signals, occurrences, restrictions, policies, enforcement, sessions] = await Promise.all([
        database.query("SELECT s.id,s.user_id,s.plan_id,s.status,s.price_cents,s.currency,s.current_period_start,s.current_period_end,s.billing_day,s.billing_timezone,s.next_billing_at,s.billing_mode,s.provider_subscription_id,p.name AS plan_name,u.username FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id JOIN public.users u ON u.id=s.user_id ORDER BY s.created_at DESC LIMIT 150"),
        database.query("SELECT r.id,r.user_id,r.current_subscription_id,r.requested_plan_id,r.status,r.fee_amount_cents,r.fee_currency,r.initial_plan_amount_cents,r.initial_total_amount_cents,r.billing_day,r.billing_timezone,r.first_recurring_at,r.created_at,r.completed_at,p.name AS requested_plan_name,u.username FROM public.plan_change_requests r JOIN public.plans p ON p.id=r.requested_plan_id JOIN public.users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT 150"),
        database.query("SELECT c.id,c.owner_user_id,c.charge_type,c.status,c.amount_cents,c.currency,c.provider,c.provider_order_id,c.checkout_url,c.created_at,c.paid_at,c.related_occurrence_id,c.metadata,u.username FROM public.account_charges c JOIN public.users u ON u.id=c.owner_user_id ORDER BY c.created_at DESC LIMIT 200"),
        database.query("SELECT pay.id,pay.user_id,pay.subscription_id,pay.provider,pay.provider_payment_id,pay.provider_invoice_id,pay.provider_order_id,pay.amount_cents,pay.currency,pay.status,pay.due_at,pay.paid_at,pay.payment_confirmed_at,pay.created_at,pay.provider_receipt_url,u.username FROM public.payments pay JOIN public.users u ON u.id=pay.user_id ORDER BY pay.created_at DESC LIMIT 200"),
        database.query("SELECT e.id,e.owner_user_id,e.user_id,e.session_id,e.signal_fingerprint,e.review_status,e.signal_count,e.created_at,e.last_seen_at,e.context,u.username FROM public.account_session_events e LEFT JOIN public.users u ON u.id=e.owner_user_id WHERE e.event_type='concurrent_write_detected' ORDER BY e.last_seen_at DESC LIMIT 150"),
        database.query("SELECT o.id,o.owner_user_id,o.related_user_id,o.occurrence_number,o.occurrence_type,o.status,o.detected_at,o.resolved_at,o.review_note,o.context,u.username,c.id AS charge_id,c.status AS charge_status,c.amount_cents AS charge_amount_cents,c.currency AS charge_currency FROM public.account_occurrences o LEFT JOIN public.users u ON u.id=o.owner_user_id LEFT JOIN LATERAL (SELECT id,status,amount_cents,currency FROM public.account_charges WHERE related_occurrence_id=o.id AND charge_type='penalty' ORDER BY created_at DESC LIMIT 1) c ON TRUE ORDER BY o.detected_at DESC LIMIT 150"),
        database.query("SELECT id,owner_user_id,source_occurrence_id,restriction_type,state,CASE WHEN state='active' AND expires_at IS NOT NULL AND expires_at<=NOW() THEN 'expired' ELSE state END AS effective_state,applied_at,expires_at,lifted_at FROM public.account_access_restrictions ORDER BY applied_at DESC LIMIT 150"),
        database.query("SELECT id,policy_code,version,currency,enabled,policy_document_url,published_at,effective_at,created_at,updated_at FROM public.commercial_policies ORDER BY created_at DESC LIMIT 100"),
        database.query("SELECT config_key,stage_2_gap_seconds,stage_3_gap_seconds,stage_4_gap_seconds,policy_document_url,effective_at,approved_by,updated_at FROM public.commercial_enforcement_config WHERE config_key='default' LIMIT 1"),
        database.query("SELECT s.id AS session_id,s.user_id,u.username,u.account_type,s.created_at,s.last_seen_at,s.expires_at,m.owner_user_id AS family_owner_user_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id LEFT JOIN public.account_memberships m ON m.member_user_id=s.user_id AND m.status='active' WHERE s.revoked_at IS NULL AND s.expires_at>NOW() ORDER BY s.last_seen_at DESC NULLS LAST LIMIT 250")
      ]);
      return { shardId, subscriptions:subscriptions.rows, planChanges:changes.rows, charges:charges.rows, payments:payments.rows, signals:signals.rows, occurrences:occurrences.rows, restrictions:restrictions.rows, policies:policies.rows, enforcement:enforcement.rows[0]||null, sessions:sessions.rows };
    }));
    const all = key => shards.flatMap(shard => shard[key].map(row => ({...row,shardId:shard.shardId})));
    const sortDate = key => (a,b) => new Date(b[key]||0)-new Date(a[key]||0);
    return json({ok:true,owner:{username:auth.username,shardId:auth.shardId},
      subscriptions:all("subscriptions").sort(sortDate("current_period_start")),
      planChanges:all("planChanges").sort(sortDate("created_at")),
      charges:all("charges").sort(sortDate("created_at")),
      payments:all("payments").sort(sortDate("created_at")),
      signals:all("signals").sort(sortDate("last_seen_at")),
      occurrences:all("occurrences").sort(sortDate("detected_at")),
      restrictions:all("restrictions").sort(sortDate("applied_at")),
      policies:all("policies").sort(sortDate("created_at")),
      enforcement:shards.map(shard=>({shardId:shard.shardId,...(shard.enforcement||{})})),
      sessions:all("sessions").sort(sortDate("last_seen_at")), stripeCheckoutAvailable:Boolean(stripeCheckoutAvailable)
    },200,origin);
  }
  async function audit(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const result = await directoryPool.query("SELECT id,actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin,batch_id,created_at FROM public.platform_admin_audit ORDER BY created_at DESC LIMIT 200");
    return json({ ok: true, events: result.rows }, 200, origin);
  }

  return { status, bootstrap, mfaSetup, activateMfa, login, me, logout, identity, overview, contests, accounts, plans, areas, commercial, audit };
}
