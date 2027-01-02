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

test("the service availability screen follows the site theme without duplicating header preferences",async()=>{
  const gate=await readFile(new URL("../assets/js/shared/availability-gate.js",import.meta.url),"utf8");
  const styles=await readFile(new URL("../assets/css/availability-gate.css",import.meta.url),"utf8");
  assert.equal(gate.includes("data-availability-language"),false,"The gate must not create a second language selector");
  assert.equal(gate.includes("data-availability-theme"),false,"The gate must not create a second theme selector");
  assert.ok(gate.includes('window.addEventListener("southstar:languagechange", renderCopy)'));
  assert.ok(gate.includes('window.addEventListener("southstar:themechange", renderCopy)'));
  assert.ok(styles.includes('.availability-gate {'));
  assert.ok(styles.includes('html[data-theme="dark"] .availability-gate'));
  assert.ok(styles.includes('--gate-ink: #f1f5f1'));
  assert.ok(styles.includes('--gate-muted: #c1cec5'));
  assert.ok(styles.includes('--gate-panel-ink: #edf4ee'));
  assert.ok(styles.includes('font-weight: 760'));
  assert.ok(styles.includes('line-height: 1.75'));
  const gateFactory = gate.match(/gate\.style\.cssText\s*=\s*"([^"]+)"/);
  assert.ok(gateFactory, "The availability gate must have a layout-only inline style");
  assert.doesNotMatch(gateFactory[1], /(?:^|;)\s*(?:color|background(?:-color)?)\s*:/i,
    "Inline colours must not override the shared theme stylesheet");
  assert.ok(gate.includes('style?.setProperty("visibility", "hidden", "important")'),
    "Every background surface must be visually concealed while the outage notice is active");
  assert.ok(gate.includes('gate.style.setProperty("visibility", "visible", "important")'),
    "The outage notice must remain visible over a hidden preloader body");
  assert.ok(gate.includes('gate.dataset.checking = "false"'),
    "A later outage must be allowed to start a fresh recovery probe");
  assert.ok(gate.includes('southstabr:availability-restoring'),
    "The background must finish its readiness work before it becomes visible again");
  assert.ok(styles.includes('html[data-service-unavailable="true"] body > :not(#southstabr-availability-gate)'));
});

test("the star preloader waits for actual runtime, stylesheets, fonts and service recovery", async () => {
  const motion = await readFile(new URL("../assets/js/shared/public-page-motion.mjs", import.meta.url), "utf8");
  const boot = await readFile(new URL("../assets/js/shared/public-page-motion-boot.js", import.meta.url), "utf8");
  assert.ok(motion.includes("await window.SouthstarLanguage.ready"));
  assert.ok(motion.includes("await Promise.all(links.map(settle))"));
  assert.ok(motion.includes("await document.fonts.ready.catch(() => {})"));
  assert.ok(motion.includes("await waitForAvailabilityRestore()"));
  assert.equal(motion.includes("Promise.race([Promise.all(links.map(settle)), pause(1500)])"), false);
  assert.equal(boot.includes("setTimeout(releasePreloader, 32000)"), false);
  assert.ok(boot.includes(":not(#southstabr-availability-gate)"));
});
