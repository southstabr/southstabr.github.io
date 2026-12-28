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
const requiredFinanceUi = [
  "FINANCIAL DASHBOARD", "COMMAND CENTRE", "What would you like to do?",
  "Your data stays on this device", "TOTAL CONFIRMED BALANCE",
  "Add a record", "Save entry", "Delete permanently", "Settings and preferences",
  "Language and currency", "Apply and reload", "PERSONAL FINANCE",
  "OPERATIONS CENTRE", "FINANCIAL LEDGER", "No confirmed transactions.",
  "Asset inventory", "Assets and property", "Asset valuations", "Debt payments",
  "Liabilities and repayment", "Annual expense planner", "Personal planning and tracking",
  "Resilience and decisions", "Decision scenarios", "Income verification", "Self-employed work",
  "Household bills", "Subscriptions and services", "Product catalogue", "Stock and restocking",
  "Price history", "Wish list", "Debts and liabilities", "Close-out and reconciliation",
  "Alert rules and thresholds", "Recovery plan", "Financial position", "Activity and notes",
  "Forecasts and trends", "Stability and resilience", "Spending patterns", "Smart alerts",
  "Transaction ledger", "Category budget", "Budget envelopes", "Annual bills",
  "Monthly calendar", "7-day outlook", "Savings goals", "Purchase and instalment calculator",
  "Financial integrity centre", "Data quality and coverage", "Your financial snapshot",
  "Latest confirmed entries", "Upcoming payment", "Spending plan", "No results"
];
const missingFinance = requiredFinanceUi.filter(value => typeof spanishFinance[value] !== "string");
if (missingFinance.length) failures.push({
  product: "Finance",
  total: requiredFinanceUi.length,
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
  finance: { requiredCoreStrings: requiredFinanceUi.length, translated: requiredFinanceUi.length - missingFinance.length, missing: missingFinance.length, availableSpanishEntries: Object.keys(spanishFinance).length },
  personalDictionary: { scannedFiles: dictionaryFiles.length, catalogueKeys: dictionaryUiStrings.size, translated: dictionaryUiStrings.size - missingDictionary.length, missing: missingDictionary.length }
};
console.log(JSON.stringify(status, null, 2));
if (failures.length) {
  console.error("Language coverage gaps:", JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
