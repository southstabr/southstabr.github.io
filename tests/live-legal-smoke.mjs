import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const origin = "https://southstabr.github.io";
const revision = "legal-20261228-r1";
const documents = [
  {
    name: "privacy",
    path: "/privacy/",
    sections: 12,
    ptHeading: "Aviso de Privacidade.",
    esHeading: "Aviso de Privacidad.",
    ptTitle: "Aviso de Privacidade | SOUTHSTABR",
    esTitle: "Aviso de Privacidad | SOUTHSTABR"
  },
  {
    name: "terms",
    path: "/terms/",
    sections: 14,
    ptHeading: "Termos de Serviço.",
    esHeading: "Términos del Servicio.",
    ptTitle: "Termos de Serviço | SOUTHSTABR",
    esTitle: "Términos del Servicio | SOUTHSTABR"
  }
];

await mkdir("artifacts/legal-pages", { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  for (const document of documents) {
    const context = await browser.newContext({
      locale: "en-CA",
      timezoneId: "America/Toronto",
      viewport: { width: 1440, height: 960 }
    });
    const page = await context.newPage();
    const browserErrors = [];
    const failedFirstPartyResponses = [];

    page.on("pageerror", error => browserErrors.push("uncaught: " + error.message));
    page.on("console", message => {
      const url = message.location().url || "";
      if (message.type() === "error" && (!url || url.startsWith(origin))) {
        browserErrors.push("console: " + message.text());
      }
    });
    page.on("response", response => {
      if (response.url().startsWith(origin) && response.status() >= 400) {
        failedFirstPartyResponses.push(response.status() + " " + response.url());
      }
    });

    const response = await page.goto(origin + document.path, { waitUntil: "domcontentloaded" });
    assert.equal(response?.status(), 200, document.path + " must return HTTP 200");
    await page.waitForFunction(() => Boolean(window.SouthstarLanguage?.ready));
    await page.evaluate(() => window.SouthstarLanguage.ready);
    await page.waitForFunction(() => document.body.dataset.legalCentralizer === "ready");

    assert.equal(
      await page.locator("body").getAttribute("data-publication-revision"),
      revision,
      document.path + " must serve the current publication revision"
    );
    const selector = page.locator(".language-switcher-host");
    await selector.waitFor({ state: "visible" });
    assert.equal(await page.locator(".legal-content > section").count(), document.sections);
    assert.equal(await page.locator(".legal-index").count(), 1, "Each policy page must render its reading guide");
    assert.equal(await page.locator(".legal-layout").evaluate(element => getComputedStyle(element).display), "grid", "Wide screens use the adaptive reading layout");
    assert.equal(await page.locator(".legal-content p").first().evaluate(element => getComputedStyle(element).wordBreak), "normal");
    assert.equal(await page.locator(".legal-content p").first().evaluate(element => getComputedStyle(element).hyphens), "none");

    await page.screenshot({
      path: "artifacts/legal-pages/" + document.name + "-desktop.png",
      fullPage: true
    });

    await selector.evaluate(element => element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    const darkText = await page.locator(".legal-content p").first().evaluate(element => getComputedStyle(element).color);
    assert.ok(darkText !== "rgba(0, 0, 0, 0)" && darkText !== "rgb(0, 0, 0)", document.path + " must retain visible dark-theme body text");
    await page.screenshot({
      path: "artifacts/legal-pages/" + document.name + "-dark.png",
      fullPage: true
    });

    await selector.evaluate(element => element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
    await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").click());
    await selector.evaluate(element => element.shadowRoot.querySelector('[data-language="pt-BR"]').click());
    await page.waitForFunction(() => document.documentElement.lang === "pt-BR");
    await page.waitForFunction(expected => document.querySelector("h1")?.textContent.trim() === expected, document.ptHeading);
    await page.waitForFunction(expected => document.title === expected, document.ptTitle);

    await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").click());
    await selector.evaluate(element => element.shadowRoot.querySelector('[data-language="es-AR"]').click());
    await page.waitForFunction(() => document.documentElement.lang === "es-AR");
    await page.waitForFunction(expected => document.querySelector("h1")?.textContent.trim() === expected, document.esHeading);
    await page.waitForFunction(expected => document.title === expected, document.esTitle);

    await page.setViewportSize({ width: 390, height: 780 });
    await page.waitForFunction(() => !document.querySelector('link[data-legal-extension="wide-reading"]'));
    assert.equal(await page.locator(".legal-index").count(), 1, "The mobile document retains its reading guide");
    assert.equal(await page.locator(".legal-layout").evaluate(element => getComputedStyle(element).display), "block");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
      true,
      document.path + " must not overflow horizontally on mobile"
    );
    await page.screenshot({
      path: "artifacts/legal-pages/" + document.name + "-mobile.png",
      fullPage: true
    });

    assert.deepEqual(browserErrors, [], document.path + " produced first-party browser errors: " + browserErrors.join(" | "));
    assert.deepEqual(failedFirstPartyResponses, [], document.path + " had failed first-party requests: " + failedFirstPartyResponses.join(" | "));
    console.log("Live legal page verified in Chromium: " + document.path + " revision " + revision + ", HTTP 200, themes, locales, mobile layout, and no first-party browser errors.");
    await context.close();
  }
} finally {
  await browser.close();
}
