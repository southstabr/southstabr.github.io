import test from "node:test";
import assert from "node:assert/strict";
import { createRegistry } from "../assets/js/centralizer/registry.mjs";
import { selectExtensions } from "../assets/js/centralizer/evaluator.mjs";
import { createLegalExtensionDefinitions } from "../assets/js/centralizer/legal-catalogue.mjs";
import { readFile } from "node:fs/promises";

function luminance(hex) {
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("legal documents use one editorial structure without a reading-guide navigation", async () => {
  for (const [path, expectedSections, expectedSubheadings, expectedLists, expectedItems] of [["terms/index.html",5,8,1,8],["privacy/index.html",5,11,4,25]]) {
    const html = await read(path);
    assert.match(html, /class="legal-header-actions"/);
    assert.doesNotMatch(html, /legal-navigation-cta|Create account/);
    const introStart = html.indexOf('<header class="legal-intro">');
    const introEnd = html.indexOf("</header>", introStart);
    const intro = introStart >= 0 && introEnd >= 0 ? html.slice(introStart, introEnd) : "";
    assert.equal([...intro.matchAll(/<p class="lede">/g)].length, 1, path + " has one complete introductory paragraph");
    assert.doesNotMatch(intro, /class="legal-note"|class="legal-meta"/, path + " has no detached intro notes or metadata");
    assert.match(intro, path === "terms/index.html"
      ? /part of the second legal revision group/
      : /part of the third legal revision group/);
    assert.match(intro, /last updated on 1 January 2027/);
    assert.doesNotMatch(html, /<section id="contact">/);
    assert.equal(html.includes('href="/">Home</a>'), false);
    assert.match(html, /id="policy-content" class="legal-content"/);
    if(path==="terms/index.html")assert.match(html,/The checkout does not authorise recurring charges or automatic renewal/,"Terms distinguish a one-time 30-day payment from recurring charges");
    if(path==="terms/index.html")assert.match(html,/temporary restriction of contracted product areas for up to 24 hours[\s\S]*?sessions that the server-side evidence can reliably associate/,"Terms disclose the conditional second- and third-stage enforcement actions");
    if(path==="privacy/index.html")assert.match(html,/Each checkout is a one-time payment for 30 days of access at the BRL price returned by the live catalogue/,"Privacy notice describes plan-specific one-time checkouts");
    assert.doesNotMatch(html, /<ul\b/, "Legal documents use ordered lists only");
    assert.equal([...html.matchAll(/<ol type="I">/g)].length, 1, path + " presents official legal references as one Roman-numeral list");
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
    assert.match(html, path === "terms/index.html"
      ? /data-publication-revision="legal-20270101-r3"/
      : /data-publication-revision="legal-20270101-r4"/);
    assert.match(html, path === "terms/index.html"
      ? /data-publication-group="legal-20270101-g2"/
      : /data-publication-group="legal-20270101-g3"/);
    if (path === "privacy/index.html") {
      assert.match(html, /Cloudflare Workers and D1/);
      assert.doesNotMatch(html, /Neon|DIRECTORY|ACCOUNTS A|ACCOUNTS B|ACCOUNTS C/);
    }
    if(path==="terms/index.html"){
      assert.match(html,/20 Southstabr areas\. No invited guest accounts/);
      assert.match(html,/20 individual Southstabr areas/);
      assert.match(html,/20 Southstabr areas; owner plus 2 invited guests/);
      assert.match(html,/20 Southstabr areas; owner plus 4 invited guests/);
      assert.doesNotMatch(html,/4 Southstabr areas|10 Southstabr areas|35 areas, including 5 Family-exclusive areas|30 individual Southstabr areas/);
    }
    assert.ok(html.includes("legal-first-paint.js?v=southstabr-first-paint-r2"), path + " loads the deferred first-paint locale bootstrap");
assert.ok(html.includes('<script defer src="/assets/js/shared/legal-first-paint.js?'), path + " defers the legal first-paint script");
    assert.match(html, /data-first-paint-controls/);
    assert.ok(html.indexOf("legal-first-paint.js") < html.indexOf("global-compatibility.js"), "The deferred locale bootstrap is scheduled before the shared runtime");
  }
});

test("Essential legal CSS owns the complete responsive and dark-mode foundation", async () => {
  const css = await read("assets/css/essential/legal.css");
  const foundation = await read("assets/css/system/foundation.css");
  const medium = await read("assets/css/extensions/legal-medium-reading.css");
  const wide = await read("assets/css/extensions/legal-wide-reading.css");
  const adaptive = await read("assets/css/adaptive-layout.css");
  const responsive = await read("assets/css/system/responsive.css");
  assert.match(css, /--legal-bg:#000000/);
  assert.match(css, /--legal-decoration:#aeb6c0/);
  assert.match(css, /--legal-critical:#ef8585/);
  assert.ok(css.includes(".legal-page main.legal-document{width:min(calc(100% - 40px),1120px);margin:0 auto;padding:24px 0 32px}"));
  const introSpacingCss = css.split(".legal-page .legal-intro{")[1]?.split("}")[0] ?? "";
  assert.ok(introSpacingCss.includes("padding:0 0 22px;"));
  const pageTitleCss = css.split(".legal-page .legal-intro h1{")[1]?.split("}")[0] ?? "";
  assert.ok(pageTitleCss.includes("margin:0 0 28px;"));
  assert.ok(pageTitleCss.includes("text-wrap:balance;"));
  const firstChapterCss = css.split(".legal-page .legal-content>section{")[1]?.split("}")[0] ?? "";
  assert.ok(firstChapterCss.includes("padding:12px 0 0;"));
  assert.ok(css.includes(".legal-page .legal-content>section+section{margin-top:14px}"));
  const chapterTitleCss = css.split(".legal-page .legal-content h2{")[1]?.split("}")[0] ?? "";
  assert.ok(chapterTitleCss.includes("margin:0 0 15px;"), "Space below chapter titles stays unchanged");
  assert.ok(chapterTitleCss.includes("letter-spacing:-.035em;"));
  assert.ok(chapterTitleCss.includes("line-height:1.18;"));
  const introCss = css.split(".legal-page .legal-intro .lede{")[1]?.split("}")[0] ?? "";
  assert.ok(introCss.includes("max-width:820px;"));
  assert.ok(introCss.includes("margin:0;"));
  assert.equal(css.includes(".legal-page .legal-meta{"), false);
  assert.equal(css.includes(".legal-intro .legal-note"), false);
  assert.equal(css.includes(".legal-page .legal-sources"), false, "Legal references remain a plain editorial list rather than a decorative card");
  assert.ok(css.includes(".legal-controls-placeholder__theme"), "The legal header reserves its final theme-control footprint on first paint");
  assert.ok(css.includes(".legal-controls-placeholder__language"), "The legal header reserves its final language-control footprint on first paint");
  assert.doesNotMatch(css, /--legal-note-bg|--legal-note-line/);
  assert.ok(!css.includes("border-left:2px solid var(--legal-decoration)"));

  assert.match(css, /font-family:Georgia/);
  assert.match(css, /@media\(max-width:700px\)/);
  assert.match(css, /legal-document\{width:calc\(100% - 36px\);padding:18px 0 28px/);
  assert.match(css, /legal-intro\{padding-bottom:18px/);
  assert.match(css, /legal-content>section\{padding-top:10px/);
  assert.match(css, /legal-content>section\+section\{margin-top:10px/);
  assert.match(medium, /padding-top:24px/);
  assert.match(medium, /margin-top:14px/);
  assert.match(wide, /padding-top:28px/);
  assert.match(wide, /padding-bottom:24px/);
  assert.match(wide, /margin-top:14px/);
  assert.match(adaptive, /html\[data-device-class="handheld"\] \.legal-page main \{ width: calc\(100% - 32px\); padding-top: 18px; \}/);
  assert.match(responsive, /\.legal-page main \{ width: calc\(100% - 36px\); padding-top: 18px; \}/);
  assert.match(css, /overflow-x:clip/);
  assert.doesNotMatch(css, /legal-index|overflow-x:auto/);
  assert.doesNotMatch(css, /@import/);
  assert.doesNotMatch(foundation, /legal-page\s+\.notice|legal-page\s+\.contents/);
  assert.match(css, /--legal-muted:#b5beb7/);
  assert.doesNotMatch(css, /--legal-note-bg|--legal-note-line/);
});

test("registration records the exact revisions published by both legal documents", async () => {
  const terms = await read("terms/index.html");
  const privacy = await read("privacy/index.html");
  const submit = await read("assets/js/auth/auth-app.mjs");
  const registration = await read("backend/hub-api/modules/registration-flow.mjs");
  const core = await read("backend/hub-api/index.mjs");
  const termsRevision = "legal-20270101-r3";
  const privacyRevision = "legal-20270101-r4";
  assert.match(terms, new RegExp('data-publication-revision="' + termsRevision + '"'));
  assert.match(privacy, new RegExp('data-publication-revision="' + privacyRevision + '"'));
  assert.match(submit, /termsVersion:\s*"legal-20270101-r3"/);
  assert.match(submit, /privacyVersion:\s*"legal-20270101-r4"/);
  assert.match(registration, /terms_acceptances[\s\S]*?legal-20270101-r3[\s\S]*?legal-20270101-r4/);
  assert.match(registration, /accepted_at,acceptance_source/);
  assert.match(registration, /NOW\(\),'registration'/);
  assert.match(core, /terms_acceptances[\s\S]*?legal-20270101-r3[\s\S]*?legal-20270101-r4[\s\S]*?family_invitation/);
  assert.doesNotMatch(submit + registration + core, /2026-12-26/);
  assert.doesNotMatch(submit + registration + core, /legal-20261229-r2|legal-20261230-r5/);
  assert.match(submit + registration + core, /legal-20270101-r3/);
  assert.match(submit + registration + core, /legal-20270101-r4/);
});

test("legal light and dark theme text and focus colours meet contrast thresholds", async () => {
  const css = await read("assets/css/essential/legal.css");
  const light = css.match(/\.legal-page\s*\{([\s\S]*?)\n\}/)?.[1] || "";
  const dark = css.match(/:root\[data-theme="dark"\] \.legal-page\s*\{([\s\S]*?)\n\}/)?.[1] || "";
  const value = (block, name) => block.match(new RegExp(name + ":\\s*(#[0-9a-f]{6})", "i"))?.[1];
  const lightBackground = value(light, "--legal-bg");
  const darkBackground = value(dark, "--legal-bg");
  assert.ok(lightBackground && darkBackground, "Both theme backgrounds must be defined");
  assert.ok(contrastRatio(value(light, "--legal-soft"), lightBackground) >= 4.5, "Small legal subheadings must meet WCAG AA text contrast");
  assert.ok(contrastRatio(value(light, "--legal-muted"), lightBackground) >= 4.5, "Muted legal text must meet WCAG AA text contrast");
  assert.ok(contrastRatio(value(light, "--legal-decoration"), lightBackground) >= 3, "Light-theme focus indicators must meet non-text contrast");
  assert.ok(contrastRatio(value(dark, "--legal-soft"), darkBackground) >= 4.5, "Dark-theme legal subheadings must meet WCAG AA text contrast");
  assert.ok(contrastRatio(value(dark, "--legal-muted"), darkBackground) >= 4.5, "Dark-theme muted legal text must meet WCAG AA text contrast");
  assert.ok(contrastRatio(value(dark, "--legal-decoration"), darkBackground) >= 3, "Dark-theme focus indicators must meet non-text contrast");
});

test("first-paint dictionaries cover every published legal text and accessible label", async () => {
  const bootstrap = await read("assets/js/shared/legal-first-paint.js");
  const keysLine = bootstrap.match(/const translationKeys = (.+);/);
  const valuesLine = bootstrap.match(/const translationValues = (.+);/);
  assert.ok(keysLine && valuesLine, "The bootstrap exposes compact locale dictionaries");
  const keys = JSON.parse(keysLine[1]);
  const values = JSON.parse(valuesLine[1]);
  const index = new Map(keys.map((key, position) => [key, position]));
  const untranslated = new Set(["Southstabr", "© 2026 Southstabr"]);
  for (const path of ["terms/index.html", "privacy/index.html"]) {
    const html = await read(path);
    const clean = html
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
    const strings = new Set();
    const decode = value => value
      .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    for (const raw of clean.split(/<[^>]+>/g)) {
      const value = decode(raw).replace(/\s+/g, " ").trim();
      if (value.length >= 2 && /[A-Za-z]/.test(value)) strings.add(value);
    }
    for (const attribute of ["placeholder", "aria-label", "aria-description", "title", "alt"]) {
      for (const match of clean.matchAll(new RegExp(attribute + '="([^"]+)"', "gi"))) {
        const value = decode(match[1]).replace(/\s+/g, " ").trim();
        if (/[A-Za-z]/.test(value)) strings.add(value);
      }
    }
    const description = clean.match(/<meta name="description" content="([^"]+)"/i)?.[1];
    if (description) strings.add(decode(description).replace(/\s+/g, " ").trim());
    for (const value of strings) {
      if (untranslated.has(value)) continue;
      const position = index.get(value);
      assert.notEqual(position, undefined, path + " first-paint map is missing: " + value);
      assert.equal(typeof values["pt-BR"][position], "string", path + " Portuguese translation is missing: " + value);
      assert.equal(typeof values["es-AR"][position], "string", path + " Spanish translation is missing: " + value);
    }
  }
});

test("unknown device classes select no optional legal extensions", () => {
  const registry = createRegistry();
  registry.registerGroup("A", { exclusive: true, priority: 90, minScore: 42, switchMargin: 7 });
  registry.registerGroup("B", { exclusive: true, priority: 45, minScore: 38, switchMargin: 5 });
  for (const definition of createLegalExtensionDefinitions("terms")) registry.registerExtension(definition);
  const context = {
    width: 1440, height: 900, viewportHeight: 900, viewportRatio: 1.6,
    deviceClass: "unrecognised", viewportProfile: "wide", orientation: "landscape",
    interactionMode: "fine", theme: "dark", language: "en-CA", kind: "terms"
  };
  const selection = selectExtensions(
    registry.getGroups(), registry.getExtensions(), context, {}, new Set()
  );
  assert.deepEqual(selection.activeIds, []);
});

test("legal first-paint bootstrap resolves the saved locale without waiting for the shared runtime", async () => {
  const bootstrap = await read("assets/js/shared/legal-first-paint.js");
  const runtime = await read("assets/js/shared/language-runtime.js");
  assert.match(bootstrap, /document\.cookie/);
  assert.ok(bootstrap.includes("__Host-southstar.preferences.v2"));
  assert.ok(bootstrap.includes("Secure; SameSite=Lax"));
  assert.equal(runtime.includes("localStorage"), false);
  assert.equal(runtime.includes("coreRequest"), false);
  assert.equal(runtime.includes("/preferences/language"), false);
  assert.equal(runtime.includes("/preferences/theme"), false);
  assert.match(bootstrap, /MutationObserver/);
  assert.match(bootstrap, /root\.lang = locale/);
  assert.match(bootstrap, /__SOUTHSTABR_LEGAL_BOOTSTRAP_SOURCES__/);
  assert.match(runtime, /legalBootstrapSources\?\.text\?\.get/);
  assert.match(runtime, /legalBootstrapSources\?\.attributes\?\.get/);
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
  assert.match(engine, /essentialIndependent\s*:/);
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
    "assets/js/register/api.js"
  ]) assert.match(await read(file), /core-api\.js/);
  assert.match(await read("assets/js/shared/language-runtime.js"), /preferences-cookie\.js/);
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

test("the public page journey uses an immediate boundary cue and one deliberate upward pull", async () => {
  const home = await read("index.html");
  const privacy = await read("privacy/index.html");
  const terms = await read("terms/index.html");
  const register = await read("register/index.html");
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  const styles = await read("assets/css/essential/public-page-journey.css");

  for (const [path, html] of [["index.html", home], ["privacy/index.html", privacy], ["terms/index.html", terms]]) {
assert.ok(html.includes("/assets/css/essential/public-page-journey.css?v="), path + " loads the circular journey indicator and transition styles");
    assert.ok(html.includes("public-page-journey.mjs?v=southstabr-folio-journey-v8"), path + " loads the current gesture controller");
    assert.equal(html.includes("journey-actions"), false, path + " contains no continuation button");
    assert.equal(html.includes("journey-next-link"), false, path + " contains no continuation button");
  }

assert.ok(register.includes("/assets/css/essential/public-page-journey.css?v="), "Registration receives the incoming-page animation");
  assert.equal(register.includes("public-page-journey.mjs"), false, "Registration does not load the gesture module");

  assert.ok(journey.includes('["/", "/privacy/"]'), "The homepage continues to Privacy first");
  assert.ok(journey.includes('["/privacy", "/terms/"]'), "Privacy continues to Terms");
  assert.ok(journey.includes('["/terms", "/register/"]'), "Terms continues to registration");
  assert.ok(journey.includes("HOME_PULL_MIN_DISTANCE_PX = 72"), "The homepage keeps a deliberate but accessible pull minimum");
  assert.ok(journey.includes("LEGAL_PULL_MIN_DISTANCE_PX = 118") && journey.includes("LEGAL_PULL_MAX_DISTANCE_PX = 152"), "Legal pages require a more deliberate pull");
  assert.ok(journey.includes("function showBoundaryIndicator()"), "The indicator can appear when the page reaches its boundary");
  assert.ok(journey.includes("function updateBoundaryIndicator()"), "Boundary state is recalculated as the page scrolls");
  assert.ok(journey.includes("window.requestAnimationFrame(() =>") && journey.includes("document.fonts?.ready"), "The initial boundary state is checked after layout settles");
  assert.ok(journey.includes("window.addEventListener(\"scroll\", updateBoundaryIndicator"), "The indicator reacts immediately to scrolling");
  assert.ok(journey.includes("if (gesture.upwardDistance >= gesture.threshold && isAtDocumentEnd())"), "Crossing the pull threshold at the page end starts navigation immediately");
  assert.doesNotMatch(journey, /pullDuration|renderProgress|percentage/, "The pull has no timed or percentage-based progress phase");
  assert.doesNotMatch(journey, /RAPID_ATTEMPT|INERTIA_INTENT|rapidAttempts|inertiaCandidate/, "No repeated-attempt or inertia quarantine remains");
  assert.ok(journey.includes("arrivedFromJourney"), "The destination consumes the forward-navigation handoff");
  assert.ok(journey.includes("sessionStorage.removeItem(STORAGE_KEY)"), "The destination consumes the handoff only once");
  assert.ok(journey.includes("consumeEarlyJourneyIntent"), "A first-load gesture captured before module startup is consumed");
  assert.ok(journey.includes("journey-indicator__ring"), "The gesture uses the original circular progress ring");
  assert.ok(journey.includes("Pull up to continue"), "The indicator includes concise adjacent guidance");
  assert.ok(styles.includes(".journey-indicator { display: none !important; }"), "The gesture affordance is hidden without disabling pull navigation");
  assert.ok(styles.includes("body.home-page > main") && styles.includes("body.legal-page > main") && styles.includes("body.home-page > footer") && styles.includes("body.legal-page > footer"), "The page content and footer participate in the coordinated transition");
  assert.ok(styles.includes("opacity: 0 !important"), "The outgoing interface fades out while moving upward");
  assert.ok(styles.includes("opacity: 0;"), "The incoming interface fades in while moving upward");
  assert.ok(journey.includes("touchend"), "Releasing before the threshold cancels the gesture");
  assert.equal(journey.includes('closest("a,button'), false, "A gesture may begin on a footer link rather than being rejected");
  assert.ok(journey.includes("NAVIGATION_WATCHDOG_MS = 6500"), "A blocked navigation restores the original page");
  assert.ok(journey.includes("PREFLIGHT_TIMEOUT_MS = 6500"), "A missing destination times out before the current page leaves");
  assert.ok(journey.includes("response.status !== 200"), "A failed next-page response is rejected before navigation");
  assert.ok(journey.includes('navigationType() === "back_forward"'), "Back/Forward restores the page instead of leaving a stale exit state");
  for (const label of ["Continue to Terms", "Continue to Privacy", "Continue to your account", "journey-status", "journey-actions", "journey-next-link"]) {
    assert.equal(journey.includes(label), false, "No textual continuation control remains: " + label);
  }
  assert.ok(journey.includes('class="journey-indicator__arrow" aria-hidden="true"'), "The arrow is decorative and contains no instructional text");
  assert.ok(styles.includes("@keyframes southstabr-folio-arrival"), "Incoming pages rise from below");
  assert.ok(styles.includes("translate3d(0,-7.5vh,0)"), "Outgoing pages move up and out of view");
});