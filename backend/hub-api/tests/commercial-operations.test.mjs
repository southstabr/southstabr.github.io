import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildConcurrencySignal, progressiveOccurrenceAction, observeConcurrentSessions } from "../modules/commercial-operations.mjs";

test("concurrent signal requires two distinct hashed devices",()=>{
 assert.equal(buildConcurrencySignal([{id:"a",device_key_hash:"one"}]),null);
 assert.equal(buildConcurrencySignal([{id:"a",device_key_hash:"one"},{id:"b",device_key_hash:"one"}]),null);
});
test("concurrent signal is deterministic and stores no raw device details",()=>{
 const rows=[{id:"a",device_key_hash:"hash-a"},{id:"b",device_key_hash:"hash-b"},{id:"c",device_key_hash:"hash-a"}];
 const signal=buildConcurrencySignal(rows),reversed=buildConcurrencySignal([...rows].reverse());
 assert.equal(signal.fingerprint,reversed.fingerprint);assert.equal(signal.deviceCount,2);
 assert.deepEqual(signal.deviceHashes,["hash-a","hash-b"]);assert.equal(signal.sessionIds.length,3);
 assert.match(signal.fingerprint,/^[a-f0-9]{64}$/);
});
test("three progressive warnings precede manual penalty review",()=>{
 assert.deepEqual(progressiveOccurrenceAction(1),{kind:"warning",level:1});
 assert.deepEqual(progressiveOccurrenceAction(2),{kind:"warning",level:2});
 assert.deepEqual(progressiveOccurrenceAction(3),{kind:"warning",level:3});
 assert.deepEqual(progressiveOccurrenceAction(4),{kind:"penalty_review",level:null});
 assert.deepEqual(progressiveOccurrenceAction(8),{kind:"penalty_review",level:null});
});
test("fee and penalty charging is gated by published effective policies",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 assert.match(source,/policy_code='plan_change_fee' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW\(\)/);
 assert.match(source,/policy_code='simultaneous_use_penalty' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW\(\)/);
 assert.match(source,/STRIPE_SECRET_KEY/);assert.match(source,/Idempotency-Key/);
 assert.match(source,/ON CONFLICT\(provider,provider_event_id\)/);
 assert.match(source,/session\.metadata\?\.charge_id===charge\.id/);
 assert.match(source,/Number\(session\.amount_total\)===Number\(charge\.amount_cents\)/);
});
test("plan administration is role-gated and protects active entitlement structures",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 assert.match(source,/async function savePlan/);
 assert.match(source,/supportedTiers/);
 assert.match(source,/billingInterval/);
 assert.match(source,/plan_has_active_memberships/);
 assert.match(source,/return user\.role === "admin"/);
});
test("charge routing exists before Stripe can emit a payment webhook",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 const start=source.indexOf("async function createChargeCheckout");
 const end=source.indexOf("async function overview",start);
 const body=source.slice(start,end);
 assert.ok(body.indexOf("await routeCharge(charge, shardId)")>=0);
 assert.ok(body.indexOf("await routeCharge(charge, shardId)")<body.indexOf("await stripeCheckout("));
});
test("concurrency review signals are deduplicated per owner and UTC day",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 const observer=source.slice(source.indexOf("export async function observeConcurrentSessions"));
 assert.match(observer,/signalWindow=now\.toISOString\(\)\.slice\(0,10\)/);
 assert.match(observer,/signalFingerprint=hash\(user\.id\+"\|"\+signal\.fingerprint\+"\|"\+signalWindow\)/);
 assert.match(observer,/ON CONFLICT\(owner_user_id,signal_fingerprint\)/);
});
test("family members sharing a device set keep separate concurrency review fingerprints",async()=>{
 const fingerprints=[];
 const makePool=()=>({
  async query(sql,params=[]){
   if(sql.startsWith("UPDATE public.sessions"))return {rows:[{device_key_hash:"device-a"}],rowCount:1};
   if(sql.startsWith("SELECT id,device_key_hash FROM public.sessions"))return {rows:[
    {id:"session-a",device_key_hash:"device-a"},
    {id:"session-b",device_key_hash:"device-b"}
   ],rowCount:2};
   if(sql.startsWith("SELECT owner_user_id FROM public.account_memberships"))return {rows:[{owner_user_id:"family-owner"}],rowCount:1};
   if(sql.startsWith("INSERT INTO public.account_session_events")){
    fingerprints.push(params[5]);
    return {rows:[{id:"event",review_status:"pending",signal_count:1}],rowCount:1};
   }
   throw new Error("Unexpected query in concurrency fingerprint test: "+sql);
  }
 });
 const now=new Date("2026-12-30T12:00:00.000Z");
 await observeConcurrentSessions({pool:makePool(),user:{id:"family-guest-one"},sessionId:"session-a",now});
 await observeConcurrentSessions({pool:makePool(),user:{id:"family-guest-two"},sessionId:"session-a",now});
 await observeConcurrentSessions({pool:makePool(),user:{id:"family-guest-one"},sessionId:"session-b",now});
 assert.equal(fingerprints.length,3);
 assert.notEqual(fingerprints[0],fingerprints[1],"Different family profiles must not share one review signal");
 assert.equal(fingerprints[0],fingerprints[2],"The same profile and device set remain deduplicated within the UTC day");
});
test("progressive warnings and penalty review are counted per family member profile",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 const start=source.indexOf("async function reviewOccurrence");
 const end=source.indexOf("async function createPenaltyCheckout",start);
 const review=source.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(review,/SELECT count\(\)::int AS total FROM public\.account_occurrences WHERE owner_user_id=\$1 AND related_user_id=\$2 AND status<>\'void\'/);
 assert.match(review,/\[signal\.owner_user_id,signal\.user_id\]/);
});
test("overlapping devices are security signals and not an automatic charge",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 const observer=source.slice(source.indexOf("export async function observeConcurrentSessions"));
 assert.match(observer,/confidence:"signal_only"/);
 assert.match(observer,/does not prove profile sharing/);
 assert.doesNotMatch(observer,/INSERT INTO public\.account_charges/);
 assert.match(source,/return user\.role === "admin"/);
 assert.match(source,/signal\.review_status!=="pending"/);
});

test("cross-shard administration mirrors policy and plan writes and routes reviews to their source shard",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 assert.match(source,/Object\.entries\(accountPools\)/);
 assert.match(source,/targetPool\.query\(/);
 assert.match(source,/targetPool\.connect\(/);
 assert.match(source,/createChargeCheckout\(charge,\{occurrence_id:responseBody\.occurrence\.id\},targetPool,targetShardId\)/);
 assert.match(source,/INSERT INTO public\.plan_feature_values/);
 assert.match(source,/family\.extra_guest_accounts/);
 assert.match(source,/legalApprovalConfirmed!==true/);
 assert.match(source,/async function createPenaltyCheckout/);
 assert.match(source,/stripeEventMatchesConfiguredMode\(event,STRIPE_SECRET_KEY\)/);
});
test("administrator overview exposes pending review and penalty queues for each shard",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 assert.match(source,/adminQueue: user\.role === "admin" && accountPools/);
 assert.match(source,/penaltyReviews:/);
 assert.match(source,/WHERE e\.event_type='concurrent_use_detected' AND e\.review_status='pending'/);
 const dashboard=await readFile(new URL("../../../assets/js/dashboard.js",import.meta.url),"utf8");
 assert.match(dashboard,/data\.adminQueue\|\|\{signals:\[\],penaltyReviews:\[\],policies:\[\]\}/);
 assert.match(dashboard,/shardId:occurrence\.shardId/);
});

test("remote-shard administrator reviews retain verifiable actor context without invalid cross-database foreign keys",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 assert.match(source,/const reviewerId=targetShardId===currentShardId\(\)\?user\.id:null/);
 assert.match(source,/reviewActor:\{adminShardId:currentShardId\(\),adminUserId:user\.id\}/);
 assert.match(source,/!occurrence\.reviewed_by&&!occurrence\.context\?\.reviewActor\?\.adminUserId/);
});

test("failed penalty checkout retries the same charge and keeps its Stripe idempotency identity",async()=>{
 const source=await readFile(new URL("../modules/commercial-operations.mjs",import.meta.url),"utf8");
 assert.match(source,/else if\(prior&&prior\.status==="failed"\)/);
 assert.match(source,/UPDATE public\.account_charges SET status='draft',updated_at=NOW\(\) WHERE id=\$1 AND status='failed' RETURNING id/);
 assert.match(source,/southstabr-charge-" \+ charge\.id/);
 assert.doesNotMatch(source,/prior&&prior\.status==="failed"[\s\S]{0,500}randomUUID\(\),chargeId=randomUUID\(\)/);
});
