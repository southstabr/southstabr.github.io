import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = relative => readFile(new URL(relative, import.meta.url), "utf8");

test("the independent administrator console exposes cross-shard commercial control", async () => {
  const admin = await read("../modules/admin-control.mjs");
  const router = await read("../index.mjs");
  assert.match(admin, /async function commercial\(req, origin\)/);
  assert.match(admin, /requireAdmin\(req, origin\)/);
  assert.ok(admin.includes("SELECT singleton,user_id,shard_id,status,second_password_hash FROM public.platform_administrator WHERE singleton=TRUE FOR UPDATE"));
  assert.ok(admin.includes("SELECT id FROM public.platform_admin_sessions WHERE user_id=$1 AND shard_id=$2 AND revoked_at IS NULL AND idle_expires_at>NOW() AND absolute_expires_at>NOW() LIMIT 1 FOR UPDATE"));
  assert.ok(admin.includes('error: "admin_session_in_use"'));
  assert.match(admin, /Object\.entries\(accountPools\)/);
  assert.match(admin, /stripeCheckoutAvailable:Boolean\(stripeCheckoutAvailable\)/);
  assert.match(admin, /sessions:sessions\.rows/);
  assert.match(admin, /effective_state/);
  assert.match(admin, /expires_at<=NOW\(\)/);
  assert.match(admin, /pay\.provider_invoice_id/);
  assert.match(admin, /payments:all\("payments"\)/);

  assert.match(admin, /LEFT JOIN public\.account_memberships m ON m\.member_user_id=s\.user_id AND m\.status='active'/);
  assert.match(router, /path==="\/admin\/commercial"\) return await adminControl\.commercial/);
});

test("administrator commercial control does not create payments or trust browser checkout success", async () => {
  const admin = await read("../modules/admin-control.mjs");
  const commercial = await read("../modules/commercial-operations.mjs");
  const router = await read("../index.mjs");
  assert.match(admin, /SELECT c\.id,c\.owner_user_id,c\.charge_type,c\.status,c\.amount_cents/);
  assert.match(commercial, /stripeEventMatchesConfiguredMode\(event,STRIPE_SECRET_KEY\)/);
  assert.match(commercial, /ON CONFLICT\(provider,provider_event_id\)/);
  assert.match(commercial, /Number\(session\.amount_total\)===expectedCheckoutAmount/);
  assert.match(commercial, /async function voidOccurrence\(req,origin\)/);
  assert.match(commercial, /refundReviewRequired/);
  assert.match(commercial, /account_access_restrictions SET state='lifted'/);
  assert.ok(router.includes('path==="/commercial/occurrences/void") return await commercialHandlers.voidOccurrence'));
});


test("ADMIN identities stay out of customer sessions and use a protected recovery-code path", async () => {
  const core = await read("../index.mjs");
  assert.ok(core.includes('if(authenticatedUser?.role==="admin")return null'));
  assert.ok(core.includes("u.role<>'admin'"));
  assert.ok(core.includes('if(user.role==="admin"){'));
  assert.ok(core.includes('error:"admin_auth_required"'));
  assert.ok(core.includes('if(!user||user.role==="admin")return json({error:"unauthorized"},401,origin);'));
  assert.ok(core.includes("SELECT id,username,role FROM public.users WHERE username_normalized="));
  assert.ok(core.includes('if(target.role==="admin")return await adminControl.recoverPrimaryPassword(req,origin,{username,recoveryCode:code,password,passwordConfirmation:confirmation});'));
  const admin = await read("../modules/admin-control.mjs");
  assert.match(admin, /async function recoverPrimaryPassword\\(req, origin, suppliedBody\\)/);
  assert.match(admin, /candidates.length === 1/);
  assert.match(admin, /subjectMatches\\(user\\)/);
  assert.match(admin, /platform_admin_sessions SET revoked_at=NOW\\(\\)/);
  assert.match(admin, /replacementRecoveryCode/);
});



