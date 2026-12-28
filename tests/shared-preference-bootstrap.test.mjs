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

test("all Southstabr Core pages read the shared theme cookie before falling back to local browser storage",async()=>{
  for(const path of pages){
    const html=await readFile(new URL("../"+path,import.meta.url),"utf8");
    const cookieRead=html.indexOf("southstar.preferences.v1=");
    const localFallback=html.indexOf('localStorage.getItem("southstar.theme.preference.v1")');
    assert.ok(cookieRead>=0,path+" must read the shared theme cookie");
    assert.ok(localFallback>cookieRead,path+" must read the cookie before localStorage fallback");
    assert.match(html,/Domain=southstabr\.github\.io|southstar\.preferences\.v1=/);
  }
});

test("the shared language runtime and account client use the same Core request module",async()=>{
  const runtime=await readFile(new URL("../assets/js/shared/language-runtime.js",import.meta.url),"utf8");
  const dashboard=await readFile(new URL("../assets/js/dashboard.js",import.meta.url),"utf8");
  const account=await readFile(new URL("../assets/js/account.js",import.meta.url),"utf8");
  assert.match(runtime,/import \{coreRequest\} from "\.\/core-api\.js\?v=southstabr-core-api-v2"/);
  assert.match(dashboard,/import \{ coreRequest as api \} from "\.\/shared\/core-api\.js\?v=southstabr-core-api-v2"/);
  assert.match(account,/import \{ coreRequest as api \} from "\.\/shared\/core-api\.js\?v=southstabr-core-api-v2"/);
});
