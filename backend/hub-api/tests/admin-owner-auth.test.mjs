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

test("the customer account sends the ADMIN identity to the new /admin/ route without dropping its primary session", async () => {
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  assert.ok(auth.includes('if (result.user.role === "admin")'));
  assert.ok(auth.includes('navigate("/admin/", true)'));
  assert.ok(auth.includes('error.code === "owner_auth_required"'));
  assert.ok(auth.includes("ownerSecondPasswordStep"));
  assert.ok(auth.includes("state.primaryPasswordRotationRequired"));
  assert.ok(auth.includes('setAuthMode("recover")'));
  assert.ok(auth.includes("recover()"));
  assert.ok(auth.includes("recoveryCodeConfirmation"));
  assert.ok(auth.includes("result.recoveryCode"));
  assert.ok(auth.includes('navigate("/dashboard/", true)'));
  assert.equal(auth.includes('navigate("/control/", true)'), false);
  const ownerBranch = auth.slice(auth.indexOf('if (result.user.role === "admin")'), auth.indexOf('if (pendingInvitationCode)', auth.indexOf('if (result.user.role === "admin")')));
  assert.equal(ownerBranch.includes('api("/auth/logout"'), false);
});

test("the replacement admin entry point is private, responsive and does not embed credentials", async () => {
  const entry = await read("../../../admin/index.html");
  const ui = await read("../../../admin/admin.mjs");
  const css = await read("../../../admin/admin.css");
  assert.match(entry, /name="robots" content="noindex,nofollow"/);
  assert.match(entry, /id="identity-form"/);
  assert.match(entry, /id="second-form"/);
  assert.match(entry, /id="owner-extra"/);
  assert.match(ui, /api\("\/admin\/auth\/status"\)/);
  assert.match(ui, /state.ownerIdentityReady/);
  assert.match(ui, /showPrimaryRecoveryLink/);
  assert.match(ui, /api\("\/admin\/auth\/bootstrap"/);
  assert.match(ui, /api\("\/admin\/auth\/login"/);
  assert.match(ui, /api\("\/admin\/auth\/me"\)/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.equal(/(?:password|secret)\s*[:=]\s*["'][^"']{8,}/i.test(ui), false);
  assert.equal(ui.includes("localStorage"), false);
});

test("the old Control implementation is no longer referenced by the active customer or admin entry points", async () => {
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  const entry = await read("../../../admin/index.html");
  assert.equal(auth.includes("/control/"), false);
  assert.equal(entry.includes("/control/"), false);
});
