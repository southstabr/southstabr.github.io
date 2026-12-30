import test from "node:test";
import assert from "node:assert/strict";
import { loginAttemptKey, deviceIdentityKey } from "../modules/security-identifiers.mjs";
import { getOrCreateBrowserDeviceId } from "../../../assets/js/shared/device-id.mjs";
import { readFile } from "node:fs/promises";
test("login rate-limit key is deterministic and does not expose identity data", () => {
  const first = loginAttemptKey("Sample.User", "203.0.113.5");
  assert.equal(first, loginAttemptKey("sample.user", "203.0.113.5"));
  assert.notEqual(first, loginAttemptKey("sample.user", "203.0.113.6"));
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.ok(!first.includes("Sample"));
});

test("browser device identity is stable across sessions and independent of network changes",()=>{
  const makeStorage=()=>{const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};};
  const firstStorage=makeStorage();
  const first=getOrCreateBrowserDeviceId(firstStorage,{getRandomValues:bytes=>{bytes.fill(0x1a);return bytes;}});
  const second=getOrCreateBrowserDeviceId(firstStorage,{getRandomValues:bytes=>{bytes.fill(0x2b);return bytes;}});
  const otherBrowser=getOrCreateBrowserDeviceId(makeStorage(),{getRandomValues:bytes=>{bytes.fill(0x2b);return bytes;}});
  assert.equal(first,"1a".repeat(32));
  assert.equal(second,first);
  assert.notEqual(otherBrowser,first);
  assert.match(deviceIdentityKey(first),/^[a-f0-9]{64}$/);
  assert.notEqual(deviceIdentityKey(first),deviceIdentityKey(otherBrowser));
  assert.equal(deviceIdentityKey("invalid"),null);
});

test("Core API sends the persistent device identifier on POST requests and permits the header through CORS",async()=>{
  const client=await readFile(new URL("../../../assets/js/shared/core-api.js",import.meta.url),"utf8");
  const server=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
  assert.match(client,/getOrCreateBrowserDeviceId/);
  assert.match(client,/if\(method==="POST"\)/);
  assert.match(client,/headers\.set\("X-Device-ID",identifier\)/);
  assert.match(server,/Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Device-ID"/);
  assert.match(server,/deviceKeyHash:deviceIdentityKey\(req\?\.headers\?\.get\("x-device-id"\)\)/);
  assert.doesNotMatch(server,/deviceKeyHash:digest\("device:"\+userAgent\+"\|"\+address\)/);
});
