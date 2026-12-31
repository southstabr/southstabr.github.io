import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = relative => readFile(new URL(relative, import.meta.url), "utf8");

test("the existing ADMIN account routes to its dedicated dashboard without a second password", async () => {
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  const account = await read("../../../account/index.html");
  const register = await read("../../../register/index.html");
  assert.ok(auth.includes('navigate("/admin/", true)'));
  assert.ok(auth.includes('error.code === "owner_auth_required"'));
  assert.equal(auth.includes("adminSecondPasswordStep"), false);
  assert.equal(auth.includes("secondPassword"), false);
  assert.ok(account.includes("auth-app.mjs?v="));
  assert.ok(register.includes("auth-app.mjs?v="));
});

test("ADMIN bootstrap and sign-in verify the existing account password and one pinned identity", async () => {
  const backend = await read("../modules/admin-control.mjs");
  const index = await read("../index.mjs");
  assert.match(backend, /ownerSubjectId/);
  assert.match(backend, /subjectMatches\(candidate\)/);
  assert.match(backend, /passwordMatches\(password, candidate\.password_hash\)/);
  assert.doesNotMatch(backend, /secondPassword|second_password_hash/);
  assert.doesNotMatch(backend, /verifyTotp|mfaSetup|activateMfa|otpauth/);
  assert.match(index, /admin\/auth\/bootstrap/);
  assert.match(index, /admin\/auth\/login/);
  assert.match(index, /github-pages-same-origin-admin-session/);
  assert.equal(/role\s*[:=]\s*["']owner["']/i.test(backend), false);
});

test("the existing account login establishes a private ADMIN session before opening Control", async () => {
  const entry = await read("../../../admin/index.html");
  const ui = await read("../../../admin/admin.mjs");
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  const css = await read("../../../admin/admin.css");
  assert.match(entry, /name="robots" content="noindex,nofollow"/);
  assert.match(entry, /id="dashboard-layout"/);
  assert.equal(entry.includes('id="identity-form"'), false);
  assert.equal(entry.includes('id="second-form"'), false);
  assert.match(auth, /async function establishAdminSession/);
  assert.match(auth, /api\("\/admin\/auth\/status"\)/);
  assert.match(auth, /api\("\/admin\/auth\/bootstrap"/);
  assert.match(auth, /api\("\/admin\/auth\/login"/);
  assert.match(auth, /await establishAdminSession\(username, password\)/);
  assert.match(ui, /api\("\/admin\/auth\/me"\)/);
  assert.match(ui, /\/account\/\?mode=login&next=%2Fadmin%2F/);
  assert.doesNotMatch(auth + ui, /secondPassword|second-password|mfaSetup|verifyTotp/);
  assert.match(ui, /api\("\/admin\/contests\/review"/);
  assert.match(ui, /api\("\/commercial\/occurrences\/void"/);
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

test("the old Control implementation is not referenced by active customer or admin entry points", async () => {
  const auth = await read("../../../assets/js/auth/auth-app.mjs");
  const entry = await read("../../../admin/index.html");
  assert.equal(auth.includes("/control/"), false);
  assert.equal(entry.includes("/control/"), false);
});


test("register receives the shared page-journey arrival motion", async () => {
  const css = await read("../../../assets/css/essential/public-page-journey.css");
  const journeySmoke = await read("../../../tests/browser-smoke.mjs");
  const register = await read("../../../register/index.html");
  assert.ok(css.includes('html[data-page-journey-arrival="true"] body.access-page > .access-shell'));
  assert.ok(css.includes("animation: southstabr-folio-arrival 760ms"));
  assert.ok(css.includes("body.access-page > .access-shell"));
  assert.ok(register.includes("data-page-journey-arrival"));
  assert.ok(journeySmoke.includes('animationName==="southstabr-folio-arrival"'));
});
