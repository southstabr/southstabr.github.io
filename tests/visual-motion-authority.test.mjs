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
  assert.doesNotMatch(css, /data-product-showcase=["']directory["']\\]\\s*\\.preview-wrap\\s*\\{[^}]*display\\s*:\\s*none/);
  assert.match(html, /class=["']preview-wrap["'][^>]*hidden/);
  assert.match(centralizer, /change\\.element\\.hidden\\s*=\\s*protectedContent\\s*\\?\\s*false\\s*:\\s*!change\\.enabled/);
});
