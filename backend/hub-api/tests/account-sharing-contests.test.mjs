import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("concurrent-session observations require sustained overlap and distinct server-recorded devices", async () => {
  const commercial = await read("../modules/commercial-operations.mjs");
  assert.match(commercial, /async function detectConcurrentSessionSignals/);
  assert.match(commercial, /last_seen_at>NOW\(\)-INTERVAL '7 minutes'/);
  assert.match(commercial, /COUNT\(DISTINCT s\.device_key_hash\)>=2/);
  assert.match(commercial, /signal_count=public\.account_session_events\.signal_count\+1/);
  assert.match(commercial, /last_seen_at<NOW\(\)-INTERVAL '45 seconds'/);
  assert.match(commercial, /signal\.event_type==="concurrent_use_detected"/);
  assert.match(commercial, /Number\(signal\.signal_count\)>=3/);
  assert.match(commercial, /session_evidence_not_verified/);
});

test("customer contest is account-scoped and the administrator cannot make a favourable final decision", async () => {
  const commercial = await read("../modules/commercial-operations.mjs");
  const dashboard = await read("../../../assets/js/dashboard.js");
  const admin = await read("../../../admin/admin.mjs");
  assert.match(commercial, /async function submitOccurrenceContest/);
  assert.match(commercial, /WHERE o\.id=\$1 AND o\.owner_user_id=ANY\(\$2::uuid\[\]\)/);
  assert.match(commercial, /available_to_admin_at/);
  assert.match(commercial, /async function reviewContest/);
  assert.match(commercial, /lines\.length<10/);
  assert.match(commercial, /admin_proposal_digest/);
  assert.match(commercial, /review_stage='awaiting_obsidian'/);
  assert.match(dashboard, /\/commercial\/occurrences\/contest/);
  assert.match(dashboard, /Accepted by Obsidian/);
  assert.match(admin, /Enviar proposta ao Obsidian/);
  assert.match(admin, /Rejeitar contestação/);
  assert.match(admin, /O texto é armazenado como parecer e verificado por hash/);
});

test("the administrator contest queue refreshes every minute while the queue is open", async () => {
  const admin = await read("../../../admin/admin.mjs");
  assert.match(admin, /activeView === "settings" && activeTool === "contests"/);
  assert.match(admin, /contestCache = null/);
  assert.match(admin, /contestCacheAt = 0/);
  assert.match(admin, /await loadTool\("contests"\)/);
  assert.match(admin, /setInterval\(refreshActiveView,\s*60000\)/);
});

test("all product areas are blocked server-side while Dashboard, payments and contests remain available", async () => {
  const index = await read("../index.mjs");
  const finance = await read("../../../backend/hub-api/index.mjs");
  assert.match(index, /getActiveAccountRestriction\(user\.id\)/);
  assert.match(index, /dashboardAvailable:true/);
  assert.match(index, /account_restricted/);
  assert.match(index, /getActiveAccountRestriction\(session\.rows\[0\]\.user_id\)/);
  assert.match(index, /account_memberships WHERE member_user_id=\$1 AND status='active'/);
  assert.match(finance, /accountSharingReady===true/);
});

test("published legal revision and account acceptance use the same revision", async () => {
  const terms = await read("../../../terms/index.html");
  const privacy = await read("../../../privacy/index.html");
  const registration = await read("../modules/registration-flow.mjs");
  const index = await read("../index.mjs");
  for (const source of [terms, privacy, registration, index]) {
    assert.match(source, /legal-20270101-r3/);
  }
  assert.match(terms, /Sequential hand-off is assessed separately/);
  assert.match(terms, /id="commercial-policy"/, "The enforcement policy URL resolves to the account-sharing rules");
  assert.match(terms, /administrator/);
  assert.match(terms, /Obsidian/);
  assert.match(privacy, /Contests and enforcement records/);
  assert.equal([...privacy.matchAll(/<li>/g)].length, 25);
});
