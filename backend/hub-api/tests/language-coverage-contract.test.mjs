import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LANGUAGE_CATALOG as PT_BR_CATALOG } from "../../../assets/js/shared/language-catalog.pt-BR.js";
import { LANGUAGE_CATALOG as ES_AR_CATALOG } from "../../../assets/js/shared/language-catalog.es-AR.js";

const SOUTHSTAR_LANGUAGE_CATALOGS = Object.freeze({
  hub: Object.freeze({
    "pt-BR": PT_BR_CATALOG["pt-BR"].hub,
    "es-AR": ES_AR_CATALOG["es-AR"].hub
  }),
  personal_dictionary: Object.freeze({
    "pt-BR": PT_BR_CATALOG["pt-BR"].personal_dictionary,
    "es-AR": ES_AR_CATALOG["es-AR"].personal_dictionary
  }),
  finance: Object.freeze({
    "pt-BR": PT_BR_CATALOG["pt-BR"].finance,
    "es-AR": ES_AR_CATALOG["es-AR"].finance
  })
});

const pages = [
  "privacy/index.html",
  "terms/index.html"
];
const untranslatedBrandTerms = new Set([
  "SOUTHSTAR", "SOUTHSTAR HUB", "SOUTHSTABR", "LEXORA",
  "Stripe", "Pix", "PIX", "BRL", "CAD", "LGPD", "ANPD", "AWS",
  "US East (N. Virginia)", "GitHub Pages", "Neon", "QR Code",
  "ST / 01", "S", "STABR", "Aa", "SS / HUB", "SPACE 001", "© 2026 SOUTHSTABR"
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
  return decodeEntities(value).replace(/\s+/g, " ").trim();
}
function bodyMarkup(html) {
  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? html;
  return body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "");
}
function visibleText(html) {
  return bodyMarkup(html)
    .split(/<[^>]+>/g)
    .map(normalise)
    .filter(value => /[A-Za-z]/.test(value));
}
function visibleAttributes(html) {
  const result = [];
  const body = bodyMarkup(html);
  for (const attribute of ["placeholder", "aria-label", "aria-description", "title", "alt"]) {
    const expression = new RegExp(attribute + '="([^"]+)"', "gi");
    for (const match of body.matchAll(expression)) {
      const value = normalise(match[1]);
      if (/[A-Za-z]/.test(value)) result.push(value);
    }
  }
  return result;
}

const pageStrings = new Map();
for (const page of pages) {
  const html = await readFile(new URL("../../../" + page, import.meta.url), "utf8");
  const headStrings = [
    html.match(/<title>([\s\S]*?)<\/title>/i)?.[1],
    html.match(/<meta name="description" content="([^"]+)"/i)?.[1]
  ].filter(Boolean).map(normalise);
  pageStrings.set(page, [...new Set([...visibleText(html), ...visibleAttributes(html), ...headStrings])]);
}
for (const locale of ["pt-BR", "es-AR"]) {
  test("all static Southstabr legal copy has a " + locale + " translation", () => {
    const catalogue = SOUTHSTAR_LANGUAGE_CATALOGS.hub?.[locale] ?? {};
    const missing = [];
    for (const [page, strings] of pageStrings) {
      for (const value of strings) {
        if (untranslatedBrandTerms.has(value) ||
            untranslatedBrandTerms.has(value.toUpperCase()) ||
            /^\d+(?:[\s/.:—–-]*\d+)*$/.test(value)) continue;
        if (typeof catalogue[value] !== "string") missing.push(page + ": " + value);
      }
    }
    assert.deepEqual(missing, [], "Missing " + locale + " translations:\n" + missing.join("\n"));
  });
}

test("Personal Dictionary has matching Portuguese and Argentine Spanish UI catalogues", () => {
  const portuguese = SOUTHSTAR_LANGUAGE_CATALOGS.personal_dictionary?.["pt-BR"] ?? {};
  const spanish = SOUTHSTAR_LANGUAGE_CATALOGS.personal_dictionary?.["es-AR"] ?? {};
  const keys = new Set([...Object.keys(portuguese), ...Object.keys(spanish)]);
  const missing = [...keys].filter(key => typeof portuguese[key] !== "string" || typeof spanish[key] !== "string");
  assert.equal(keys.size >= 600, true, "The curated dictionary UI catalogue should retain its expanded coverage.");
  assert.deepEqual(missing, []);
});

test("Finance has an expanded Argentine Spanish catalogue for its core interface", () => {
  const spanish = SOUTHSTAR_LANGUAGE_CATALOGS.finance?.["es-AR"] ?? {};
  const required = [
    "FINANCIAL DASHBOARD", "COMMAND CENTRE", "Your financial snapshot",
    "Asset inventory", "Annual expense planner", "Household bills",
    "Subscriptions and services", "Product catalogue", "Stock and restocking",
    "Debt repayment plan", "Financial integrity centre", "Upcoming payment",
    "Spending plan", "No results"
  ];
  assert.equal(Object.keys(spanish).length >= 2100, true);
  for (const key of required) assert.equal(typeof spanish[key], "string", "Missing Finance Spanish copy: " + key);
});

test("published Terms and Privacy text is translated in Portuguese and Argentine Spanish", async () => {
  const portuguese = SOUTHSTAR_LANGUAGE_CATALOGS.hub?.["pt-BR"] ?? {};
  const spanish = SOUTHSTAR_LANGUAGE_CATALOGS.hub?.["es-AR"] ?? {};
  for (const page of ["terms/index.html", "privacy/index.html"]) {
    const html = await readFile(new URL("../../../" + page, import.meta.url), "utf8");
    const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ");
    const visibleText = new Set([...withoutScripts.matchAll(/>\s*([^<>]+?)\s*</g)]
      .map(match => match[1].replace(/\s+/g, " ").trim())
      .filter(value => value.length >= 3 && /[A-Za-z]/.test(value) &&
        !/[{};]/.test(value) && value !== "SOUTHSTABR" &&
        value !== "SOUTHSTABR / SOUTHSTAR HUB." && value !== "© 2026 SOUTHSTABR"));
    const missing = [...visibleText].filter(value =>
      typeof portuguese[value] !== "string" || typeof spanish[value] !== "string"
    );
    assert.deepEqual(missing, [], page + " contains legal text without both translations");
  }
});
