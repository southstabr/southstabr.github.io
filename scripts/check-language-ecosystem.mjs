import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { SOUTHSTAR_LANGUAGE_CATALOGS } from "../assets/js/shared/language-catalogs.js";

const failures = [];
const ignored = new Set([
  "Finance", "DICTIONARY", "SOUTHSTAR", "SOUTHSTAR HUB", "BRL", "CAD",
  "R$", "CA$", "Pix", "PIX", "Stripe", "ID", "JSON", "CSV",
  "PDF", "HTML", "CSS", "JavaScript", "TypeScript", "UUID", "URL",
  "learn | acquire knowledge", "forget | lose what was learned", "to break the ice",
  "to die", "to die out", "once in a blue moon", "/pɑːs əˈweɪ/"
]);
function unquote(value) {
  try { return JSON.parse('"' + value + '"'); } catch { return value; }
}
function normalise(value) {
  return value.replace(/\s+/g, " ").trim();
}
function isTranslatable(value) {
  return value.length >= 3 && /[A-Za-z]/.test(value) && !ignored.has(value);
}

const financeSource = await readFile("moneta/src/app/localization.js", "utf8");
const mapStart = financeSource.indexOf("const ALL_UI_TRANSLATIONS = Object.freeze({");
if (mapStart < 0) throw new Error("Could not find Finance's canonical English interface catalogue.");
const mapEnd = financeSource.indexOf("\n});", mapStart);
if (mapEnd < 0) throw new Error("Could not find the end of Finance's canonical interface catalogue.");
const financeMapSource = financeSource.slice(mapStart, mapEnd);
const englishStrings = new Set();
for (const match of financeMapSource.matchAll(/^\s*"((?:\\.|[^"\\])*)"\s*:\s*"((?:\\.|[^"\\])*)",?\s*$/gm)) {
  const value = normalise(unquote(match[2]));
  if (isTranslatable(value)) englishStrings.add(value);
}
const spanishFinance = SOUTHSTAR_LANGUAGE_CATALOGS.moneta?.["es-AR"] ?? {};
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
const dictionaryFiles = (await listFiles("dictionary/src"))
  .filter(file => file.includes("/src/app/") || file.includes("/src/bootstrap/"))
  .filter(file => !/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(file));
const dictionaryUiStrings = new Set();

function addVisibleMarkupCopy(value) {
  let found = false;
  const safeValue = value.replace(/<(?:pre|code)\b[^>]*>[\s\S]*?<\/(?:pre|code)>/gi, " ");
  for (const match of safeValue.matchAll(/>\s*([^<>]+?)\s*</g)) {
    const text = normalise(match[1]);
    if (isTranslatable(text) && text.includes(" ") && !isSourceCodeFragment(text)) {
      dictionaryUiStrings.add(text);
      found = true;
    }
  }
  for (const match of safeValue.matchAll(/\b(?:placeholder|aria-label|aria-description|title|alt)\s*=\s*(["'])(.*?)\1/gi)) {
    const text = normalise(match[2]);
    if (isTranslatable(text) && text.includes(" ") && !isSourceCodeFragment(text)) {
      dictionaryUiStrings.add(text);
      found = true;
    }
  }
  return found;
}

function isSourceCodeFragment(value) {
  return /(?:\b(?:AbortSignal|HTMLElement|HTMLInputElement|MutationObserver|ResizeObserver|Promise|RegExp)\b|class\s*=|data-[a-z-]+\s*=|aria-[a-z-]+\s*=|^\(?prefers-[a-z-]+\s*:)/i.test(value) ||
    /^(?:[.#:/_-]|text\/|application\/)/.test(value) ||
    /^\s*['"]?\s*\+\s*(?:\(|[A-Za-z_$][\w$]*\s*\()/.test(value) ||
    /(?:'\s*\+\s*\(|\b(?:icon|escapeHtml|renderRelationRow|renderRelationSense|compactRelations|padStart|querySelector|setAttribute|menuOptions|groupChoices|pageButtons)\s*\()/i.test(value) ||
    /^(?:[A-Za-z_$][A-Za-z0-9_$]*\.){1,}\w+\s*\(/.test(value) ||
    /^(?:0\s*&&\s*width|=\s*0\s*&&\s*index|Math\.abs\(|void\s*[|,]|Action already registered:|Feature already registered:)/i.test(value) ||
    /(?:\b(?:index|meaningIndex|relationIndex|senseIndex|page|totalPages|options|items|senses|definitions|draft|paths|controls|header|content|message|label|description|title|examples|selected|option)\b.{0,35}(?:\+|\?\?|\?\.|\.length|\[))/i.test(value) ||
    /(?:["']\s*(?:value|name|placeholder|height)\s*=\s*["']|["']\s*\+\s*["'])/i.test(value) ||
    (/[+?]/.test(value) && /\b(?:escapeHtml|icon|String|totalPages|definition|group|format|page|index|count|items|options|render[A-Z][A-Za-z]+)\b/i.test(value)) ||
    /[{}<>]/.test(value);
}

for (const file of dictionaryFiles) {
  const source = await readFile(file, "utf8");
  const withoutComments = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  for (const match of withoutComments.matchAll(/(["'])(.*?)\1/g)) {
    const value = normalise(match[2]);
    if (!isTranslatable(value) || !value.includes(" ")) continue;
    if (/[<>]/.test(value)) {
      addVisibleMarkupCopy(value);
      continue;
    }
    // These are fragments of dynamically assembled markup, not complete UI strings.
    if (/["']\s*\+\s*(?:[A-Za-z_$][\w$]*\s*\(|[A-Za-z_$][\w$]*)/.test(value) ||
        /(?:class|value|name|height)\s*=\s*$/.test(value) ||
        /\b0\s*&&\s*width\b/.test(value)) continue;
    if (!isSourceCodeFragment(value)) dictionaryUiStrings.add(value);
  }

  for (const match of withoutComments.matchAll(/>\s*([^<>{}\r\n]+?)\s*</g)) {
    const value = normalise(match[1]);
    if (isTranslatable(value) && value.includes(" ")) dictionaryUiStrings.add(value);
  }
}

const spanishDictionary = SOUTHSTAR_LANGUAGE_CATALOGS.dictionary?.["es-AR"] ?? {};
const missingDictionary = [...dictionaryUiStrings].filter(value => typeof spanishDictionary[value] !== "string");
if (missingDictionary.length) failures.push({
  product: "Personal Dictionary",
  total: dictionaryUiStrings.size,
  missing: missingDictionary.length,
  examples: missingDictionary.slice(0, 600)
});

const status = {
  supportedLocales: Object.keys(SOUTHSTAR_LANGUAGE_CATALOGS.hub ?? {}),
  finance: { total: englishStrings.size, translated: englishStrings.size - missingFinance.length, missing: missingFinance.length },
  personalDictionary: { scannedFiles: dictionaryFiles.length, total: dictionaryUiStrings.size, translated: dictionaryUiStrings.size - missingDictionary.length, missing: missingDictionary.length }
};
console.log(JSON.stringify(status, null, 2));
if (failures.length) {
  console.error("Language coverage gaps:", JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
