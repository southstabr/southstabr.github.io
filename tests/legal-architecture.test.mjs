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
    assert.match(intro, /fourth revision/);
    assert.match(intro, /last updated on 30 December 2026/);
    assert.doesNotMatch(html, /<section id="contact">/);
    assert.equal(html.includes('href="/">Home</a>'), false);
    assert.match(html, /id="policy-content" class="legal-content"/);
    if(path==="terms/index.html")assert.match(html,/Southstabr does not initiate direct bank-account debits/,"Terms distinguish separate checkout payments from direct bank debits");
    if(path==="privacy/index.html")assert.match(html,/Southstabr does not initiate direct debits from bank accounts/,"Privacy notice explains that Southstabr does not initiate bank debits");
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
    assert.match(html, /data-publication-revision="legal-20261230-r4"/);
    assert.match(html, /legal-first-paint\.js\?v=southstabr-family-disclosures-v13/);
    assert.ok(html.indexOf("legal-first-paint.js") < html.indexOf("global-compatibility.js"), "The synchronous locale bootstrap runs before the deferred shared runtime");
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
  const revision = "legal-20261230-r4";
  assert.match(terms, new RegExp('data-publication-revision="' + revision + '"'));
  assert.match(privacy, new RegExp('data-publication-revision="' + revision + '"'));
  assert.match(submit, /termsVersion:\s*"legal-20261230-r4"/);
  assert.match(submit, /privacyVersion:\s*"legal-20261230-r4"/);
  assert.match(registration, /terms_acceptances[\s\S]*?legal-20261230-r4/);
  assert.match(registration, /accepted_at,acceptance_source/);
  assert.match(registration, /NOW\(\),'registration'/);
  assert.match(core, /terms_acceptances[\s\S]*?legal-20261230-r4[\s\S]*?legal-20261230-r4[\s\S]*?family_invitation/);
  assert.doesNotMatch(submit + registration + core, /2026-12-26/);
  assert.doesNotMatch(submit + registration + core, /2026-12-28-r2/);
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

test("the public page journey is a silent upward gesture ending at registration", async () => {
  const home = await read("index.html");
  const privacy = await read("privacy/index.html");
  const terms = await read("terms/index.html");
  const register = await read("register/index.html");
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  const styles = await read("assets/css/essential/public-page-journey.css");

  for (const [path, html] of [["index.html", home], ["privacy/index.html", privacy], ["terms/index.html", terms]]) {
    assert.ok(html.includes("public-page-journey.css?v=southstabr-circular-journey-v7"), path + " loads the circular journey indicator and transition styles");
    assert.ok(html.includes("public-page-journey.mjs?v=southstabr-circular-journey-v7"), path + " loads the gesture module");
    assert.equal(html.includes("journey-actions"), false, path + " contains no continuation button");
    assert.equal(html.includes("journey-next-link"), false, path + " contains no continuation button");
  }

  assert.ok(register.includes("public-page-journey.css?v=southstabr-circular-journey-v7"), "Registration receives the incoming-page animation");
  assert.equal(register.includes("public-page-journey.mjs"), false, "Registration does not load the gesture module");

  assert.ok(journey.includes('["/", "/privacy/"]'), "The homepage continues to Privacy first");
  assert.ok(journey.includes('["/privacy", "/terms/"]'), "Privacy continues to Terms");
  assert.ok(journey.includes('["/terms", "/register/"]'), "Terms continues to registration");
  assert.ok(journey.includes("MIN_GESTURE_DURATION_MS = 200"), "Fast intentional gestures can complete in as little as 200 milliseconds");
  assert.ok(journey.includes("MAX_GESTURE_DURATION_MS = 2000"), "Slow intentional gestures retain a two-second baseline");
  assert.ok(journey.includes("gesture.durationMs"), "The required duration adapts continuously to finger velocity");
  assert.ok(journey.includes("gesture.smoothedVelocity"), "Velocity is smoothed to prevent abrupt progress changes");
  assert.ok(journey.includes("window.visualViewport?.height"), "Gesture sensitivity is normalised to the visible screen height");
  assert.ok(journey.includes("gesture.recentDistance / viewportHeight"), "Finger travel is evaluated as a proportion of the screen");
  assert.ok(journey.includes("acceleration = instantaneousVelocity - previousVelocity"), "Acceleration during the same swipe updates intent");
  assert.ok(journey.includes("const durationBlend = targetDuration < gesture.durationMs ? 0.72 : 0.28"), "Increasing speed shortens the duration promptly while deceleration stays smooth");
  assert.ok(journey.includes("INTENT_SAMPLE_WINDOW_MS = 420"), "Recent movement before reaching the page end contributes to intent");
  assert.ok(journey.includes("MIN_MEANINGFUL_UPWARD_DELTA = 1.25"), "Small finger tremors do not count as intentional movement");
  assert.ok(journey.includes("if (!isAtDocumentEnd() || !meaningfulUpwardMove) return;"), "A fast scroll can reach the document end before the upward journey activates");
  assert.ok(journey.includes("if (progress >= 1) navigateForward();"), "Navigation starts on the same movement event that fills the ring, without another pull");
  assert.ok(journey.includes("arrivedFromJourney"), "The destination consumes the forward-navigation handoff");
  assert.ok(journey.includes("sessionStorage.removeItem(STORAGE_KEY)"), "The destination consumes the handoff only once");
  assert.ok(journey.includes("MAX_MOVEMENT_GAP_MS = 900"), "A single fast flick remains measurable when the browser coalesces touch events");
  assert.ok(journey.includes("MAX_COUNTED_INTERVAL_MS = 150"), "Long pauses never inflate active gesture time");
  assert.ok(journey.includes("touchmove"), "Progress is driven by moving touch input");
  assert.ok(journey.includes("activeMovementMs / gesture.durationMs"), "Progress follows active movement time and the adaptive duration");
  assert.ok(journey.includes("const distanceProgress = Math.min(1, screenTravel / Math.max(1, intentDistance))"), "A fast, deliberate screen sweep can complete without waiting for extra touch events");
  assert.ok(journey.includes("Math.max(timeProgress, distanceProgress)"), "Progress responds to either sustained movement or a decisive fast swipe");
  assert.ok(journey.includes("const progress = gesture.upwardDistance > 0"), "Only actual upward movement can advance the gesture");
  assert.ok(journey.includes("const intentDistance = viewportHeight * (0.52 - velocityScore * 0.36)"), "The distance needed to complete shrinks as the user accelerates");
  assert.ok(journey.includes("INERTIA_INTENT_WINDOW_MS = 1700"), "Fast downward flick intent survives briefly after touch release");
  assert.ok(journey.includes("if (!movedDownward || !isAtDocumentEnd()) return;"), "Native inertial scrolling triggers the next page as it reaches the bottom");
  assert.ok(journey.includes("RAPID_ATTEMPT_THRESHOLD = 3"), "Three consecutive fast upward attempts are recognised as deliberate navigation");
  assert.ok(journey.includes("window.setTimeout(() => navigateForward(), 50)"), "The third rapid attempt completes the ring in approximately 50 milliseconds");
  assert.ok(journey.includes("consumeEarlyJourneyIntent"), "A fast first-load scroll captured before module startup is consumed when the journey becomes ready");
  assert.ok(journey.includes("journey-indicator__ring"), "The gesture uses the original circular progress ring");
  assert.ok(journey.includes("Pull up to continue"), "The indicator includes concise adjacent guidance");
  assert.ok(styles.includes("conic-gradient"), "The ring fills smoothly as the gesture progresses");
  assert.ok(styles.includes('body > *:not(script):not(style)'), "Every direct page interface element, including the indicator, participates in the exit and entrance transition");
  assert.ok(styles.includes("opacity: 0 !important"), "The outgoing interface fades out while moving upward");
  assert.ok(styles.includes("opacity: 0;"), "The incoming interface fades in while moving upward");
  assert.ok(journey.includes("touchend"), "Releasing early cancels rather than completes the gesture");
  assert.equal(journey.includes('closest("a,button'), false, "A gesture may begin on a footer link rather than being rejected");
  assert.ok(journey.includes("NAVIGATION_WATCHDOG_MS = 6500"), "A blocked navigation restores the original page");
  assert.ok(journey.includes("PREFLIGHT_TIMEOUT_MS = 6500"), "A missing destination times out before the current page leaves");
  assert.ok(journey.includes("response.status !== 200"), "A failed next-page response is rejected before navigation");
  assert.ok(journey.includes('navigationType() === "back_forward"'), "Back/Forward restores the page instead of leaving a stale exit state");
  for (const label of ["Continue to Terms", "Continue to Privacy", "Continue to your account", "journey-status", "journey-actions", "journey-next-link"]) {
    assert.equal(journey.includes(label), false, "No textual continuation control remains: " + label);
  }
  assert.ok(journey.includes('class="journey-indicator__arrow" aria-hidden="true"'), "The arrow is decorative and contains no instructional text");
  assert.ok(styles.includes("@keyframes page-journey-enter"), "Incoming pages rise from below");
  assert.ok(styles.includes("translate3d(0,-105vh,0)"), "Outgoing pages move up and out of view");
});