import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const pages = ["index.html","404.html","account/index.html","dashboard/index.html","privacy/index.html","register/index.html","renewal/index.html","terms/index.html"];
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const guardSource = await read("assets/js/shared/tv-access-guard.js");

function runGuard({
  userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  pathname = "/", width = 1920, height = 1080, maxTouchPoints = 0,
  formFactors = null, language = "en-US", timeZone = "America/Fortaleza", cookie = "",
  storage = {}, visualWidth = width, visualHeight = height, visualLeft = 0, visualTop = 0
} = {}) {
  const attributes = {};
  const styleValues = {};
  let replacement = null;
  const root = {
    clientWidth: width,
    style: { colorScheme: "", setProperty(name, value) { styleValues[name] = value; } },
    dataset: {}, lang: "en-CA",
    setAttribute(name, value) { attributes[name] = value; }
  };
  const location = {
    pathname, href: "https://southstabr.github.io" + pathname,
    origin: "https://southstabr.github.io", replace(url) { replacement = url; }
  };
  const listeners = {};
  const window = {
    screen: { width, height, availWidth: width, availHeight: height },
    innerWidth: width, innerHeight: height, devicePixelRatio: 1, location,
    addEventListener(name, callback) { listeners[name] = callback; },
    visualViewport: {
      width: visualWidth, height: visualHeight,
      offsetLeft: visualLeft, offsetTop: visualTop,
      addEventListener(name, callback) { listeners["visualViewport:" + name] = callback; }
    }
  };
  const navigator = {
    userAgent, language, languages: [language], maxTouchPoints,
    userAgentData: formFactors ? { formFactors } : null
  };
  const document = {
    cookie, documentElement: root,
    head: { appendChild(element) { this.redirectStyle = element; } },
    createElement() { return { textContent: "" }; }
  };
  const IntlMock = { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }) };
  const localStorage = { getItem(key) { return Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null; } };
  vm.runInNewContext(guardSource, { document, navigator, window, localStorage, Intl: IntlMock, Number, Math, String, JSON });
  return { attributes, styleValues, replacement, root, window, document, listeners };
}
function makeCookie(language, theme = "light") {
  return "__Host-southstar.preferences.v2=" + encodeURIComponent(JSON.stringify({ v: 2, language, theme }));
}

test("all site HTML areas load the TV gate before their page content", async () => {
  for (const path of pages) {
    const html = await read(path);
    const guardAt = html.indexOf("/assets/js/shared/tv-access-guard.js");
    const viewportAt = html.indexOf('name="viewport"');
    const bodyAt = html.indexOf("<body");
    assert.ok(guardAt >= 0 && guardAt > viewportAt && guardAt < bodyAt, path + " loads the gate before the body");
  }
});

test("the TV guide is an isolated, full-screen view with zoom-aware sizing", async () => {
  const html = await read("index.html");
  const css = await read("assets/css/tv-experience.css");
  assert.ok(html.includes('id="tv-experience"'));
  assert.ok(html.includes("tv-experience.js"));
  assert.ok(html.includes("southstabr-tv-qr.svg"));
  assert.match(css, /height:\s*var\(--tv-viewport-height, 100dvh\)/);
  assert.match(css, /position:\s*fixed/);
  assert.match(css, /left:\s*var\(--tv-viewport-left/);
  assert.match(css, /grid-template-columns:\s*minmax\(0, 1\.08fr\) minmax\(0, \.82fr\)/);
  assert.doesNotMatch(css, /@media\s*\(max-width/);
  assert.match(css, /--tv-scale/);
  assert.doesNotMatch(css, /--tv-scale:\\s*1;/);
  assert.match(css, /body > :not\(#tv-experience\)/);
});

test("the bundled QR is a local SVG with the canonical homepage link", async () => {
  const html = await read("index.html");
  const qr = await read("assets/brand/southstabr-tv-qr.svg");
  assert.ok(html.includes("/assets/brand/southstabr-tv-qr.svg"));
  assert.ok(qr.startsWith("<svg"));
  assert.match(qr, /viewBox="0 0 41 41"/);
  assert.match(qr, /role="img"/);
  assert.match(qr, /aria-label="QR code for https:\/\/southstabr\.github\.io\//);
  assert.match(qr, /<rect width="41" height="41" fill="#fff"\/>/);
  assert.match(qr, /<path d="M4 4h7v1H4z/);
  assert.doesNotMatch(qr, /<image\b|<script\b/i);
});

test("TV devices stay on the homepage and use the Brazilian default locale", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 SamsungBrowser/5.0",
    pathname: "/", language: "en-US", timeZone: "America/Fortaleza"
  });
  assert.equal(result.attributes["data-tv-mode"], "true");
  assert.equal(result.window.__SOUTHSTABR_TV_MODE__, true);
  assert.equal(result.replacement, null);
  assert.equal(result.root.lang, "pt-BR");
  assert.equal(result.root.dataset.tvLanguage, "pt-BR");
  assert.equal(result.styleValues["--tv-scale"], "1.0000");
});

test("a saved language preference overrides the regional TV default", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0)",
    language: "pt-BR", timeZone: "America/Fortaleza", cookie: makeCookie("en-CA", "dark")
  });
  assert.equal(result.root.lang, "en-CA");
  assert.equal(result.root.dataset.tvLanguage, "en-CA");
});


test("legacy browser language settings are retained when no preference cookie exists", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)",
    language: "pt-BR",
    timeZone: "America/Fortaleza",
    storage: {
      "southstar.language.preference.v1": JSON.stringify({ locale: "en-CA" }),
      "southstar.theme.preference.v1": "dark"
    }
  });
  assert.equal(result.root.lang, "en-CA");
  assert.equal(result.root.dataset.tvLanguage, "en-CA");
});

test("Brazilian timezone overrides a generic English smart-TV browser language", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)", language: "en-US", timeZone: "America/Fortaleza"
  });
  assert.equal(result.root.lang, "pt-BR");
});

test("Argentine timezone and recognised browser languages select supported locales", () => {
  const argentine = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)", language: "en-US",
    timeZone: "America/Argentina/Buenos_Aires"
  });
  assert.equal(argentine.root.lang, "es-AR");
  const portuguese = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)", language: "pt-PT", timeZone: "Etc/UTC"
  });
  assert.equal(portuguese.root.lang, "pt-BR");
});

test("common television platforms are detected from user-agent signatures", () => {
  const agents = [
    "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36",
    "Mozilla/5.0 (Linux; Android 9; AFTT Build/PS7292) AppleWebKit/537.36",
    "Mozilla/5.0 (Linux; Android 11; BRAVIA 4K) AppleWebKit/537.36",
    "Mozilla/5.0 (HbbTV/1.6.1; SmartTV) AppleWebKit/537.36",
    "Mozilla/5.0 (Roku/DVP-10.0) AppleWebKit/537.36",
    "Mozilla/5.0 (AppleTV; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
    "Mozilla/5.0 (Tizen 6.0) AppleWebKit/537.36"
  ];
  for (const userAgent of agents) {
    const result = runGuard({ userAgent, pathname: "/terms/" });
    assert.equal(result.replacement, "https://southstabr.github.io/", userAgent);
    assert.equal(result.attributes["data-tv-redirecting"], "true", userAgent);
  }
});

test("generic Android TV browsers are detected using large landscape display geometry", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (Linux; Android 12; 4K) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
    width: 1280, height: 720, maxTouchPoints: 0, pathname: "/dashboard/"
  });
  assert.equal(result.replacement, "https://southstabr.github.io/");
});

test("a declared TV form factor is honoured when the user agent is unknown", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
    formFactors: ["Desktop", "TV"], pathname: "/account/"
  });
  assert.equal(result.replacement, "https://southstabr.github.io/");
});

test("all non-homepage paths, including the custom 404 page, route to the canonical URL", async () => {
  for (const pathname of ["/account/", "/register/", "/dashboard/", "/privacy/", "/terms/", "/unknown/path/", "/404.html"]) {
    const result = runGuard({ userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)", pathname });
    assert.equal(result.replacement, "https://southstabr.github.io/", pathname);
  }
});

test("TV scale follows viewport dimensions and browser zoom", () => {
  const zoomed = runGuard({ userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)", width: 960, height: 540 });
  assert.equal(zoomed.styleValues["--tv-scale"], "0.5000");
  assert.equal(zoomed.root.dataset.tvViewport, "960x540");
  const television4K = runGuard({ userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)", width: 3840, height: 2160 });
  assert.equal(television4K.styleValues["--tv-scale"], "2.0000");
  const compactTV = runGuard({ userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)", width: 1280, height: 720 });
  assert.equal(compactTV.styleValues["--tv-scale"], "0.6667");
});


test("TV scale follows the actually visible viewport when browser zoom changes it", () => {
  const zoomed = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)",
    width: 1920, height: 1080,
    visualWidth: 960, visualHeight: 540,
    visualLeft: 24, visualTop: 12
  });
  assert.equal(zoomed.styleValues["--tv-scale"], "0.5000");
  assert.equal(zoomed.styleValues["--tv-viewport-width"], "960.00px");
  assert.equal(zoomed.styleValues["--tv-viewport-height"], "540.00px");
  assert.equal(zoomed.styleValues["--tv-viewport-left"], "24.00px");
  assert.equal(zoomed.styleValues["--tv-viewport-top"], "12.00px");
  assert.equal(zoomed.root.dataset.tvViewport, "960x540");
});

test("non-television desktops, phones and multi-touch tablets are not blocked", () => {
  const desktop = runGuard();
  assert.deepEqual(desktop.attributes, {});
  assert.equal(desktop.replacement, null);
  const phone = runGuard({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile",
    width: 1920, height: 1080, maxTouchPoints: 5
  });
  assert.deepEqual(phone.attributes, {});
  const tablet = runGuard({
    userAgent: "Mozilla/5.0 (Linux; Android 14; Tablet; SM-X900) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
    width: 2560, height: 1600, maxTouchPoints: 10
  });
  assert.deepEqual(tablet.attributes, {});
  const samsungTablet = runGuard({
    userAgent: "Mozilla/5.0 (Linux; Android 14; SM-X900) AppleWebKit/537.36 SamsungBrowser/27.0",
    width: 1920, height: 1080, maxTouchPoints: 10
  });
  assert.deepEqual(samsungTablet.attributes, {});
});

test("every TV copy key has a translation in Portuguese, Spanish and Canadian English", async () => {
  const html = await read("index.html");
  const script = await read("assets/js/shared/tv-experience.js");
  const keys = [...html.matchAll(/data-tv-copy="([^"]+)"/g)].map(match => match[1]);
  const localeStart = script.indexOf("var copy = {");
  const namesStart = script.indexOf("var names =", localeStart);
  assert.ok(localeStart >= 0 && namesStart > localeStart, "The dedicated TV locale map exists");
  const localeMap = script.slice(localeStart, namesStart);
  for (const locale of ["pt-BR", "es-AR", "en-CA"]) {
    const localeIndex = localeMap.indexOf('"' + locale + '":');
    assert.ok(localeIndex >= 0, "Missing TV locale " + locale);
    const nextLocale = ["pt-BR", "es-AR", "en-CA"].find(next => localeMap.indexOf('"' + next + '":', localeIndex + 1) >= 0);
    const localeEnd = nextLocale ? localeMap.indexOf('"' + nextLocale + '":', localeIndex + 1) : localeMap.length;
    const localeCopy = localeMap.slice(localeIndex, localeEnd);
    for (const key of keys) {
      const keyMarker = '"' + key + '":';
      const keyIndex = localeCopy.indexOf(keyMarker);
      assert.ok(keyIndex >= 0, locale + " is missing key " + key);
      const value = localeCopy.slice(keyIndex + keyMarker.length).trimStart();
      assert.ok(value.startsWith('"'), locale + " has no text value for " + key);
    }
  }
  assert.ok(script.includes('addEventListener("click"'));
  assert.match(script, /saveLocale/);
});


test("TV routes skip external font preconnects and stylesheets", async () => {
  for (const path of ["index.html","account/index.html","dashboard/index.html","privacy/index.html","register/index.html","renewal/index.html","terms/index.html"]) {
    const html = await read(path);
    assert.equal(html.includes('<link rel="preconnect" href="https://fonts.'), false, path);
    assert.equal(html.includes('<link href="https://fonts.googleapis.com/css2'), false, path);
    assert.ok(html.includes('if (document.documentElement.dataset.tvMode === "true") return;'), path);
  }
});

test("TV mode blocks off-site links and scripted pop-ups from its screen", async () => {
  const script = await read("assets/js/shared/tv-experience.js");
  assert.match(script, /function canonicalHome/);
  assert.match(script, /event\.stopImmediatePropagation\(\)/);
  assert.match(script, /window\.open = function/);
  assert.match(script, /https:\/\/southstabr\.github\.io\//);
});
