import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = relative => readFile(new URL(relative, import.meta.url), "utf8");

test("the independent owner console exposes cross-shard commercial control", async () => {
  const admin = await read("../modules/admin-control.mjs");
  const router = await read("../index.mjs");
  const html = await read("../../../control/pagesdev/index.html");
  const ui = await read("../../../control/pagesdev/control.mjs");
  assert.match(admin, /async function commercial\(req, origin\)/);
  assert.match(admin, /requireOwner\(req, origin\)/);
  assert.match(admin, /SELECT singleton,user_id,shard_id,status FROM public\.platform_administrator WHERE singleton=TRUE FOR UPDATE/);
  assert.match(admin, /SELECT id FROM public\\.platform_admin_sessions WHERE user_id=\\$1 AND shard_id=\\$2 AND revoked_at IS NULL AND idle_expires_at>NOW\\(\\) AND absolute_expires_at>NOW\\(\\) LIMIT 1 FOR UPDATE/);
  assert.match(admin, /owner_session_in_use/);
  assert.match(admin, /Object\.entries\(accountPools\)/);
  assert.match(admin, /stripeCheckoutAvailable:Boolean\(stripeCheckoutAvailable\)/);
  assert.match(admin, /sessions:sessions\.rows/);
  assert.match(admin, /effective_state/);
  assert.match(admin, /expires_at<=NOW\(\)/);
  assert.match(admin, /pay\.provider_invoice_id/);
  assert.match(admin, /payments:all\("payments"\)/);

  assert.match(admin, /LEFT JOIN public\.account_memberships m ON m\.member_user_id=s\.user_id AND m\.status='active'/);
  assert.match(router, /path==="\/admin\/commercial"\) return await adminControl\.commercial/);
  assert.match(html, /data-page="commercial"/);
  assert.match(html, /id="commercial-signals"/);
  assert.match(html, /id="commercial-sessions"/);
  assert.match(html, /id="commercial-payments"/);
  assert.match(html, /id="commercial-enforcement-form"/);
  assert.match(ui, /request\("\/admin\/commercial"\)/);
  assert.match(ui, /isConnected\(data\.databases\.directory\)/);
  assert.match(ui, /isConnected\(data\.databases\.accounts\?\.\[name\.slice\(-1\)\]\)/);
  assert.match(ui, /data\.sessions/);
  assert.match(ui, /effective_state==="expired"/);
  assert.match(ui, /TEMPORARY RESTRICTION EXPIRED/);
  assert.match(ui, /data\.payments\.length/);
  assert.match(ui, /Open invoice/);
  assert.match(ui, /FAMILY GUEST \/ INDEPENDENT IDENTITY/);
  assert.match(ui, /\/commercial\/occurrences\/review/);
  assert.match(ui, /\/commercial\/penalties\/create/);
  assert.match(ui, /\/commercial\/policies\/publish/);
  assert.match(ui, /\/commercial\/enforcement\/config\/publish/);
});

test("owner commercial control does not create payments or trust browser checkout success", async () => {
  const admin = await read("../modules/admin-control.mjs");
  const commercial = await read("../modules/commercial-operations.mjs");
  const router = await read("../index.mjs");
  const ui = await read("../../../control/pagesdev/control.mjs");
  assert.match(admin, /SELECT c\.id,c\.owner_user_id,c\.charge_type,c\.status,c\.amount_cents/);
  assert.match(commercial, /stripeEventMatchesConfiguredMode\(event,STRIPE_SECRET_KEY\)/);
  assert.match(commercial, /ON CONFLICT\(provider,provider_event_id\)/);
  assert.match(commercial, /Number\(session\.amount_total\)===expectedCheckoutAmount/);
  assert.match(commercial, /async function voidOccurrence\(req,origin\)/);
  assert.match(commercial, /refundReviewRequired/);
  assert.match(commercial, /account_access_restrictions SET state='lifted'/);
  assert.ok(router.includes('path==="/commercial/occurrences/void") return await commercialHandlers.voidOccurrence'));
  assert.ok(ui.includes('"/commercial/occurrences/void"'));
});


test("administrator identities are excluded from customer sessions and all customer password recovery paths", async () => {
  const core = await read("../index.mjs");
  assert.match(core, /if\(authenticatedUser\?\.role==="admin"\)return null/);
  assert.match(core, /u\.role<>'admin'/);
  assert.match(core, /if\(user\.role==="admin"\)[\s\S]*?owner_auth_required/);
  assert.match(core, /if\(!user\|\|user\.role==="admin"\)return json\(\{error:"unauthorized"\}/);
  assert.match(core, /SELECT id,username,role FROM public\.users WHERE username_normalized=/);
  assert.match(core, /if\(!target\|\|target\.role==="admin"\)/);
});


test("administrator identities are excluded from customer sessions and all customer password recovery paths", async () => {
  const core = await read("../index.mjs");
  assert.match(core, /if\(authenticatedUser\?\.role==="admin"\)return null/);
  assert.match(core, /u\.role<>'admin'/);
  assert.match(core, /if\(user\.role==="admin"\)[\s\S]*?owner_auth_required/);
  assert.match(core, /if\(!user\|\|user\.role==="admin"\)return json\(\{error:"unauthorized"/);
  assert.match(core, /SELECT id,username,role FROM public\.users WHERE username_normalized=/);
  assert.match(core, /if\(!target\|\|target\.role==="admin"\)/);
});
