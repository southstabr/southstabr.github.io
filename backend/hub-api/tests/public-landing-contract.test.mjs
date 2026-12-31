import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
const script = await readFile(new URL("../../../assets/js/system/home-experience.js", import.meta.url), "utf8");

test("the public landing page keeps one exclusive product showcase and essential account access", () => {
  assert.ok(page.includes('class="home-page"'));
  assert.ok(page.includes('id="product-showcase"'));
  assert.ok(page.includes('data-centralizer-page="home"'));
  assert.ok(page.includes('data-product-showcase="directory"'));
  assert.ok(/<[^>]*\bhidden\b[^>]*data-extension-target="A1"[^>]*>|<[^>]*data-extension-target="A1"[^>]*\bhidden\b[^>]*>/.test(page));
  assert.ok(!page.includes('data-extension-target="A2"'), "The retired second extension target must not return.");
  assert.match(page, /<h1\\b[^>]*id="home-title"[^>]*>The tools you keep looking for,<br>\\s*<span>all in one place\\.<\\/span><\\/h1>/);
  assert.ok(page.includes('href="/account/"'));
  assert.ok(page.includes('href="/register/"'));
  assert.ok(page.includes('href="/privacy/"'));
  assert.ok(page.includes('href="/terms/"'));
  assert.ok(page.includes('data-preview-tab="learning"'));
  assert.ok(page.includes('data-preview-tab="games"'));
  assert.ok(page.includes("/assets/css/essential/home.css"));
  assert.ok(!page.includes("/assets/css/extensions/home-experience.css"));
  assert.ok(!page.includes('id="about"'));
  assert.ok(!page.includes('id="projects"'));
  for (const legacySection of ["about", "projects"]) {
    assert.ok(!page.includes('id="' + legacySection + '"'));
    assert.ok(!page.includes("#" + legacySection));
  }
});

test("the public landing page remains stable for signed-in and signed-out visitors", () => {
  assert.ok(!script.includes("hubRequest"));
  assert.ok(!script.includes("location.replace"));
});

const accountScript = await readFile(new URL("../../../assets/js/account.js", import.meta.url), "utf8");
const dashboardScript = await readFile(new URL("../../../assets/js/dashboard.js", import.meta.url), "utf8");
const registrationScript = await readFile(new URL("../../../assets/js/register/main.js", import.meta.url), "utf8");
const responsiveStyles = await readFile(new URL("../../../assets/css/adaptive-layout.css", import.meta.url), "utf8");

test("the sign-in page does not redirect or replace its form during initial loading", () => {
  const startup = accountScript.slice(accountScript.lastIndexOf("(async()=>{"));
  assert.ok(!startup.includes('api("/auth/me")'));
  assert.ok(accountScript.includes('api("/auth/login"'));
});

test("the dashboard keeps its authored welcome copy after account data loads", () => {
  assert.ok(!dashboardScript.includes('document.querySelector("#welcome-title").innerHTML'));
  assert.ok(!dashboardScript.includes('document.querySelector("#welcome-time").textContent'));
  assert.ok(dashboardScript.includes('const headerUsername=document.querySelector("#header-username");'));
  assert.ok(dashboardScript.includes('if(headerUsername)headerUsername.textContent=username.toUpperCase();'));
});

test("responsive layout is decided by CSS media queries before JavaScript runs", () => {
  assert.ok(!responsiveStyles.includes("data-layout-profile"));
  assert.ok(responsiveStyles.includes("@media(max-width:699.98px)"));
  assert.ok(responsiveStyles.includes("@media(min-width:700px) and (max-width:1079.98px)"));
});

test("the registration page does not replace itself during initial loading", () => {
  assert.ok(!registrationScript.includes('hubRequest("/auth/me")'));
  assert.ok(!registrationScript.includes("location.replace"));
  assert.ok(!registrationScript.includes('setProduct("hub")'));
  assert.ok(registrationScript.includes("bindRegistrationForm();"));
  assert.ok(registrationScript.includes("loadPlans()"));
});
