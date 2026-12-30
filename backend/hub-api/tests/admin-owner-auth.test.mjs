import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = relative => readFile(new URL(relative, import.meta.url), "utf8");

test("an account login repairs a missing DIRECTORY mapping before a persistent session is recorded", async () => {
  const core = await read("../index.mjs");
  const sync = await read("../modules/account-directory-sync.mjs");
  const mapperStart = core.indexOf("async function mapDirectorySession(");
  const mapperEnd = core.indexOf("async function commitDirectoryRegistration(", mapperStart);
  assert.ok(mapperStart >= 0 && mapperEnd > mapperStart, "The central session mapper must exist.");
  const mapper = core.slice(mapperStart, mapperEnd);
  const ensurePosition = mapper.indexOf("ensureAccountDirectoryMapping(userId,shardId)");
  const insertPosition = mapper.indexOf("INSERT INTO public.session_directory");
  assert.ok(ensurePosition >= 0, "Every session must repair or verify its central account route.");
  assert.ok(insertPosition > ensurePosition, "The session-directory insert must happen after the account mapping check.");
  assert.match(sync, /INSERT INTO public\.account_directory/);
  assert.match(sync, /SELECT shard_id FROM public\.shard_registry/);
  assert.match(sync, /current\.shard_id !== shardId/);
  assert.match(sync, /return "blocked";/);
  const statusGuard = mapper.indexOf('mapping.accountStatus!=="active"');
  assert.ok(statusGuard >= 0 && insertPosition > statusGuard, "Only active accounts can receive a persistent DIRECTORY session.");
  const sessionStart = core.indexOf("async function createPersistentSession(");
  const sessionEnd = core.indexOf("async function createPendingRegistrationSession(", sessionStart);
  assert.ok(sessionStart >= 0 && sessionEnd > sessionStart);
  assert.match(core.slice(sessionStart, sessionEnd), /await mapDirectorySession\(/);
});

test("the customer login page hides Control and keeps administrator sessions out of the customer dashboard", async () => {
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  assert.equal(auth.includes("Open Southstabr Control"), false);
  assert.match(auth, /if \\(result\\.user\\.role === "admin"\\)/);
  assert.match(auth, /api\\("\\/auth\\/logout", \\{ method: "POST" \\}\\)/);
  assert.match(auth, /navigate\\("\\/control\\/", true\\)/);
  assert.match(auth, /navigate\\("\\/dashboard\\/", true\\)/);
  assert.match(auth, /api\\("\\/admin\\/auth\\/me"\\)/);
});

test("Control binds only the one existing active ADMIN and requires MFA before granting an owner session", async () => {
  const admin = await read("../modules/admin-control.mjs");
  const router = await read("../index.mjs");
  const ui = await read("../../../control/pagesdev/control.mjs");
  assert.match(admin, /setupAvailable: !owner && candidates\.length === 1/);
  assert.match(admin, /matches\.length === 1 && allAdmins\.length === 1/);
  assert.match(admin, /candidate\.role === "admin" && candidate\.status === "active"/);
  assert.ok(admin.includes("VALUES(TRUE,$1,$2,'pending_mfa')"));
  assert.match(admin, /verifyTotp\(secret, body\.code\)/);
  assert.match(admin, /mfa\.rows\[0\]\?\.enabled_at/);
  assert.match(admin, /a\.status='active'/);
  assert.match(admin, /Secure; HttpOnly; SameSite=None; Partitioned/);
  assert.match(ui, /if \(data\.ownerConfigured\)/);
  assert.match(ui, /if \(data\.ownerPendingMfa\)/);
  assert.match(ui, /if \(data\.setupAvailable\)/);
  assert.ok(router.includes('path==="/admin/auth/bootstrap"'));
  assert.ok(router.includes('path==="/admin/auth/activate-mfa"'));
  assert.ok(router.includes('path==="/admin/auth/login"'));
});

test("the public Control entry point forwards to its private owner interface", async () => {
  const entry = await read("../../../control/index.html");
  const ui = await read("../../../control/pagesdev/index.html");
  assert.match(entry, /window\.location\.replace\("\/control\/pagesdev\/"\)/);
  assert.match(ui, /Southstabr Control/);
  assert.match(ui, /noindex,follow|noindex,nofollow/);
});
