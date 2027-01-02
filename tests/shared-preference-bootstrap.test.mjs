import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const pages=["index.html","account/index.html","dashboard/index.html","register/index.html","renewal/index.html","terms/index.html","privacy/index.html"];

test("all Southstabr pages bootstrap display preferences from the same cookie before the shared runtime",async()=>{
  for(const path of pages){
    const html=await readFile(new URL("../"+path,import.meta.url),"utf8");
    const cookieRead=html.indexOf("__Host-southstar.preferences.v2");
    const runtime=html.indexOf("global-compatibility.js");
    assert.ok(cookieRead>=0,path+" must read the host-only preference cookie");
    assert.ok(runtime>cookieRead,path+" must resolve preferences before the shared runtime");
    assert.ok(html.includes("Path=/; Max-Age=31536000; Secure; SameSite=Lax"));
    assert.equal(html.includes("localStorage.setItem"),false,path+" must not persist preferences in localStorage");
    assert.equal(html.includes("data-theme-pending"),false,path+" must not wait for an account preference lookup");
  }
});

test("the shared runtime persists display preferences only through cookies",async()=>{
  const runtime=await readFile(new URL("../assets/js/shared/language-runtime.js",import.meta.url),"utf8");
  const cookie=await readFile(new URL("../assets/js/shared/preferences-cookie.js",import.meta.url),"utf8");
  const dashboard=await readFile(new URL("../assets/js/dashboard.js",import.meta.url),"utf8");
  const account=await readFile(new URL("../assets/js/account.js",import.meta.url),"utf8");
  for(const forbidden of ["localStorage","coreRequest","/preferences/language","/preferences/theme"])assert.equal(runtime.includes(forbidden),false,forbidden);
  assert.ok(runtime.includes("readSharedPreferences"));
  assert.ok(runtime.includes("writeSharedPreferences"));
  assert.ok(runtime.includes("subscribeSharedPreferenceChanges"));
  assert.ok(cookie.includes("__Host-southstar.preferences.v2"));
  assert.ok(cookie.includes("BroadcastChannel"));
  assert.equal(cookie.includes("localStorage.setItem"),false);
  assert.ok(dashboard.includes("core-api.js?v=southstabr-core-api-v4"));
  assert.ok(account.includes("core-api.js?v=southstabr-core-api-v4"));
});

test("the service availability screen keeps language and theme controls available while services are paused",async()=>{
  const gate=await readFile(new URL("../assets/js/shared/availability-gate.js",import.meta.url),"utf8");
  const styles=await readFile(new URL("../assets/css/availability-gate.css",import.meta.url),"utf8");
  assert.ok(gate.includes('data-availability-language'));
  assert.ok(gate.includes('data-availability-theme'));
  assert.ok(gate.includes('runtime.setLanguage(next)'));
  assert.ok(gate.includes('runtime.setTheme(next)'));
  assert.ok(gate.includes('southstar:languagechange'));
  assert.ok(gate.includes('southstar:themechange'));
  for(const locale of ['pt-BR','es-AR','en-CA'])assert.ok(gate.includes('"'+locale+'"'));
  assert.ok(styles.includes('html[data-theme="light"] .availability-gate'));
  assert.ok(styles.includes('html[data-theme="light"] .availability-gate__preferences'));
  assert.ok(styles.includes('.availability-gate {'));
  const gateFactory = gate.match(/gate\.style\.cssText\s*=\s*"([^"]+)"/);
  assert.ok(gateFactory, "The availability gate must have a layout-only inline style");
  assert.doesNotMatch(gateFactory[1], /(?:^|;)\s*(?:color|background(?:-color)?)\s*:/i,
    "Inline colours must not override the shared theme stylesheet");
  assert.ok(gate.includes('runtime.setTheme(next)'),
    "Theme changes must use the shared preference authority");
  assert.ok(gate.includes('window.addEventListener("southstar:themechange", renderCopy)'),
    "The gate must refresh its controls when another interface changes the theme");
});
