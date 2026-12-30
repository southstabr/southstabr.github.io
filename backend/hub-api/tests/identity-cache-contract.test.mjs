import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const sharedClient=await readFile(new URL("../../../assets/js/shared/core-api.js",import.meta.url),"utf8");
const compatibilityClient=await readFile(new URL("../../../assets/js/shared/hub-api.js",import.meta.url),"utf8");
const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
const directorySync=await readFile(new URL("../modules/account-directory-sync.mjs",import.meta.url),"utf8");

test("Core identity bootstrap coalesces duplicate reads for a short bounded window",()=>{
  assert.match(sharedClient,/ME_SNAPSHOT_TTL_MS = 5000/);
  assert.match(sharedClient,/if\(snapshotRequest&&meSnapshotPromise\)/);
  assert.match(sharedClient,/meSnapshotAt=Date\.now\(\)/);
  assert.match(sharedClient,/cache: "no-store"/);
  assert.match(sharedClient,/clearMeSnapshot\(\)/);
});

test("login and logout publish a cross-tab event without putting credentials in storage",()=>{
  assert.match(sharedClient,/function publishSessionChange\(\)/);
  assert.match(sharedClient,/southstar\.auth-event\.v1/);
  assert.match(sharedClient,/new BroadcastChannel\("southstar-auth"\)/);
  assert.match(sharedClient,/channel\.postMessage\(\{type:"session-changed"\}\)/);
  assert.doesNotMatch(sharedClient,/setItem\([^\n]*password|setItem\([^\n]*token/i);
});

test("session routing and identity reject accounts that DIRECTORY no longer marks active",()=>{
  assert.match(api,/JOIN public\.account_directory ad ON ad\.user_id=sd\.user_id AND ad\.account_status='active'/);
  assert.match(api,/legacyAccount\.accountStatus!=="active"/);
  assert.match(api,/mapping\.accountStatus!=="active"/);
  assert.match(api,/u\.status='active'/);
});

test("the legacy browser module remains a compatibility re-export of Core",()=>{
  assert.match(compatibilityClient,/CORE_API_BASE as HUB_API_BASE/);
  assert.match(compatibilityClient,/coreRequest as hubRequest/);
  assert.match(compatibilityClient,/\.\/core-api\.js/);
});

test("new and legacy sessions repair a missing DIRECTORY route without overriding a central block",()=>{
  assert.match(api,/createAccountDirectorySynchronizer\(\{ directoryPool, accountPools \}\)/);
  assert.match(api,/ensureAccountDirectoryMapping\(legacy\.rows\[0\]\.user_id,"A"\)/);
  assert.match(api,/ensureAccountDirectoryMapping\(userId,shardId\)/);
  assert.match(api,/mapping\.accountStatus!=="active"/);
  assert.match(directorySync,/accountStatus = current\.account_status/);
  assert.match(directorySync,/const current = mapping\.rows\[0\]/);
  assert.match(directorySync,/current\.shard_id !== shardId/);
  assert.match(directorySync,/const sourceStatus = directoryStatusFromAccountStatus\(account\.status\)/);
  assert.match(directorySync,/ON CONFLICT\(user_id\) DO NOTHING RETURNING/);
  assert.match(directorySync,/accountStatus = current\.account_status/);
  assert.match(directorySync,/account_count=account_count\+1/);
});

test("the customer sign-in page does not expose Control and still routes a verified owner response safely",async()=>{
  const auth = await readFile(new URL("../../../assets/js/auth/auth-app.mjs",import.meta.url),"utf8");
  assert.equal(auth.includes("Open Southstabr Control"),false);
  assert.match(auth,/api\("\/admin\/auth\/me"\)/);
  assert.match(auth,/result\.user\.role === "admin"/);
  assert.match(auth,/navigate\("\/control\/", true\)/);
});

test("Core API distinguishes timeout, network and server failures",()=>{
  assert.match(sharedClient,/},12000\)/);
  assert.match(sharedClient,/request_timeout/);
  assert.match(sharedClient,/network_unavailable/);
  assert.match(sharedClient,/temporary service error/);
  assert.match(sharedClient,/response\.status/);
});
