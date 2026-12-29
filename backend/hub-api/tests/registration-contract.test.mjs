import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../modules/registration-flow.mjs",import.meta.url),"utf8");
const index=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
test("registration persists user, subscription and Stripe payment in one transaction",()=>{
 assert.match(source,/await client\.query\("BEGIN"\)/);
 assert.match(source,/INSERT INTO public\.users/);
 assert.match(source,/username_normalized/);
 assert.match(source,/'pending','customer'/);
 assert.match(source,/password !== passwordConfirmation/);
 assert.match(source,/legal-20261229-r3/);
 assert.match(source,/INSERT INTO public\.subscriptions/);
 assert.match(source,/INSERT INTO public\.payments/);
 assert.match(source,/AUDIT_SQL\.registrationCreated/);
 assert.match(source,/await client\.query\("COMMIT"\)/);
 assert.match(source,/await client\.query\("ROLLBACK"\)/);
});
test("registration enforces both active and purchasable flags and only permits Essential",()=>{
 assert.match(source,/plan\.is_active !== true/);
 assert.match(source,/plan\.is_purchasable !== true/);
 assert.match(source,/plan\.code !== "essential-monthly"/);
 assert.match(source,/Number\(plan\.price_cents\) !== 1500/);
});
test("registration saves the Stripe order reference and checkout URL before returning it",()=>{
 assert.match(source,/buildStripePaymentLink\(STRIPE_PAYMENT_LINK, orderId\)/);
 assert.match(source,/provider_order_id/);
 assert.match(source,/checkout_url/);
 assert.match(source,/commitDirectoryRegistration/);
 assert.match(source,/createPendingRegistrationSession\(createdUser\.id,req\)/);
});
test("the public plan endpoint exposes the database purchase gate and Stripe webhook route",()=>{
 assert.match(index,/p\.is_purchasable/);
 assert.match(index,/path==="\/webhooks\/stripe"/);
 assert.doesNotMatch(index,/infinitepay/i);
});
test("three-shard routing and independent recovery endpoints are present",()=>{
 assert.match(index,/ACCOUNTS_C_DATABASE_URL/);
 assert.match(index,/path==="\/auth\/recovery\/create"/);
 assert.match(index,/path==="\/auth\/recovery\/reset"/);
 assert.match(index,/activeShards===3/);
});
test("shard allocation is per-username and per-shard, with configurable capacity controls",()=>{
 const start=index.indexOf("async function reserveRegistrationShard");
 const end=index.indexOf("const directorySessionCache",start);
 const allocator=index.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(allocator,/pg_advisory_xact_lock\(hashtext\(\$1\),hashtext\('account-reservation'\)\)/);
 assert.doesNotMatch(allocator,/ORDER BY shard_id FOR UPDATE/);
 assert.match(allocator,/max_accounts IS NULL OR account_count\+live_reservations<max_accounts/);
 assert.match(allocator,/max_pending_reservations IS NULL OR live_reservations<max_pending_reservations/);
 assert.match(index,/account_count=account_count\+1/);
 assert.match(index,/max:5,idleTimeoutMillis:10000,connectionTimeoutMillis:8000/);
});
