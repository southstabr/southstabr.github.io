import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const pages = [
  "index.html",
  "account/index.html",
  "dashboard/index.html",
  "privacy/index.html",
  "register/index.html",
  "renewal/index.html",
  "terms/index.html"
];
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const guardSource = await read("assets/js/shared/tv-access-guard.js");

function runGuard({
  userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  pathname = "/",
  width = 1920,
  height = 1080,
  maxTouchPoints = 0,
  formFactors = null
} = {}) {
  const attributes = {};
  let replacement = null;
  const root = {
    style: {},
    setAttribute(name, value) { attributes[name] = value; }
  };
  const location = {
    pathname,
    replace(url) { replacement = url; }
  };
  const window = {
    screen: { width, height },
    location
  };
  const navigator = {
    userAgent,
    maxTouchPoints,
    userAgentData: formFactors ? { formFactors } : null
  };
  const document = {
    documentElement: root,
    head: { appendChild(element) { this.redirectStyle = element; } },
    createElement() { return { textContent: "" }; }
  };

  vm.runInNewContext(guardSource, { document, navigator, window });

  return { attributes, replacement, root, window };
}

test("all existing HTML areas install the shared TV gate in the head", async () => {
  for (const path of pages) {
    const html = await read(path);
    const guardAt = html.indexOf('/assets/js/shared/tv-access-guard.js');
    const viewportAt = html.indexOf('name="viewport"');
    const bodyAt = html.indexOf("<body");
    assert.ok(guardAt > viewportAt && guardAt < bodyAt, path + " loads the gate after viewport metadata and before the page body");
  }
});

test("the homepage contains a separate TV-only experience and local QR asset", async () => {
  const html = await read("index.html");
  const css = await read("assets/css/tv-experience.css");
  const qr = await read("assets/brand/southstabr-tv-qr.svg");
  assert.ok(html.includes('id="tv-experience"'));
  assert.ok(html.includes("/assets/css/tv-experience.css"));
  assert.ok(html.includes("/assets/brand/southstabr-tv-qr.svg"));
  assert.match(css, /body > :not\(#tv-experience\)/);
  assert.match(css, /100dvh/);
  assert.ok(qr.startsWith("<svg"));
  assert.ok(qr.includes('aria-label="QR code for https://southstabr.github.io/"'));
  assert.match(qr, /<path d="/);
  assert.doesNotMatch(qr, /<image\b|<script\b/i);
});

test("a Smart TV user agent stays on the homepage and activates the TV-only view", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 SamsungBrowser/5.0",
    pathname: "/"
  });
  assert.equal(result.attributes["data-tv-mode"], "true");
  assert.equal(result.window.__SOUTHSTABR_TV_MODE__, true);
  assert.equal(result.replacement, null);
  assert.equal(result.root.style.colorScheme, "dark");
});

test("common television platforms are detected from their user-agent signatures", () => {
  const agents = [
    "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36",
    "Mozilla/5.0 (Linux; Android 9; AFTT Build/PS7292) AppleWebKit/537.36",
    "Mozilla/5.0 (Linux; Android 11; BRAVIA 4K) AppleWebKit/537.36",
    "Mozilla/5.0 (HbbTV/1.6.1; SmartTV) AppleWebKit/537.36",
    "Mozilla/5.0 (Roku/DVP-10.0) AppleWebKit/537.36",
    "Mozilla/5.0 (AppleTV; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15"
  ];
  for (const userAgent of agents) {
    const result = runGuard({ userAgent, pathname: "/terms/" });
    assert.equal(result.replacement, "https://southstabr.github.io/", userAgent);
    assert.equal(result.attributes["data-tv-redirecting"], "true", userAgent);
  }
});

test("Android TV browsers with generic Android user agents are detected from large-screen geometry", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (Linux; Android 12; 4K) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
    width: 1280,
    height: 720,
    maxTouchPoints: 0,
    pathname: "/dashboard/"
  });
  assert.equal(result.replacement, "https://southstabr.github.io/");
});

test("nested routes and index.html paths are normalised before the TV redirect decision", () => {
  const nested = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)",
    pathname: "/register/index.html"
  });
  assert.equal(nested.replacement, "https://southstabr.github.io/");

  const homepage = runGuard({
    userAgent: "Mozilla/5.0 (SMART-TV; Tizen 6.0)",
    pathname: "/index.html"
  });
  assert.equal(homepage.attributes["data-tv-mode"], "true");
  assert.equal(homepage.replacement, null);
});

test("desktop computers, phones and multi-touch tablets are not mistaken for TVs", () => {
  const desktop = runGuard();
  assert.deepEqual(desktop.attributes, {});
  assert.equal(desktop.replacement, null);

  const phone = runGuard({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile",
    width: 1920,
    height: 1080,
    maxTouchPoints: 5
  });
  assert.deepEqual(phone.attributes, {});

  const tablet = runGuard({
    userAgent: "Mozilla/5.0 (Linux; Android 14; Tablet; SM-X900) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
    width: 2560,
    height: 1600,
    maxTouchPoints: 10
  });
  assert.deepEqual(tablet.attributes, {});
});

test("the browser's explicit TV form factor is honoured even without a known user agent", () => {
  const result = runGuard({
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
    formFactors: ["Desktop", "TV"],
    pathname: "/account/"
  });
  assert.equal(result.replacement, "https://southstabr.github.io/");
});
