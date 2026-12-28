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
  const normalised = value.replace(/\\'/g, "'");
  try { return JSON.parse('"' + normalised + '"'); }
  catch { return normalised.replace(/\\"/g, '"'); }
}
function normalise(value) {
  return value.replace(/\\s+/g, " ").trim();
}
function isTranslatable(value) {
  return value.length >= 3 && /[A-Za-z]/.test(value) && !ignored.has(value);
}

const financeSource = await readFile("moneta/src/app/localization.js", "utf8");
const englishStrings = new Set();
const declaration = /const ([A-Z0-9_]+_TRANSLATIONS) = Object\\.freeze\\(\\{/g;
const pair = /(["'])((?:\\\\.|(?!\\1)[^\\\\])*)\\1\\s*:\\s*(["'])((?:\\\\.|(?!\\3)[^\\\\])*)\\3/g;
for (const blockMatch of financeSource.matchAll(declaration)) {
  if (blockMatch[1] === "ALL_UI_TRANSLATIONS") continue;
  const blockStart = blockMatch.index + blockMatch[0].length;
  const blockEnd = financeSource.indexOf("\\n});", blockStart);
  if (blockEnd < 0) throw new Error("Could not find the end of Finance translation map " + blockMatch[1] + ".");
  const block = financeSource.slice(blockStart, blockEnd);
  for (const match of block.matchAll(pair)) {
    const value = normalise(unquote(match[4]));
    if (isTranslatable(value)) englishStrings.add(value);
  }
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
const dictionaryPt = SOUTHSTAR_LANGUAGE_CATALOGS.dictionary?.["pt-BR"] ?? {};
const dictionaryEs = SOUTHSTAR_LANGUAGE_CATALOGS.dictionary?.["es-AR"] ?? {};
const dictionaryUiStrings = new Set([
  ...Object.keys(dictionaryPt),
  ...Object.keys(dictionaryEs)
]);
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
  personalDictionary: { scannedFiles: dictionaryFiles.length, catalogueKeys: dictionaryUiStrings.size, translated: dictionaryUiStrings.size - missingDictionary.length, missing: missingDictionary.length }
};
console.log(JSON.stringify(status, null, 2));
if (failures.length) {
  console.error("Language coverage gaps:", JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
