import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("legal documents use one editorial structure without a reading-guide navigation", async () => {
  for (const [path, expectedSections, expectedSubheadings, expectedLists, expectedItems] of [["terms/index.html",5,8,1,5],["privacy/index.html",5,11,4,21]]) {
    const html = await read(path);
    assert.match(html, /class="legal-header-actions"/);
    assert.doesNotMatch(html, /legal-navigation-cta|Create account/);
    assert.match(html, /class="legal-meta"/);
    assert.match(html, /DOCUMENT VERSION/);
    assert.match(html, /Revision 1/);
    assert.match(html, /LAST UPDATED/);
    assert.match(html, /DOCUMENT SCOPE/);
    assert.doesNotMatch(html, /<section id="contact">/);
    assert.equal(html.includes('href="/">Home</a>'), false);
    assert.match(html, /id="policy-content" class="legal-content"/);
    assert.doesNotMatch(html, /<ul\b/, "Legal documents do not use bullet lists");
    assert.equal([...html.matchAll(/<ol type="a">/g)].length, expectedLists, path + " uses alphabetic ordered lists");
    assert.equal([...html.matchAll(/<li>/g)].length, expectedItems, path + " preserves every list item");
    assert.equal([...html.matchAll(/class="legal-subheading"/g)].length, expectedSubheadings, path + " has the expected lettered subsections");
    if (path === "terms/index.html") assert.equal([...html.matchAll(/class="legal-subheading"/g)].length, 8, "Terms use lettered subordinate headings");
    if (path === "terms/index.html") assert.match(html, /<h2>Products, plans and payments<\/h2>[\s\S]*?<h3 class="legal-subheading">A\.[\s\S]*?<h3 class="legal-subheading">B\./, "Related topics share a main section");
    assert.doesNotMatch(html, /legal-index|READING GUIDE|On this page/);
    assert.doesNotMatch(html, /<nav class="legal-navigation"/);
    assert.doesNotMatch(html, /SOUTHSTABR|SOUTHSTAR HUB|\bHUB\b/);
    assert.equal([...html.matchAll(/<section\s+id=/g)].length, expectedSections, path + " preserves its full section structure");
    assert.equal([...html.matchAll(/<h2>/g)].length, expectedSections, path + " has one heading per consolidated section");
    assert.match(html, /Southstabr Core/);
    assert.doesNotMatch(html, /<span>Southstabr<\/span>/, "The legal header keeps only the star mark");
    assert.match(html, /data-publication-revision="legal-20261228-r1"/);
  }
});

test("Essential legal CSS owns the complete responsive and dark-mode foundation", async () => {
  const css = await read("assets/css/essential/legal.css");
  const foundation = await read("assets/css/system/foundation.css");
  assert.match(css, /--legal-bg:#000000/);
  assert.match(css, /--legal-decoration:#aeb6c0/);
  assert.match(css, /--legal-critical:#ef8585/);
  assert.match(css, /legal-meta-item/);
  assert.ok(css.includes(".legal-page .legal-intro{\n  display:block;"));
  const metaCss = css.match(/\.legal-page \.legal-meta\{([^}]*)\}/)?.[1] ?? "";
  assert.match(metaCss, /width:min\(84%,760px\)/);
  assert.match(metaCss, /margin:12px 0 0 auto/);
  assert.match(metaCss, /text-align:left/);
  assert.match(metaCss, /Georgia/);
  assert.match(metaCss, /font:400 \.72em/);
  const metaItemCss = css.match(/\.legal-page \.legal-meta-item\{([^}]*)\}/)?.[1] ?? "";
  assert.match(metaItemCss, /display:inline/);
  assert.match(metaItemCss, /border:0/);
  assert.match(metaItemCss, /background:transparent/);
  assert.doesNotMatch(metaItemCss, /border:1px|border-radius:[^;]+px|min-height:[1-9]/);
  const noteCss = css.match(/\.legal-page \.legal-note\{([^}]*)\}/)?.[1] ?? "";
  assert.match(noteCss, /width:min\(84%,760px\)/);
  assert.match(noteCss, /margin:10px 0 0 auto/);
  assert.match(noteCss, /float:none/);
  assert.match(noteCss, /font:italic 400 \.84em/);
  assert.match(noteCss, /Georgia/);
  assert.match(noteCss, /color:var\(--legal-muted\)/);
  assert.doesNotMatch(noteCss, /border:1px|border-radius:[^;]+px|background:var\(--legal-surface\)/);
  assert.doesNotMatch(css, /--legal-note-bg|--legal-note-line/);
  assert.ok(!css.includes("border-left:2px solid var(--legal-decoration)"));
  assert.match(css, /\.legal-page \.legal-meta\{[\s\S]*?width:92%;[\s\S]*?font-size:11px/);
  assert.match(css, /\.legal-page \.legal-note\{[\s\S]*?width:92%;[\s\S]*?font-size:12px/);

  assert.match(css, /font-family:Georgia/);
  assert.match(css, /@media\(max-width:700px\)/);
  assert.match(css, /overflow-x:clip/);
  assert.doesNotMatch(css, /legal-index|overflow-x:auto/);
  assert.doesNotMatch(css, /@import/);
  assert.doesNotMatch(foundation, /legal-page\s+\.notice|legal-page\s+\.contents/);
  assert.match(css, /--legal-muted:#b5beb7/);
  assert.doesNotMatch(css, /--legal-note-bg|--legal-note-line/);
});

test("legal Centralizer measures the environment and selects optional extensions independently", async () => {
  const engine = await read("assets/js/centralizer/legal-centralizer.mjs");
  assert.match(engine, /createRegistry/);
  assert.match(engine, /selectExtensions/);
  assert.match(engine, /createPresentationObserver/);
  assert.match(engine, /createLegalExtensionDefinitions/);
  const catalogue = await read("assets/js/centralizer/legal-catalogue.mjs");
  assert.match(catalogue, /viewportRatio/);
  assert.match(catalogue, /interactionMode/);
  for (const signal of ["width","height","viewportRatio","deviceClass","orientation","interactionMode","theme","language"]) {
    assert.ok(engine.includes(signal), "Centralizer must consider " + signal);
  }
  assert.match(engine, /essentialIndependent:true/);
  assert.match(engine, /retryFailedStylesheets/);
  assert.match(engine, /getDiagnostics/);
  for (const file of [
    "assets/css/extensions/legal-wide-reading.css",
    "assets/css/extensions/legal-medium-reading.css",
    "assets/css/extensions/terms-catalogue.css",
    "assets/css/extensions/privacy-data.css"
  ]) await read(file);
});

test("the homepage keeps its composition while its dark canvas is absolute black", async () => {
  const html = await read("index.html");
  const css = await read("assets/css/essential/home.css");
  assert.match(css, /--home-bg:#000000/);
  assert.doesNotMatch(html, /<span>Southstabr<\/span>/);
  assert.doesNotMatch(html, /SOUTHSTABR/);
  assert.match(html, /class="home-hero"/);
  assert.match(html, /class="home-products"/);
});

test("Core API consumers use the canonical module and retain the old module as a compatibility shim", async () => {
  const canonical = await read("assets/js/shared/core-api.js");
  const compatibility = await read("assets/js/shared/hub-api.js");
  assert.match(canonical, /CORE_API_BASE/);
  assert.match(canonical, /coreRequest/);
  assert.match(canonical, /CoreRequestError/);
  assert.match(canonical, /SouthstabrCoreAPI/);
  assert.match(compatibility, /coreRequest as hubRequest/);
  assert.match(compatibility, /CORE_API_BASE as HUB_API_BASE/);
  for (const file of [
    "assets/js/account.js",
    "assets/js/dashboard.js",
    "assets/js/renewal.js",
    "assets/js/register/api.js",
    "assets/js/shared/language-runtime.js"
  ]) assert.match(await read(file), /core-api\.js/);
});

test("the Core naming migration records persisted identifiers that must not be renamed blindly", async () => {
  const plan = await read("docs/architecture/southstabr-core-naming-migration.md");
  for (const identifier of ["hubapi","__Host-southstar_hub_session","product code `HUB`","southstabr-hub","southstar."]) {
    assert.ok(plan.includes(identifier), "Migration plan must account for " + identifier);
  }
  assert.match(plan, /reversible transactional data migration/i);
  assert.match(plan, /Completed for product features/);
  assert.match(plan, /dual-read/i);
});

test("homepage pull journey has a shorter hold and tolerates mobile viewport chrome", async () => {
  const journey = await read("assets/js/shared/page-journey.mjs");
  assert.ok(journey.includes('const HOLD_DURATION=current==="/" ? 1500 : 2500,ACTIVATION_DISTANCE=14;'));
  assert.ok(journey.includes("return bottomGap<=Math.max(48,Math.round(viewportHeight*.04));"));
  assert.ok(journey.includes("window.visualViewport?.height"));
});
