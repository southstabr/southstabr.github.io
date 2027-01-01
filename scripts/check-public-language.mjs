import { readFile } from "node:fs/promises";
import { LANGUAGE_CATALOG as pt } from "../assets/js/shared/language-catalog.pt-BR.js";
import { LANGUAGE_CATALOG as es } from "../assets/js/shared/language-catalog.es-AR.js";
import { LANGUAGE_CATALOG as en } from "../assets/js/shared/language-catalog.en-CA.js";

const failures = [];
const locales = { "pt-BR": pt, "es-AR": es, "en-CA": en };
for (const [locale, catalog] of Object.entries(locales)) {
  const keys = Object.keys(catalog);
  if (keys.length !== 1 || keys[0] !== locale) failures.push(locale + ": catalogue contains another locale or has an invalid root.");
  if (!catalog[locale]?.hub || !catalog[locale]?.personal_dictionary || !catalog[locale]?.finance) failures.push(locale + ": required product namespaces are missing.");
}
const ignored = new Set(["Southstabr","Southstabr Core","Personal Dictionary","Finance","Learning","Games","Stripe","BRL","LGPD","ANPD","Brazil","Essential","Premium","Plus","R$ 15,00","R$ 25,00","R$ 40,00","R$ 55,00","R$ 70,00","© 2026 Southstabr","© 2026 SOUTHSTABR"]);
const required = [
  "A paid membership lasts exactly 30 days from payment confirmation. Renewal is manual and requires the account holder to start a new checkout after the current period ends.",
  "The checkout does not authorise recurring charges or automatic renewal.",
  "The monthly catalogue interval describes a 30-day membership period, not a recurring card debit.",
  "Each checkout is a one-time payment for 30 days of access at the BRL price returned by the live catalogue.",
  "The operator's full legal name, business or service address, and official privacy contact have not yet been published. This information must be completed before this notice can be considered complete.",
  "Stripe is the checkout provider for Southstabr memberships offered for purchase. Plan-specific Payment Links are used when Southstabr Core confirms that a plan is active, purchasable and configured for checkout. Each checkout is a one-time payment for 30 days of access at the BRL price returned by the live catalogue. Renewal is manual and requires a new checkout. Southstabr Core associates the checkout with a pending account using a unique client reference and verifies a signed webhook before granting access. The browser return URL or a screenshot is not used as proof of payment. The checkout accepts Brazilian reais (BRL) only."
];
for (const [locale, catalog] of [["pt-BR", pt], ["es-AR", es]]) {
  for (const key of required) if (typeof catalog[locale]?.hub?.[key] !== "string" || !catalog[locale].hub[key].trim()) failures.push(locale + ": missing critical legal translation: " + key);
}
function decode(value) {
  return value.replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function visibleText(html) {
  const body = (html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i) || [null, html])[1];
  const clean = body.replace(/<!--[\s\S]*?-->/g, "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  return [...new Set([...clean.matchAll(/>([^<>]+)</g)].map(match => decode(match[1]).replace(/\s+/g, " ").trim()).filter(value => value.length >= 3 && /[A-Za-z]/.test(value) && !ignored.has(value) && !/^(?:\d+[\d\s.,:/-]*)+$/.test(value)))];
}
const brandPages = ["index.html", "terms/index.html", "privacy/index.html", "account/index.html", "dashboard/index.html", "register/index.html", "renewal/index.html"];
for (const file of brandPages) {
  const html = await readFile(file, "utf8");
  if (/<span>Southstabr<\/span>/.test(html)) failures.push(file + ": wordmark remains in the icon-only header.");
  if ((file === "terms/index.html" || file === "privacy/index.html") && /class="eyebrow">Southstabr \//.test(html)) failures.push(file + ": obsolete legal eyebrow remains.");
}
for (const [file, expectedSections, expectedSubheadings, expectedLists] of [
  ["terms/index.html", 5, 8, 1],
  ["privacy/index.html", 5, 11, 4]
]) {
  const legalHtml = await readFile(file, "utf8");
  const sections = [...legalHtml.matchAll(/<section\s+id=/g)].length;
  const headings = [...legalHtml.matchAll(/<h2>/g)].length;
  const subheadings = [...legalHtml.matchAll(/class="legal-subheading"/g)].length;
  const lists = [...legalHtml.matchAll(/<ol\s+type="a">/g)].length;
  if (sections !== expectedSections || headings !== expectedSections) failures.push(file + ": expected " + expectedSections + " main sections and headings.");
  if (subheadings !== expectedSubheadings) failures.push(file + ": expected " + expectedSubheadings + " lettered subsections.");
  const legalSources = [...legalHtml.matchAll(/<p><strong>Legal sources<\/strong><\/p>\s*<ol type="I">[\s\S]*?<\/ol>/g)].length;
  const contentLists = legalHtml.replace(/<aside class="legal-sources"[\s\S]*?<\/aside>/g, "");
  if (/<ul\b/.test(legalHtml) || lists !== expectedLists || legalSources !== 1) failures.push(file + ": legal sources must use a Roman-numeral list and alphabetic lists must be complete.");
}
for (const file of ["index.html", "terms/index.html", "privacy/index.html"]) {
  const html = await readFile(file, "utf8");
  // The homepage TV guide has its own dedicated locale catalogue and runtime.
  // Audit the regular homepage here, and verify all TV guide locales in tv-access.test.mjs.
  let translationHtml = html;
  if (file === "index.html") {
    const tvStart = html.indexOf('<section id="tv-experience"');
    const homeStart = html.indexOf('<main id="main">', tvStart);
    if (tvStart >= 0 && homeStart > tvStart) {
      translationHtml = html.slice(0, tvStart) + html.slice(homeStart);
    }
  }
  for (const [locale, catalog] of [["pt-BR", pt], ["es-AR", es]]) {
    const missing = visibleText(translationHtml).filter(value => typeof catalog[locale]?.hub?.[value] !== "string");
    if (missing.length) failures.push(file + " (" + locale + "): missing " + missing.length + " visible text translations: " + missing.slice(0, 25).join(" | "));
  }
}
const terms = await readFile("terms/index.html", "utf8");
const normalisedTerms = terms.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
if (!required.slice(0, 3).every(value => normalisedTerms.includes(value))) failures.push("Terms: critical checkout source text changed without updating this audit.");
const privacy = await readFile("privacy/index.html", "utf8");
if (!privacy.includes(required[3])) failures.push("Privacy: controller disclosure source text changed without updating this audit.");
if (!privacy.includes(required[4])) failures.push("Privacy: plan-specific one-time checkout disclosure changed without updating this audit.");

const currentLegalIntros = [
  {
    key: "A clear explanation of how Southstabr accounts, products, memberships, payments and service rules work. Read the agreement before creating an account or purchasing a plan. Plans and features reflect the current service. Mandatory consumer rights under Brazilian law remain in force. This document is part of the second legal revision group and was last updated on 1 January 2027.",
    expectedGroup: /segundo grupo de revisão jurídica|segundo grupo de revisión legal/
  },
  {
    key: "A practical explanation of the information Southstabr processes, why it is used, where it is stored, which providers are involved and the privacy rights available to you under Brazilian law. This notice describes current data handling and identifies information the operator still needs to disclose. This document is part of the third legal revision group and was last updated on 1 January 2027.",
    expectedGroup: /terceiro grupo de revisão jurídica|tercer grupo de revisión legal/
  }
];
for (const [locale, catalog] of [["pt-BR", pt], ["es-AR", es]]) {
  for (const item of currentLegalIntros) {
    const translated = catalog[locale]?.hub?.[item.key] ?? "";
    if (!translated || !item.expectedGroup.test(translated) ||
        !/1º de janeiro de 2027|1 de enero de 2027/i.test(translated)) {
      failures.push(locale + ": legal introduction does not reflect its current revision group and 1 January 2027.");
    }
  }
  const familyKeys = [
    "25 Southstabr areas, including 20 shared individual areas and 5 Family-exclusive areas.",
    "35 areas, including 5 Family-exclusive areas; owner plus 2 invited guests. Not currently available for purchase.",
    "35 areas, including 5 Family-exclusive areas; owner plus 4 invited guests. Not currently available for purchase.",
    "25 areas, including 5 Family-exclusive areas; owner plus 2 invited guests. Not currently available for purchase.",
    "25 areas, including 5 Family-exclusive areas; owner plus 4 invited guests. Not currently available for purchase."
  ];
  for (const key of familyKeys) {
    const translated = catalog[locale]?.hub?.[key] ?? "";
    if (!translated || !/20/.test(translated) || /25|35|exclusive|exclusiv[oa]/i.test(translated)) {
      failures.push(locale + ": obsolete Family-area translation remains inaccurate for " + key);
    }
  }
  const familyLabel = catalog[locale]?.hub?.["FAMILY-EXCLUSIVE"] ?? "";
  if (!familyLabel || /exclusive|exclusiv[oa]/i.test(familyLabel)) failures.push(locale + ": Family label still claims exclusive areas.");
}
const ptHubValues = Object.values(pt["pt-BR"]?.hub ?? {});
if (ptHubValues.some(value => /(?:no incluye|titular más|disponibilidad de compra la confirma)/i.test(value))) {
  failures.push("pt-BR: Spanish text remains in the Portuguese Core catalogue.");
}
const esHubValues = Object.values(es["es-AR"]?.hub ?? {});
if (esHubValues.some(value => /(?:não inclui|titular e mais|disponibilidade de compra é confirmada)/i.test(value))) {
  failures.push("es-AR: Portuguese text remains in the Spanish Core catalogue.");
}

console.log(JSON.stringify({ locales: Object.keys(locales), translationPagesChecked: 3, brandPagesChecked: brandPages.length, criticalLegalTranslationsVerified: required.length * 2, failures }, null, 2));
if (failures.length) process.exitCode = 1;
