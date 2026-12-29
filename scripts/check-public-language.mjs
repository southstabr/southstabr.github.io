import { readFile } from "node:fs/promises";
import { LANGUAGE_CATALOG as pt } from "../assets/js/shared/language-catalog.pt-BR.js";
import { LANGUAGE_CATALOG as es } from "../assets/js/shared/language-catalog.es-AR.js";
import { LANGUAGE_CATALOG as en } from "../assets/js/shared/language-catalog.en-CA.js";

const failures = [];
const locales = { "pt-BR": pt, "es-AR": es, "en-CA": en };
for (const [locale, catalog] of Object.entries(locales)) {
  const keys = Object.keys(catalog);
  if (keys.length !== 1 || keys[0] !== locale) failures.push(locale + ": catalogue contains another locale or has an invalid root.");
  if (!catalog[locale]?.hub || !catalog[locale]?.dictionary || !catalog[locale]?.moneta) {
    failures.push(locale + ": required product namespaces are missing.");
  }
}
const required = [
  "Essential access lasts exactly 30 days from payment confirmation. Renewal is manual and requires the account holder to start a new checkout after the current period ends.",
  "The checkout does not authorise recurring charges or automatic renewal.",
  "The monthly catalogue interval describes a 30-day membership period, not a recurring card debit.",
  "The operator's full legal name, business or service address, and official privacy contact have not yet been published. This information must be completed before this notice can be considered complete."
];
for (const [locale, catalog] of [["pt-BR", pt], ["es-AR", es]]) {
  for (const key of required) {
    if (typeof catalog[locale]?.hub?.[key] !== "string" || !catalog[locale].hub[key].trim()) {
      failures.push(locale + ": missing critical legal translation: " + key);
    }
  }
}
for (const file of ["index.html", "terms/index.html", "privacy/index.html", "account/index.html", "dashboard/index.html", "register/index.html", "renewal/index.html"]) {
  const html = await readFile(file, "utf8");
  if (/<span>Southstabr<\/span>/.test(html)) failures.push(file + ": wordmark remains in the icon-only header.");
  if (/class="eyebrow">Southstabr \/ (SERVICE AGREEMENT|DATA AND PRIVACY)/.test(html)) failures.push(file + ": obsolete legal eyebrow remains.");
}
const terms = await readFile("terms/index.html", "utf8");
if (!terms.includes(required[0]) || !terms.includes(required[1]) || !terms.includes(required[2])) {
  failures.push("Terms: source text for critical checkout translation checks has changed without updating the audit.");
}
const privacy = await readFile("privacy/index.html", "utf8");
if (!privacy.includes(required[3])) failures.push("Privacy: controller disclosure source is missing or has changed without updating the audit.");

console.log(JSON.stringify({
  locales: Object.keys(locales),
  isolatedCatalogueFiles: Object.keys(locales).length,
  legalTranslationsVerified: required.length * 2,
  publicPagesChecked: 3,
  failures
}, null, 2));
if (failures.length) process.exitCode = 1;
