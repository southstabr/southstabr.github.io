import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { LANGUAGE_CATALOG as PT_BR_CATALOG } from "../assets/js/shared/language-catalog.pt-BR.js";
import { LANGUAGE_CATALOG as ES_AR_CATALOG } from "../assets/js/shared/language-catalog.es-AR.js";
import { LANGUAGE_CATALOG as EN_CA_CATALOG } from "../assets/js/shared/language-catalog.en-CA.js";

const SOUTHSTAR_LANGUAGE_CATALOGS = {
  hub: { "pt-BR": PT_BR_CATALOG["pt-BR"].hub, "es-AR": ES_AR_CATALOG["es-AR"].hub, "en-CA": EN_CA_CATALOG["en-CA"].hub },
  personal_dictionary: { "pt-BR": PT_BR_CATALOG["pt-BR"].personal_dictionary, "es-AR": ES_AR_CATALOG["es-AR"].personal_dictionary, "en-CA": EN_CA_CATALOG["en-CA"].personal_dictionary },
  finance: { "pt-BR": PT_BR_CATALOG["pt-BR"].finance, "es-AR": ES_AR_CATALOG["es-AR"].finance, "en-CA": EN_CA_CATALOG["en-CA"].finance }
};

const failures = [];
const ignored = new Set([
  "Finance", "SOUTHSTAR", "SOUTHSTAR HUB", "BRL", "CAD",
  "R$", "CA$", "Pix", "PIX", "Stripe", "ID", "JSON", "CSV",
  "PDF", "HTML", "CSS", "JavaScript", "TypeScript", "UUID", "URL",
  "learn | acquire knowledge", "forget | lose what was learned", "to break the ice",
  "to die", "to die out", "once in a blue moon", "/pɑːs əˈweɪ/",
  "(prefers-reduced-motion: reduce)", "⌘ K", "Segoe UI",
  "Action already registered:", "Feature already registered:"
]);
function unquote(value) {
  const normalised = value.replace(/\\'/g, "'");
  try { return JSON.parse('"' + normalised + '"'); }
  catch { return normalised.replace(/\\"/g, '"'); }
}
function normalise(value) {
  return value.replace(/\s+/g, " ").trim();
}
function isTranslatable(value) {
  return value.length >= 3 && /[A-Za-z]/.test(value) && !ignored.has(value);
}

const financeSource = await readFile("engine/Finance/src/app/localization.js", "utf8");
const englishStrings = new Set();
const declaration = /const ([A-Z0-9_]+_TRANSLATIONS) = Object\.freeze\(\{/g;
const pair = /(["'])((?:\\.|(?!\1)[^\\])*)\1\s*:\s*(["'])((?:\\.|(?!\3)[^\\])*)\3/g;
for (const blockMatch of financeSource.matchAll(declaration)) {
  if (blockMatch[1] === "ALL_UI_TRANSLATIONS") continue;
  const blockStart = blockMatch.index + blockMatch[0].length;
  const blockEnd = financeSource.indexOf("\n});", blockStart);
  if (blockEnd < 0) throw new Error("Could not find the end of Finance translation map " + blockMatch[1] + ".");
  const block = financeSource.slice(blockStart, blockEnd);
  for (const match of block.matchAll(pair)) {
    const value = normalise(unquote(match[4]));
    if (isTranslatable(value)) englishStrings.add(value);
  }
}
const spanishFinance = SOUTHSTAR_LANGUAGE_CATALOGS.finance?.["es-AR"] ?? {};
const missingFinance = [...englishStrings].filter(value => typeof spanishFinance[value] !== "string");
if (missingFinance.length) failures.push({
  product: "Finance",
  total: englishStrings.size,
  missing: missingFinance.length,
  examples: missingFinance.slice(0, 160)
});

async function listFiles(directory) {
  const result = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, item.name);
    if (item.isDirectory()) result.push(...await listFiles(full));
    else if (/\.(?:ts|tsx|js|jsx)$/.test(item.name)) result.push(full);
  }
  return result;
}
const dictionaryFiles = (await listFiles("studio/PersonalDictionary/src"))
  .filter(file => file.includes("/src/app/") || file.includes("/src/bootstrap/"))
  .filter(file => !/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(file));
const dictionaryPt = SOUTHSTAR_LANGUAGE_CATALOGS.personal_dictionary?.["pt-BR"] ?? {};
const dictionaryEs = SOUTHSTAR_LANGUAGE_CATALOGS.personal_dictionary?.["es-AR"] ?? {};
const dictionaryUiStrings = new Set();

function isSourceCodeFragment(value) {
  return /(?:\b(?:AbortSignal|HTMLElement|HTMLInputElement|MutationObserver|ResizeObserver|Promise|RegExp)\b|class\s*=|data-[a-z-]+\s*=|aria-[a-z-]+\s*=|(?:value|height|name|dir|placeholder)\s*=|^\(?prefers-[a-z-]+\s*:)/i.test(value) ||
    /^(?:[.#:/_-]|text\/|application\/)/.test(value) ||
    /^\s*['"]?\s*\+\s*(?:\(|[A-Za-z_$][\w$]*\s*\()/.test(value) ||
    /^\+\s*[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\s*\+?$/.test(value) ||
    /(?:'\s*\+\s*\(|\b(?:icon|escapeHtml|renderRelationRow|renderRelationSense|padStart|querySelector|setAttribute)\s*\()/i.test(value) ||
    /^(?:[A-Za-z_$][\w$]*\.){1,}\w+\s*\(/.test(value) ||
    /^(?:0\s*&&\s*width|=\s*0\s*&&\s*index)/.test(value) ||
    (/[+?]/.test(value) && /\b(?:escapeHtml|icon|String|totalPages|definition|group|format|page|index|count|items|options|render[A-Z][A-Za-z]+)\b/i.test(value)) ||
    /[{}<>]/.test(value);
}

function addVisibleMarkupCopy(value) {
  const safeValue = value.replace(/<(?:pre|code)\b[^>]*>[\s\S]*?<\/(?:pre|code)>/gi, " ");
  for (const match of safeValue.matchAll(/>\s*([^<>]+?)\s*</g)) {
    const text = normalise(match[1]);
    if (isTranslatable(text) && text.includes(" ") && !isSourceCodeFragment(text)) {
      dictionaryUiStrings.add(text);
    }
  }
  for (const match of safeValue.matchAll(/\b(?:placeholder|aria-label|aria-description|title|alt)\s*=\s*(["'])(.*?)\1/gi)) {
    const text = normalise(match[2]);
    if (isTranslatable(text) && text.includes(" ") && !isSourceCodeFragment(text)) {
      dictionaryUiStrings.add(text);
    }
  }
}

for (const file of dictionaryFiles) {
  const source = await readFile(file, "utf8");
  const withoutComments = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  for (const match of withoutComments.matchAll(/(["'])((?:\\.|(?!\1)[^\\])*)\1/g)) {
    const value = normalise(unquote(match[2]));
    if (!isTranslatable(value) || !value.includes(" ")) continue;
    if (/[<>]/.test(value)) {
      addVisibleMarkupCopy(value);
      continue;
    }
    if (!isSourceCodeFragment(value)) dictionaryUiStrings.add(value);
  }
}

const missingDictionary = [...dictionaryUiStrings].filter(value =>
  typeof dictionaryPt[value] !== "string" || typeof dictionaryEs[value] !== "string"
);
if (missingDictionary.length) failures.push({
  product: "Personal Dictionary",
  total: dictionaryUiStrings.size,
  missing: missingDictionary.length,
  examples: missingDictionary.slice(0, 160)
});

const status = {
  supportedLocales: Object.keys(SOUTHSTAR_LANGUAGE_CATALOGS.hub ?? {}),
  finance: { total: englishStrings.size, translated: englishStrings.size - missingFinance.length, missing: missingFinance.length, availableSpanishEntries: Object.keys(spanishFinance).length },
  personalDictionary: { scannedFiles: dictionaryFiles.length, visibleStrings: dictionaryUiStrings.size, translated: dictionaryUiStrings.size - missingDictionary.length, missing: missingDictionary.length }
};
console.log(JSON.stringify(status, null, 2));
if (failures.length) {
  console.error("Language coverage gaps:", JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
