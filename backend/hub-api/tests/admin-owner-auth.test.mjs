import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = relative => readFile(new URL(relative, import.meta.url), "utf8");

test("an account login routes the sole ADMIN identity to /admin/ without dropping the customer login context", async () => {
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  const account = await read("../../../account/index.html");
  const register = await read("../../../register/index.html");
  assert.ok(auth.includes('if (result.user.role === "admin")'));
  assert.ok(auth.includes('navigate("/admin/", true)'));
  assert.ok(auth.includes('error.code === "admin_auth_required"'));
  assert.ok(auth.includes('error.code === "owner_auth_required"'));
  assert.ok(auth.includes("adminSecondPasswordStep"));
  assert.ok(auth.includes('api("/admin/auth/status")'));
  assert.ok(auth.includes('api("/admin/auth/login"'));
  assert.ok(auth.includes("state.primaryPasswordRotationRequired"));
  assert.ok(auth.includes('setAuthMode("recover")'));
  assert.ok(auth.includes("recover()"));
  assert.ok(auth.includes("recoveryCodeConfirmation"));
  assert.ok(auth.includes("result.recoveryCode"));
  assert.ok(auth.includes('navigate("/dashboard/", true)'));
  assert.ok(auth.includes("redirectActiveAdminSession"));
  assert.ok(auth.includes('api("/admin/auth/me")'));
  assert.equal(auth.includes('navigate("/control/", true)'), false);
  assert.ok(account.includes("auth-app.mjs?v=20261231-admin-two-passwords-r11"));
  assert.ok(register.includes("auth-app.mjs?v=20261231-admin-two-passwords-r11"));
  const adminBranch = auth.slice(
    auth.indexOf('if (result.user.role === "admin")'),
    auth.indexOf("if (pendingInvitationCode)", auth.indexOf('if (result.user.role === "admin")'))
  );
  assert.equal(adminBranch.includes('api("/auth/logout"'), false);
});

test("the backend ADMIN identity uses two passwords and has no MFA enrollment or verification routes", async () => {
  const backend = await read("../modules/admin-control.mjs");
  const index = await read("../index.mjs");
  assert.match(backend, /second_password_hash/);
  assert.match(backend, /passwordHash\(secondPassword\)/);
  assert.match(backend, /credentials_verified_at/);
  assert.match(backend, /ownerSubjectId/);
  assert.doesNotMatch(backend, /function totp|verifyTotp|mfaSetup|activateMfa|mfa_verified_at/);
  assert.doesNotMatch(index, /admin\/auth\/mfa-setup|admin\/auth\/activate-mfa/);
  assert.match(index, /github-pages-same-origin-admin-session/);
  assert.match(index, /password_hash=\$2,password_changed_at=NOW\(\),updated_at=NOW\(\)/);
  assert.equal(/role\s*[:=]\s*["']owner["']/i.test(backend), false);
});

test("the Control entry point presents one ADMIN role and two server-verified passwords", async () => {
  const entry = await read("../../../admin/index.html");
  const ui = await read("../../../admin/admin.mjs");
  const css = await read("../../../admin/admin.css");
  assert.match(entry, /name="robots" content="noindex,nofollow"/);
  assert.match(entry, /Southstabr Control · Administração/);
  assert.match(entry, /IDENTIDADE ADMINISTRATIVA/);
  assert.match(entry, /id="identity-form"/);
  assert.match(entry, /id="second-form"/);
  assert.match(entry, /id="admin-extra"/);
  assert.match(entry, /href="\/account\//);
  assert.equal(entry.includes("Proprietário"), false);
  assert.match(ui, /api\("\/admin\/auth\/status"\)/);
  assert.match(ui, /state\.ownerIdentityReady/);
  assert.match(ui, /showPrimaryRecoveryLink/);
  assert.match(ui, /api\("\/admin\/auth\/bootstrap"/);
  assert.match(ui, /api\("\/admin\/auth\/login"/);
  assert.match(ui, /api\("\/admin\/auth\/me"\)/);
  assert.match(ui, /api\("\/admin\/contests\/review"/);
  assert.match(ui, /api\("\/commercial\/occurrences\/void"/);
  assert.match(ui, /api\("\/commercial\/occurrences\/review"/);
  assert.match(ui, /data-signal-decision/);
  assert.match(ui, /renderSignals\(data\.signals\)/);
  assert.doesNotMatch(ui, /signal_fingerprint|session_id|requestingSessionId/);
  assert.match(ui, /data-contest-decision/);
  assert.match(ui, /data-void-occurrence/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /\.review-card/);
  assert.equal(/(?:password|secret)\s*[:=]\s*["'][^"']{8,}/i.test(ui), false);
  assert.equal(ui.includes("localStorage"), false);
});

test("administrator review actions require a written reason and preserve paid-charge refund review", async () => {
  const ui = await read("../../../admin/admin.mjs");
  const commercial = await read("../modules/commercial-operations.mjs");
  assert.match(ui, /note\.length < 8/);
  assert.match(ui, /reason\.length < 8/);
  assert.match(ui, /result\.refundReviewRequired/);
  assert.match(commercial, /refundReviewRequired=true/);
  assert.match(commercial, /status='manual_review'/);
  assert.match(commercial, /Administrative cancellation/);
  assert.match(commercial, /status='cancelled'/);
});

test("the old Control implementation is no longer referenced by active customer or admin entry points", async () => {
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  const entry = await read("../../../admin/index.html");
  assert.equal(auth.includes("/control/"), false);
  assert.equal(entry.includes("/control/"), false);
});
