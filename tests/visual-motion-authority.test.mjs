import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("the global homepage reveal excludes the service availability gate", async () => {
  const css = await read("assets/css/essential/public-page-motion.css");
  assert.ok(
    css.includes('body.home-page > :not(script):not(style):not(#tv-experience):not(#southstabr-availability-gate)'),
    "The full-page entrance animation must never target the higher-priority availability gate."
  );
  assert.equal(
    css.includes('body.home-page > :not(script):not(style):not(#tv-experience) {'),
    false,
    "The previous broad selector would animate the availability gate after it had already appeared."
  );
});

test("the early star reveal also excludes the availability gate", async () => {
  const bootstrap = await read("assets/js/shared/public-page-motion-boot.js");
  assert.ok(
    bootstrap.includes('body>:not(script):not(style):not(#southstabr-availability-gate)'),
    "The star bootstrap must keep the availability gate outside the generic interface entrance."
  );
});

test("the public motion runtime waits for availability recovery before preparing page motion", async () => {
  const runtime = await read("assets/js/shared/public-page-motion.mjs");
  assert.ok(runtime.includes("async function waitForAvailabilityRestore()"));
  assert.ok(runtime.includes("await waitForAvailabilityRestore();"));
});

test("homepage preview visibility is controlled by Centralizer state, not a competing CSS data-attribute rule", async () => {
  const css = await read("assets/css/essential/home.css");
  const html = await read("index.html");
  const centralizer = await read("assets/js/centralizer/centralizer.mjs");
  assert.doesNotMatch(css, /data-product-showcase=["']directory["']\]\s*\.preview-wrap\s*\{[^}]*display\s*:\s*none/);
  assert.match(html, /class=["']preview-wrap["'][^>]*hidden/);
  assert.ok(centralizer.includes("change.element.hidden = protectedContent ? false : !change.enabled;"));
});

test("Centralizer waits for the real preloader release before measuring rendered visibility", async () => {
  const boot = await read("assets/js/shared/public-page-motion-boot.js");
  const motion = await read("assets/js/shared/public-page-motion.mjs");
  const centralizer = await read("assets/js/centralizer/centralizer.mjs");
  assert.ok(boot.includes("var releasePromise = null;"));
  assert.ok(boot.includes("return releasePromise;"));
  assert.ok(boot.includes('southstabr:preloader-released'));
  assert.ok(motion.includes("await window.__southstabrReleasePreloader();"));
  assert.ok(motion.includes('"awaiting-interface-reveal"'));
  assert.ok(centralizer.includes('page.dataset.centralizerValidation = "awaiting-interface-reveal";'));
  assert.ok(centralizer.includes('windowRef.addEventListener("southstabr:interface-ready", handleInterfaceReady);'));
});


test("startup preloader receives an immediate availability decision before the star exit", async () => {
  const boot = await read("assets/js/shared/public-page-motion-boot.js");
  const gate = await read("assets/js/shared/availability-gate.js");
  assert.ok(boot.includes("await window.SouthstabrAvailabilityGate?.show({"));
  assert.ok(gate.includes("function waitForAvailabilityDecision()"));
  assert.ok(gate.includes("return Promise.resolve(isGateActive());"));
  assert.ok(gate.includes("lockBackground();\n  scheduleRecoveryCheck(true, 0);"));
  assert.ok(boot.includes("void verifyServiceBeforeReveal();"));
  assert.equal(boot.includes("startupHealthPromise"), false);
  assert.equal(boot.includes("await verifyServiceBeforeReveal();"), false);
});

test("the seven-second window confirms recovery silently and never delays the outage notice", async () => {
  const gate = await read("assets/js/shared/availability-gate.js");
  assert.ok(gate.includes("const RECOVERY_CONFIRMATION_MS = 7000;"));
  assert.ok(gate.includes("const RECOVERY_CONFIRMATION_POLL_MS = 2000;"));
  assert.ok(gate.includes("recoveryConfirmSuccesses >= 3"));
  assert.ok(gate.includes("lockBackground();\n  scheduleRecoveryCheck(true, 0);"));
  assert.equal(gate.includes("STATE_CONFIRMATION_MS"), false);
  assert.equal(gate.includes("pendingConfirm"), false);
});


test("parallel Core failures cannot bypass the startup availability decision", async () => {
  const boot = await read("assets/js/shared/public-page-motion-boot.js");
  const gate = await read("assets/js/shared/availability-gate.js");
  assert.ok(boot.includes("await window.SouthstabrAvailabilityGate.waitForDecision?.();"));
  assert.ok(boot.includes("if (window.SouthstabrAvailabilityGate?.isActive?.())"));
  assert.ok(gate.includes("function waitForAvailabilityDecision()"));
  assert.ok(gate.includes("waitForDecision: waitForAvailabilityDecision"));
});

test("startup health timeout is inconclusive and never delays the star exit or creates a false outage", async () => {
  const boot = await read("assets/js/shared/public-page-motion-boot.js");
  const gate = await read("assets/js/shared/availability-gate.js");
  assert.ok(boot.includes("var timeout = window.setTimeout(function () { controller.abort(); }, 7000);"));
  assert.ok(boot.includes("void verifyServiceBeforeReveal();"));
  assert.equal(boot.includes("startupHealthPromise"), false);
  assert.equal(boot.includes("startupTimedOut"), false);
  assert.equal(boot.includes("startup_health_timeout"), false);
  assert.ok(boot.includes("if (window.navigator?.onLine === false)"));
  assert.equal(gate.includes("startup_health_timeout"), false);
  assert.equal(gate.includes("timeout: { title:"), false);
});

test("the final interface reveal rechecks availability after the star cooldown", async () => {
  const boot = await read("assets/js/shared/public-page-motion-boot.js");
  const cooldown = boot.indexOf("window.setTimeout(resolve, 1535);");
  const barrier = boot.indexOf("await window.SouthstabrAvailabilityGate?.waitForDecision?.();", cooldown);
  const reveal = boot.indexOf('root.dataset.southstabrRevealing = "true";', cooldown);
  assert.ok(cooldown >= 0 && barrier > cooldown && reveal > barrier);
});


test("late Core failures cannot reopen the gate after a newer confirmed recovery", async () => {
  const gate = await read("assets/js/shared/availability-gate.js");
  const core = await read("assets/js/shared/core-api.js");
  assert.ok(gate.includes("let lastConfirmedRecoveryAt = 0;"));
  assert.ok(gate.includes("requestStartedAt <= lastConfirmedRecoveryAt"));
  assert.ok(gate.includes("requestStartedAt <= recoveryConfirmStartedAt"));
  assert.ok(core.includes("const requestStartedAt=Date.now();"));
  assert.ok(core.includes("requestStartedAt})"));
});

test("the 1.5-second post-star cooldown fallback is anchored to the real animation start", async () => {
  const boot = await read("assets/js/shared/public-page-motion-boot.js");
  assert.ok(boot.includes('root.addEventListener("animationstart", onAnimationStart);'));
  assert.ok(boot.includes("fallback = window.setTimeout(finish, dismissDuration + 250);"));
  assert.ok(boot.includes("reducedMotion ? dismissDuration + 120 : 1500"));
  assert.ok(boot.includes('root.removeEventListener("animationstart", onAnimationStart);'));
});
