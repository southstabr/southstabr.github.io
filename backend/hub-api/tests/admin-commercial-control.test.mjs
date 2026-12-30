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
  assert.match(ui, /data\.databases\.directory\?\.state === "connected"/);
  assert.match(ui, /data\.databases\.accounts\?\.\[name\.slice\(-1\)\]\?\.state === "connected"/);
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
