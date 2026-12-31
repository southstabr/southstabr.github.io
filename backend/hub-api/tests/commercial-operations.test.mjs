import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildConcurrencySignal,
  progressiveOccurrenceAction
} from "../modules/commercial-operations.mjs";
import {
  calculateFirstRecurringDate,
  calculatePlanChangeAmounts
} from "../modules/commercial-rules.mjs";

const read = relative => readFile(new URL(relative, import.meta.url), "utf8");

test("plan-change fee uses the destination monthly plan and exact integer cents", () => {
  assert.deepEqual(calculatePlanChangeAmounts(1500), {
    monthlyPriceCents: 1500, feeAmountCents: 750, initialTotalCents: 2250
  });
  assert.deepEqual(calculatePlanChangeAmounts(2500), {
    monthlyPriceCents: 2500, feeAmountCents: 1250, initialTotalCents: 3750
  });
  assert.deepEqual(calculatePlanChangeAmounts(4000), {
    monthlyPriceCents: 4000, feeAmountCents: 2000, initialTotalCents: 6000
  });
  assert.throws(() => calculatePlanChangeAmounts(0), RangeError);
  assert.throws(() => calculatePlanChangeAmounts(12.5), RangeError);
});

test("first recurring date skips two calendar months in the selected timezone", () => {
  assert.equal(calculateFirstRecurringDate("2025-01-10T15:00:00.000Z", 28, "America/Fortaleza"), "2025-03-28T15:00:00.000Z");
});

test("billing day is clamped to the last existing day of the destination month", () => {
  assert.equal(calculateFirstRecurringDate("2025-12-31T15:00:00.000Z", 31, "America/Fortaleza"), "2026-02-28T15:00:00.000Z");
});

test("leap-year February supports the 29th billing day", () => {
  assert.equal(calculateFirstRecurringDate("2023-12-31T15:00:00.000Z", 31, "America/Fortaleza"), "2024-02-29T15:00:00.000Z");
});

test("invalid billing day and timezone are rejected", () => {
  assert.throws(() => calculateFirstRecurringDate("2025-01-10T00:00:00Z", 0, "America/Fortaleza"), RangeError);
  assert.throws(() => calculateFirstRecurringDate("2025-01-10T00:00:00Z", 12, "Not/A_Timezone"), RangeError);
});

test("a write conflict requires two distinct active sessions and distinct operations", () => {
  const valid = {
    userId: "account-1",
    activeSessionId: "00000000-0000-4000-8000-000000000001",
    requestingSessionId: "00000000-0000-4000-8000-000000000002",
    activeOperationId: "operation-00000000000001",
    operationId: "operation-00000000000002"
  };
  const signal = buildConcurrencySignal(valid);
  assert.ok(signal);
  assert.match(signal.fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(signal.sessionIds.length, 2);
  assert.equal(signal.operationIds.length, 2);
  assert.equal(buildConcurrencySignal({...valid, requestingSessionId:valid.activeSessionId}), null);
  assert.equal(buildConcurrencySignal({...valid, operationId:valid.activeOperationId}), null);
  assert.equal(buildConcurrencySignal({...valid, activeOperationId:""}), null);
});

test("progressive stages match the four requested actions", () => {
  assert.deepEqual(progressiveOccurrenceAction(1), {kind:"warning",level:1});
  assert.deepEqual(progressiveOccurrenceAction(2), {kind:"warning",level:2});
  assert.deepEqual(progressiveOccurrenceAction(3), {kind:"warning",level:3});
  assert.deepEqual(progressiveOccurrenceAction(4), {kind:"penalty",level:4});
  assert.deepEqual(progressiveOccurrenceAction(9), {kind:"penalty",level:4});
});

test("authenticated devices no longer create an automatic occurrence", async () => {
  const source = await read("../index.mjs");
  assert.doesNotMatch(source, /observeConcurrentSessions/);
  assert.match(source, /concurrent_write_detected/);
  assert.match(source, /X-Southstabr-Timestamp|x-southstabr-timestamp/);
  assert.match(source, /X-Southstabr-Signature|x-southstabr-signature/);
  assert.match(source, /activeSessionId/);
  assert.match(source, /requestingSessionId/);
});

test("plan changes price the destination plan and persist a five-month cooldown", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  assert.match(source, /calculatePlanChangeAmounts\(target\.price_cents\)/);
  assert.match(source, /completed_at>NOW\(\)-INTERVAL '5 months'/);
  assert.match(source, /billing_day,billing_timezone,initial_plan_amount_cents,initial_total_amount_cents/);
  assert.match(source, /checkoutAmountCents:amounts\.initialTotalCents/);
  assert.match(source, /await routeCharge\(charge, shardId\)/);
});

test("plan-change webhook validates the full amount and records separate charge components", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  assert.match(source, /checkoutTotalAmountCents/);
  assert.match(source, /initial_total_amount_cents/);
  assert.match(source, /Number\(session\.amount_total\)===expectedTotal/);
  assert.match(source, /INSERT INTO public\.payments\(user_id,subscription_id,provider,provider_payment_id,amount_cents/);
  assert.match(source, /UPDATE public\.subscriptions SET plan_id=.*next_billing_at/s);
  assert.match(source, /firstRecurringAt=calculateFirstRecurringDate/);
  assert.match(source, /Number\(event\.created\)>0&&Number\.isSafeInteger\(Number\(event\.created\)\)/);
  assert.match(source, /stripe_event_timestamp_invalid/);
});

test("penalties use the current monthly subscription and do not automatically restrict access", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  const start = source.indexOf("async function createPenaltyCheckout");
  const end = source.indexOf("async function acknowledgeWarning", start);
  const block = source.slice(start, end);
  assert.match(block, /SELECT s\.id,s\.plan_id,s\.price_cents,s\.currency/);
  assert.match(block, /activePlan\.price_cents/);
  assert.doesNotMatch(block, /policy\.amount_cents/);
  assert.doesNotMatch(block, /INSERT INTO public\\.account_access_restrictions/);
  assert.match(block, /recordCommercialAudit/);
});

test("progression only accepts distinct reviewed database write conflicts, approved intervals and staged effects", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  const start = source.indexOf("async function reviewOccurrence");
  const end = source.indexOf("async function createPenaltyCheckout", start);
  const block = source.slice(start, end);
  assert.match(block, /event_type='concurrent_write_detected'/);
  assert.match(block, /commercial_enforcement_config/);
  assert.match(block, /stage_\"\+n\+\"_gap_seconds/);
  assert.match(block, /progression_interval_not_elapsed/);
  assert.doesNotMatch(block, /temporary_24h|NOW\(\)\+INTERVAL '24 hours'/);
  assert.doesNotMatch(block, /UPDATE public\.sessions SET revoked_at=NOW\(\)|DELETE FROM public\.finance_access_tokens WHERE session_id|session_revoked/);
  assert.doesNotMatch(block, /INSERT INTO public\.account_access_restrictions/);
  assert.match(block, /penalty_pending/);
  assert.match(block, /automaticAccessRestrictionApplied:false/);
  assert.match(block, /automaticSessionRevocation:false/);
  assert.match(block, /recordCommercialAudit/);
});

test("contest and enforcement controls are exposed as server-side routes", async () => {
  const source = await read("../index.mjs");
  assert.match(source, /\/commercial\/occurrences\/contest/);
  assert.match(source, /\/commercial\/occurrences\/review/);
  assert.match(source, /\/commercial\/contests\/review/);
  assert.match(source, /\/commercial\/enforcement\/config\/publish/);
  const operations = await read("../modules/commercial-operations.mjs");
  assert.match(operations, /async function submitOccurrenceContest/);
  assert.match(operations, /async function reviewContest/);
  assert.match(operations, /async function reviewOccurrence/);
  assert.match(operations, /async function publishEnforcementConfig/);
});

test("module restrictions retain dashboard access and are checked by the Core API", async () => {
  const source = await read("../index.mjs");
  assert.match(source, /getActiveAccountRestriction/);
  assert.match(source, /dashboardAvailable:true/);
  assert.match(source, /account_restricted/);
  assert.match(source, /path==="\/access\/check"/);
  assert.match(source, /path==="\/finance\/token\/verify"/);
});

test("commercial policies require a published effective document and explicit legal confirmation", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  assert.match(source, /legalApprovalConfirmed!==true/);
  assert.match(source, /published_at IS NOT NULL AND effective_at<=NOW\(\)/);
  assert.match(source, /amount_basis:"active_or_destination_plan_monthly_price"/);
});

test("independent charge webhooks are idempotent and verify provider totals", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  assert.match(source, /ON CONFLICT\(provider,provider_event_id\)/);
  assert.match(source, /session\.metadata\?\.charge_id===charge\.id/);
  assert.match(source, /Number\(session\.amount_total\)===expectedCheckoutAmount/);
  assert.match(source, /stripeEventMatchesConfiguredMode\(event,STRIPE_SECRET_KEY\)/);
});

test("the migration adds billing, access restriction, contest and verified write evidence schema", async () => {
  const migration = await read("../migrations/2026_12_30_001_commercial_enforcement.sql");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS billing_day/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.account_access_restrictions/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.account_occurrence_contests/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.commercial_enforcement_config/);
  assert.match(migration, /concurrent_write_detected/);
  assert.match(migration, /schema_migrations/);
});

test("cross-shard plan and policy administration remains mirrored", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  assert.match(source, /Object\.entries\(accountPools\)/);
  assert.match(source, /targetPool\.connect\(/);
  assert.match(source, /INSERT INTO public\.plan_feature_values/);
  assert.match(source, /family\.extra_guest_accounts/);
  assert.match(source, /DELETE FROM public\.plan_area_entitlements WHERE plan_id=\$1/);
  assert.match(source, /INSERT INTO public\.plan_area_entitlements/);
  assert.match(source, /const targets=accountPools\?Object\.entries\(accountPools\)/);
  assert.match(source, /for\(const \[shardId,database\] of targets\)/);
  assert.match(source, /plan_area_entitlements/);
});

test("family ownership remains isolated and staged enforcement follows independently confirmed occurrences", async () => {
  const source = await read("../index.mjs");
  const commercial = await read("../modules/commercial-operations.mjs");
  assert.match(source, /WHERE owner_user_id=COALESCE\(\(SELECT owner_user_id FROM public\.account_memberships WHERE member_user_id=\$1 AND status='active' LIMIT 1\),\$1\)/);
  assert.match(source, /SELECT owner_user_id FROM public\.account_memberships WHERE member_user_id=\$1 AND status='active'/);
  assert.match(source, /if\(membership\.rowCount\)return json\(\{ok:true,recorded:false,reason:"family_guest_identity_independent"\}/);
  assert.match(source, /const accountOwnerId=body\.userId/);
  assert.match(source, /VALUES\(\$1,\$2,\$3,'concurrent_write_detected'/);
  assert.match(commercial, /WHERE o\.owner_user_id=\$1 AND o\.related_user_id=\$2/);
  const reviewStart = commercial.indexOf("async function reviewOccurrence");
  const reviewEnd = commercial.indexOf("async function createPenaltyCheckout", reviewStart);
  const review = commercial.slice(reviewStart, reviewEnd);
  assert.match(review, /VALUES\(\$1,\$2,\$3,'penalty_created'/);
  assert.doesNotMatch(review, /temporary_24h|session_revoked|INSERT INTO public\.account_access_restrictions/);
  assert.doesNotMatch(review, /UPDATE public\.sessions SET revoked_at=NOW\(\)|DELETE FROM public\.finance_access_tokens/);
  assert.match(review, /signal\.session_id/);
  assert.match(review, /automaticAccessRestrictionApplied:false/);
  assert.match(review, /automaticSessionRevocation:false/);
});

test("plan-change charge records the full initial payment and exposes its breakdown and next billing date", async () => {
  const commercial = await read("../modules/commercial-operations.mjs");
  const dashboard = await read("../../../assets/js/dashboard.js");
  assert.match(commercial, /\[user\.id,order,\"plan-change:\"\+savedReq\.rows\[0\]\.id,amounts\.initialTotalCents,target\.currency/);
  assert.match(commercial, /Number\(charge\.amount_cents\)===expectedTotal/);
  assert.match(commercial, /Number\(current\.metadata\?\.feeAmountCents\)===fee/);
  assert.match(commercial, /let checkoutExpired=!sessionId/);
  assert.match(dashboard, /result\.checkoutExpired===false/);
  assert.match(dashboard, /Plan change payment/);
  assert.match(dashboard, /commercialMoney\(planAmount,charge\.currency\)/);
  assert.match(dashboard, /commercialMoney\(feeAmount,charge\.currency\)/);
  assert.match(dashboard, /commercialMoney\(totalAmount,charge\.currency\)/);
  assert.match(dashboard, /Next billing date/);
  assert.match(dashboard, /subscription\.next_billing_at/);
  assert.match(dashboard, /\[\"awaiting_payment\",\"failed\"\]\.includes\(charge\.status\)/);
  assert.match(dashboard, /charge\.metadata\?\.contestOutcome!==\"accepted\"/);
});

test("penalty checkout retries use a new idempotency attempt and ignore stale webhooks", async () => {
  const commercial = await read("../modules/commercial-operations.mjs");
  assert.match(commercial, /checkoutAttempt/);
  assert.match(commercial, /checkout_attempt/);
  assert.match(commercial, /southstabr-charge-\" \+ charge\.id \+ \"-\" \+ checkoutAttempt/);
  assert.match(commercial, /status IN \('failed','cancelled'\)/);
  assert.match(commercial, /checkout_session_id=NULL/);
  assert.match(commercial, /stale_checkout_attempt/);
  assert.match(commercial, /eventAttempt===expectedAttempt/);
  assert.match(commercial, /currentAttempt!==eventAttempt/);
  assert.match(commercial, /Number\(prior\.amount_cents\)!==Number\(prior\.metadata\?\.monthlyPlanPriceCents\)/);
});

test("customers can retry only an existing unresolved penalty through the dashboard", async () => {
  const source = await read("../index.mjs");
  const commercial = await read("../modules/commercial-operations.mjs");
  const dashboard = await read("../../../assets/js/dashboard.js");
  assert.match(source, /path===\"\/commercial\/penalties\/retry\"/);
  assert.match(commercial, /async function retryPenaltyCheckout/);
  assert.match(commercial, /WHERE id=\$1 AND owner_user_id=\$2 AND charge_type='penalty'/);
  assert.match(commercial, /status IN \('failed','cancelled'\)/);
  assert.match(commercial, /occurrenceResult\.rows\[0\]\.status!==\"penalty_pending\"/);
  assert.match(commercial, /policy\.version!==current\.metadata\?\.policyVersion/);
  assert.match(commercial, /policy\.policy_document_url!==current\.metadata\?\.policyDocumentUrl/);
  assert.match(commercial, /retryPenaltyCheckout,acknowledgeWarning/);
  assert.match(dashboard, /Retry secure payment/);
  assert.match(dashboard, /commercialPost\(\"\/commercial\/penalties\/retry\"/);
});


test("Stripe refunds are verified, routed to the originating shard, and recorded for review", async () => {
  const commercial = await read("../modules/commercial-operations.mjs");
  const paymentFlow = await read("../modules/payment-flow.mjs");
  assert.match(commercial, /async function handleChargeRefundWebhook/);
  assert.match(commercial, /Stripe API credentials are required to reconcile refund events/);
  assert.match(commercial, /event\?\.type===\"charge\.refunded\"/);
  assert.match(commercial, /account_charge_directory WHERE provider='stripe' AND charge_id=\$1/);
  assert.match(commercial, /paymentIntent\.metadata\?\.charge_id/);
  assert.match(commercial, /FROM public\.payments WHERE provider='stripe' AND provider_transaction_id=\$1/);
  assert.match(commercial, /fullyRefunded\?\"refunded\":\"disputed\"/);
  assert.match(commercial, /refundStatusesVerified&&paymentIntent\.status/);
  assert.match(commercial, /processing_status='manual_review'/);
  assert.match(paymentFlow, /\"charge\.refunded\"/);
});



test("Plan Control reads the existing payment ledger and renders historical plan changes without new financial entries", async () => {
  const commercial = await read("../modules/commercial-operations.mjs");
  const dashboard = await read("../../../assets/js/dashboard.js");
  assert.match(commercial, /FROM public\.payments WHERE user_id=\$1 ORDER BY COALESCE\(payment_confirmed_at,paid_at,created_at\)/);
  assert.match(commercial, /payments:payments\.rows/);
  assert.match(commercial, /FROM public\.plan_change_requests/);
  assert.match(dashboard, /commercial-payments/);
  assert.match(dashboard, /commercial-plan-history/);
  assert.match(dashboard, /Automatic recurring collection is not currently configured/);
});

test("enforcement progression does not automatically restrict accounts or revoke sessions; admin cancellation lifts legacy restrictions", async () => {
  const commercial = await read("../modules/commercial-operations.mjs");
  const index = await read("../index.mjs");
  const start = commercial.indexOf("async function reviewOccurrence");
  const end = commercial.indexOf("async function createPenaltyCheckout", start);
  const review = commercial.slice(start, end);
  assert.doesNotMatch(review, /temporary_24h|penalty_pending.*account_access_restrictions/);
  assert.doesNotMatch(review, /INSERT INTO public\.account_access_restrictions/);
  assert.doesNotMatch(review, /UPDATE public\.sessions SET revoked_at=NOW\(\)/);
  assert.match(commercial, /SET state='lifted',lifted_at=NOW\(\) WHERE source_occurrence_id=\$1 AND state='active'/);
  assert.match(commercial, /SET state='lifted',lifted_at=NOW\(\) WHERE source_occurrence_id=\$1 AND restriction_type='penalty_pending'/);
  assert.match(index, /getActiveAccountRestriction/);
});

test("signed write-conflict requests accept real millisecond timestamps and reject control characters", async () => {
  const index = await read("../index.mjs");
  assert.ok(index.includes("if(!/^\\d{13}$/.test(timestamp)"));
  assert.ok(index.includes("!/[\\u0000-\\u001f]/.test(value)"));
  assert.ok(!index.includes("if(!/^\\\\d{13}$/.test(timestamp)"));
});


test("commercial Stripe event claims reject concurrent duplicates and reclaim only stale or failed deliveries", async () => {
  const source = await read("../modules/commercial-operations.mjs");
  assert.ok(source.includes("public.account_charge_events.processing_status='failed' OR (public.account_charge_events.processing_status='received' AND public.account_charge_events.received_at < NOW()-INTERVAL '15 minutes')"));
  assert.ok(source.includes("public.account_charge_events.payload_sha256=EXCLUDED.payload_sha256"));
  assert.equal(source.includes("public.account_charge_events.processing_status IN ('received','failed')"), false);
});