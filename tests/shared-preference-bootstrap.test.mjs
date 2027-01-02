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
  assert.ok(dashboard.includes("core-api.js?v=southstabr-core-api-v11"));
  assert.ok(account.includes("core-api.js?v=southstabr-core-api-v11"));
});

test("the service availability screen is minimal, reloadable, monochrome and recovers safely",async()=>{
  const gate=await readFile(new URL("../assets/js/shared/availability-gate.js",import.meta.url),"utf8");
  const styles=await readFile(new URL("../assets/css/availability-gate.css",import.meta.url),"utf8");
  assert.ok(gate.includes('data-availability-title'));
  assert.ok(gate.includes('data-availability-body'));
  assert.ok(gate.includes('data-availability-reload'));
  assert.ok(gate.includes('window.location.reload()'));
  assert.equal(gate.includes("data-availability-waiting"),false);
  assert.ok(gate.includes("const RETRY_INTERVAL_MS = 30000"));
  assert.ok(gate.includes("const STATE_CONFIRMATION_MS = 7000"));
  assert.ok(gate.includes("const RECOVERY_CONFIRMATION_MS = 7000"));
  assert.ok(gate.includes("const RECOVERY_CONFIRMATION_POLL_MS = 2000"));
  assert.ok(gate.includes('gate.dataset.pendingConfirm = "true"'));
  assert.ok(gate.includes("recoveryConfirmSuccesses >= 3"));
  assert.ok(gate.includes("A successful auth/identity response is only a recovery hint"));
  assert.ok(gate.includes("state?.state === \"ready\" && isGateActive()"));
  assert.ok(gate.includes("scheduleRecoveryCheck(true)"));
  assert.ok(gate.includes("? 8000 + Math.floor(Math.random() * 3000)"));
  assert.ok(gate.includes("Math.min(120000, RETRY_INTERVAL_MS * (2 ** Math.max(0, retryAttempt - 1)))"));
  assert.ok(gate.includes("const PROBE_COOLDOWN_MS = 45000"));
  assert.ok(gate.includes("scheduleRecoveryCheck"));
  assert.ok(gate.includes("Math.min(120000, RETRY_INTERVAL_MS * (2 ** Math.max(0, retryAttempt - 1)))"));
  assert.ok(gate.includes('fetch("https://southstabr-core-ingress.southstabr-api.workers.dev/health"'));
  assert.match(gate, /data\?\.ok === true\s*&&\s*data\?\.coreReady !== false/);
  assert.ok(gate.includes("southstabr:availability-restoring"));
  assert.ok(gate.includes("southstabr:availability-restored"));
  assert.ok(styles.includes("background: #ffffff"));
  assert.ok(styles.includes("background: #000000"));
  assert.ok(styles.includes('html[data-theme="dark"] .availability-gate'));
  assert.ok(styles.includes(".availability-gate__reload"));
  assert.ok(styles.includes("prefers-reduced-motion: reduce"));
  assert.ok(styles.includes('html[data-service-unavailable="true"] body > :not(#southstabr-availability-gate)'));
  assert.equal(/#(?:080c0a|17231b|276a4a|9bd4ae)/i.test(styles),false);
  assert.equal(styles.includes("availability-gate__waiting"),false);
  assert.equal(gate.includes("data-availability-language"),false);
  assert.equal(gate.includes("data-availability-theme"),false);
  assert.ok(gate.includes('gate.dataset.pendingReveal = "true"'));
  assert.ok(gate.includes("revealPendingAvailabilityGate"));
  assert.ok(gate.includes("revealPending: revealPendingAvailabilityGate"));
  assert.ok(gate.includes('document.documentElement.dataset.southstabrBooting === "true"'));
});

test("the star preloader waits for the selected Centralizer composition and a 1.5 second post-exit hold", async () => {
  const boot = await readFile(new URL("../assets/js/shared/public-page-motion-boot.js", import.meta.url), "utf8");
  const motion = await readFile(new URL("../assets/js/shared/public-page-motion.mjs", import.meta.url), "utf8");
  assert.ok(boot.includes("background:#ffffff"));
  assert.ok(boot.includes("background:#000000"));
  assert.ok(boot.includes("reducedMotion ? 180 : 520"));
  assert.ok(boot.includes("data-southstabr-reduced-motion"));
  assert.equal(boot.includes('matches) return;'), false);
  assert.ok(boot.includes('event.animationName === "southstabr-star-dismiss"'));
  assert.ok(boot.includes("window.setTimeout(resolve, 1500);"));
  const motion=await readFile(new URL("../assets/js/shared/public-page-motion.mjs",import.meta.url),"utf8");
  assert.ok(motion.includes("const STYLESHEET_SETTLE_TIMEOUT_MS = 7000"));
  assert.ok(motion.includes("const FONT_READY_TIMEOUT_MS = 1500"));
  assert.ok(motion.includes("link.disabled = true"));
  assert.ok(motion.includes("Promise.race(["));
  const centralizer=await readFile(new URL("../assets/js/centralizer/centralizer.mjs",import.meta.url),"utf8");
  assert.ok(centralizer.includes('windowRef.addEventListener("southstabr:interface-ready", handleInterfaceReady)'));
  assert.equal(boot.includes("event.pseudoElement"), false);
  assert.ok(boot.includes("window.SouthstabrAvailabilityGate?.revealPending?.();"));
  assert.ok(boot.includes('body *{visibility:hidden!important;pointer-events:none!important}'));
  assert.ok(boot.includes("verifyServiceBeforeReveal"));
  assert.ok(boot.includes('fetch("https://southstabr-core-ingress.southstabr-api.workers.dev/health"'));
  assert.ok(boot.includes('data.coreReady === false'));
  assert.ok(boot.includes("var releasePromise = null;"));
  assert.ok(boot.includes("return releasePromise;"));
  assert.ok(boot.includes(String.raw`replace(/\/+$/, "")`));
  assert.ok(motion.includes('body.dataset.centralizerReady === "true"'));
  assert.ok(motion.includes('["passed", "essential-fallback", "awaiting-interface-reveal"].includes(body.dataset.centralizerValidation)'));
  assert.ok(motion.includes("await window.__southstabrReleasePreloader();"));
});


test("all customer and owner entrypoints use current runtime cache revisions", async () => {
  const checks = [
    ["index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "global-compatibility.js?v=southstabr-availability-gate-r13", "home-experience.js?v=20270101-home-auth-unavailable-r16", "public-page-motion.mjs?v=southstabr-motion-v5"]],
    ["account/index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "global-compatibility.js?v=southstabr-availability-gate-r13", "auth-app.mjs?v=20270101-family-response-contract-r11"]],
    ["register/index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "global-compatibility.js?v=southstabr-availability-gate-r13", "auth-app.mjs?v=20270101-family-response-contract-r11"]],
    ["dashboard/index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "global-compatibility.js?v=southstabr-availability-gate-r13", "dashboard.js?v=customer-renewal-reminder-r5"]],
    ["renewal/index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "global-compatibility.js?v=southstabr-availability-gate-r13", "renewal.js?v=southstabr-renewal-core-v8"]],
    ["terms/index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "global-compatibility.js?v=southstabr-availability-gate-r13", "public-page-motion.mjs?v=southstabr-motion-v5"]],
    ["privacy/index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "global-compatibility.js?v=southstabr-availability-gate-r13", "public-page-motion.mjs?v=southstabr-motion-v5"]],
    ["admin/index.html", ["public-page-motion-boot.js?v=southstabr-motion-v19", "admin.mjs?v=console-workspace-r23"]]
  ];
  for (const [path, references] of checks) {
    const html = await readFile(new URL("../" + path, import.meta.url), "utf8");
    for (const reference of references) assert.ok(html.includes(reference), path + " must load " + reference);
  }
  const moduleChecks = [
    ["../assets/js/shared/core-api.js", "availability-gate.js?v=availability-gate-r14"],
    ["../assets/js/global-compatibility.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/auth/auth-app.mjs", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/dashboard.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/system/home-experience.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/renewal.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/renewal.js", "window.__southstabrReleasePreloader?.()"],
    ["../admin/admin.mjs", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/account.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/register/api.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/register/config.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/shared/hub-api.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/shared/studio-api.js", "core-api.js?v=southstabr-core-api-v11"],
    ["../tests/hub-api.test.mjs", "core-api.js?v=southstabr-core-api-v11"],
    ["../assets/js/auth/auth-app.mjs", "await window.__southstabrReleasePreloader?.();"],
    ["../assets/js/dashboard.js", "await window.__southstabrReleasePreloader?.();"],
    ["../admin/admin.mjs", "await window.__southstabrReleasePreloader?.();"],
    ["../assets/js/system/home-experience.js", "centralizer.mjs?v=20261231-essential-content-r3"],
    ["../assets/js/centralizer/centralizer.mjs", 'page.dataset.centralizerValidation = "awaiting-interface-reveal";'],
    ["../assets/js/centralizer/centralizer.mjs", 'windowRef.addEventListener("southstabr:interface-ready", handleInterfaceReady);']
  ];
  for (const [path, reference] of moduleChecks) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    assert.ok(source.includes(reference), path + " must import " + reference);
  }
});