import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const sharedClient=await readFile(new URL("../../../assets/js/shared/hub-api.js",import.meta.url),"utf8");

test("HUB identity bootstrap coalesces duplicate reads for a short bounded window",()=>{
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
