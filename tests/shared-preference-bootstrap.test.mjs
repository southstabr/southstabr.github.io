import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const pages=[
  "index.html",
  "account/index.html",
  "dashboard/index.html",
  "register/index.html",
  "renewal/index.html",
  "terms/index.html",
  "privacy/index.html"
];

test("all public and account pages bootstrap display preferences from the same cookie before the shared runtime",async()=>{
  for(const path of pages){
    const html=await readFile(new URL("../"+path,import.meta.url),"utf8");
    const cookieRead=html.indexOf("__Host-southstar.preferences.v2");
    const runtime=html.indexOf("global-compatibility.js");
    assert.ok(cookieRead>=0,path+" must read the host-only preference cookie");
    assert.ok(runtime>cookieRead,path+" must resolve preferences before the shared runtime");
    assert.match(html,/Path=\\/; Max-Age=31536000; Secure; SameSite=Lax/);
    assert.doesNotMatch(html,/localStorage\\.setItem\\(["']southstar\\.(?:language|theme)\\.preference/);
    assert.doesNotMatch(html,/data-theme-pending/);
  }
});

test("the shared runtime persists display preferences only through cookies",async()=>{
  const runtime=await readFile(new URL("../assets/js/shared/language-runtime.js",import.meta.url),"utf8");
  const cookie=await readFile(new URL("../assets/js/shared/preferences-cookie.js",import.meta.url),"utf8");
  const dashboard=await readFile(new URL("../assets/js/dashboard.js",import.meta.url),"utf8");
  const account=await readFile(new URL("../assets/js/account.js",import.meta.url),"utf8");
  assert.match(runtime,/readSharedPreferences/);
  assert.match(runtime,/writeSharedPreferences/);
  assert.match(runtime,/subscribeSharedPreferenceChanges/);
  assert.doesNotMatch(runtime,/localStorage|coreRequest|\\/preferences\\/(?:language|theme)/);
  assert.match(cookie,/__Host-southstar\\.preferences\\.v2/);
  assert.match(cookie,/BroadcastChannel/);
  assert.doesNotMatch(cookie,/localStorage\\.setItem/);
  assert.match(dashboard,/core-api\\.js\\?v=southstabr-core-api-v2/);
  assert.match(account,/core-api\\.js\\?v=southstabr-core-api-v2/);
});
