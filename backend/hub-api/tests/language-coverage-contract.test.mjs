import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SOUTHSTAR_LANGUAGE_CATALOGS } from "../../../assets/js/shared/language-catalogs.js";

const pages = [
  "index.html",
  "account/index.html",
  "register/index.html",
  "dashboard/index.html",
  "renewal/index.html",
  "privacy/index.html",
  "terms/index.html"
];
const untranslatedBrandTerms = new Set([
  "SOUTHSTAR", "SOUTHSTAR HUB", "SOUTHSTABR", "MONETA", "LEXORA",
  "InfinitePay", "Pix", "PIX", "BRL", "CAD", "LGPD", "ANPD", "AWS",
  "US East (N. Virginia)", "GitHub Pages", "Neon", "QR Code"
]);

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#([0-9]+);/g, (_, code) => String.fromCodePoint(Number(code)));
}
function normalise(value) {
  return decodeEntities(value).replace(/\\s+/g, " ").trim();
}
function visibleText(html) {
  const withoutNonVisual = html
    .replace(/<!--[\\s\\S]*?-->/g, "")
    .replace(/<script\\b[^>]*>[\\s\\S]*?<\\/script>/gi, "")
    .replace(/<style\\b[^>]*>[\\s\\S]*?<\\/style>/gi, "")
    .replace(/<noscript\\b[^>]*>[\\s\\S]*?<\\/noscript>/gi, "");
  return withoutNonVisual.split(/<[^>]+>/g).map(normalise).filter(value => /[A-Za-z]/.test(value));
}
function visibleAttributes(html) {
  const result = [];
  for (const attribute of ["placeholder", "aria-label", "aria-description", "title", "alt", "content"]) {
    const expression = new RegExp(attribute + '="([^"]+)"', "gi");
    for (const match of html.matchAll(expression)) {
      const value = normalise(match[1]);
      if (/[A-Za-z]/.test(value)) result.push(value);
    }
  }
  return result;
}

const pageStrings = new Map();
for (const page of pages) {
  const html = await readFile(new URL("../../" + page, import.meta.url), "utf8");
  pageStrings.set(page, [...new Set([...visibleText(html), ...visibleAttributes(html)])]);
}
for (const locale of ["pt-BR", "es-AR"]) {
  test("all static SOUTHSTAR HUB copy has a " + locale + " translation", () => {
    const catalogue = SOUTHSTAR_LANGUAGE_CATALOGS.hub?.[locale] ?? {};
    const missing = [];
    for (const [page, strings] of pageStrings) {
      for (const value of strings) {
        if (untranslatedBrandTerms.has(value) || /^\\d+(?:[\\s/.:—–-]*\\d+)*$/.test(value)) continue;
        if (typeof catalogue[value] !== "string") missing.push(page + ": " + value);
      }
    }
    assert.deepEqual(missing, [], "Missing " + locale + " translations:\\n" + missing.join("\\n"));
  });
}
