import test from "node:test";
import assert from "node:assert/strict";
import {
  normaliseLanguage,
  detectLanguage,
  resolveLanguageFromSignals,
  resolveInitialLanguage,
  isLanguageSwitcherRoute,
  clearAccountMirrors,
  mayReusePreferenceMirrors
} from "../../../assets/js/shared/language-runtime.js";

test("SOUTHSTAR exposes only its three supported interface locales", () => {
  assert.equal(normaliseLanguage("pt-BR"), "pt-BR");
  assert.equal(normaliseLanguage("es-AR"), "es-AR");
  assert.equal(normaliseLanguage("en-CA"), "en-CA");
  assert.equal(normaliseLanguage("es-ES"), "es-AR");
  assert.equal(normaliseLanguage("fr-FR"), null);
});

test("explicit browser language outranks regional hints", () => {
  assert.equal(resolveLanguageFromSignals({
    browserLanguages:["en-CA","pt-BR"],
    timeZone:"America/Fortaleza",
  }),"en-CA");
  assert.equal(resolveLanguageFromSignals({
    browserLanguages:["es-AR"],
    timeZone:"America/Toronto",
  }),"es-AR");
});

test("browser language and timezone resolve the locale without IP-based country inference", () => {
  assert.equal(resolveLanguageFromSignals({browserLanguages:["fr-FR"],timeZone:"America/Fortaleza"}),"pt-BR");
  assert.equal(resolveLanguageFromSignals({browserLanguages:[],timeZone:"America/Vancouver"}),"en-CA");
});

test("unsupported or absent signals use the declared Brazilian Portuguese fallback", () => {
  assert.equal(resolveLanguageFromSignals({browserLanguages:["de-DE"],timeZone:"Europe/Berlin"}),"pt-BR");
  assert.equal(resolveLanguageFromSignals({}),"pt-BR");
});

test("a saved locale is applied before remote account preference reconciliation", () => {
  const environment = {
    navigator: { languages: ["en-CA"] },
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: "America/Fortaleza" }) }) }
  };
  assert.equal(resolveInitialLanguage("es-AR", environment), "es-AR");
});

test("the initial locale is resolved synchronously from browser and regional signals", () => {
  const brazil = {
    navigator: { languages: ["fr-FR"] },
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: "America/Fortaleza" }) }) }
  };
  const canada = {
    navigator: { languages: ["en-CA"] },
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: "America/Fortaleza" }) }) }
  };
  assert.equal(resolveInitialLanguage(null, brazil), "pt-BR");
  assert.equal(resolveInitialLanguage(null, canada), "en-CA");
});

test("the language switcher is restricted to the four intended SOUTHSTABR pages", () => {
  for (const route of ["/", "/dashboard/", "/account/", "/register/", "/account/index.html"]) {
    assert.equal(isLanguageSwitcherRoute(route), true, route);
  }
  for (const route of ["/renewal/", "/privacy/", "/terms/", "/moneta/", "/dictionary/"]) {
    assert.equal(isLanguageSwitcherRoute(route), false, route);
  }
});


test("sign-out cleanup removes only account preference mirrors and preserves product data", () => {
  const values = new Map([
    ["southstar.language.preference.v1", "en-CA"],
    ["spantial.interface-language.v1", "en-CA"],
    ["southstar.theme.preference.v1", "dark"],
    ["southstar.theme.preference.source.v1", "account"],
    ["southstar.theme.preference.reconciliation.v1", "{}"],
    ["southstar.account.preference-owner.v1", "user-a"],
    ["personal-dictionary.library.v2", "{\"entries\":[]}"],
    ["moneta.profile-index.v2", "{\"profiles\":[]}"]
  ]);
  const storage = { removeItem: key => values.delete(key) };

  assert.equal(clearAccountMirrors(storage), true);
  for (const key of [
    "southstar.language.preference.v1",
    "spantial.interface-language.v1",
    "southstar.theme.preference.v1",
    "southstar.theme.preference.source.v1",
    "southstar.theme.preference.reconciliation.v1",
    "southstar.account.preference-owner.v1"
  ]) assert.equal(values.has(key), false, key);

  assert.equal(values.has("personal-dictionary.library.v2"), true);
  assert.equal(values.has("moneta.profile-index.v2"), true);
});

test("sign-out preference cleanup safely handles unavailable storage", () => {
  assert.equal(clearAccountMirrors(null), false);
  assert.equal(clearAccountMirrors({}), false);
});


test("initial language detection does not make IP lookup requests", async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    throw new Error("Network access should not be needed for language detection.");
  };
  try {
    const locale = await detectLanguage({
      navigator: { languages: ["fr-FR"] },
      Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: "Europe/Berlin" }) }) }
    });
    assert.equal(locale, "pt-BR");
    assert.equal(requestCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("account preference mirrors are reused only by their owning account", () => {
  assert.equal(mayReusePreferenceMirrors("user-a","user-a","account-mirror","account"), true);
  assert.equal(mayReusePreferenceMirrors("user-b","user-a","account-mirror","account"), false);
  assert.equal(mayReusePreferenceMirrors("user-b",null,"account-mirror","account"), false);
  assert.equal(mayReusePreferenceMirrors("user-b",null,"manual","manual"), true);
  assert.equal(mayReusePreferenceMirrors("user-b",null,"detected","default"), true);
  assert.equal(mayReusePreferenceMirrors("user-b",null,null,null), true);
  assert.equal(mayReusePreferenceMirrors("user-b",null,"legacy","default"), false);
  assert.equal(mayReusePreferenceMirrors("user-b",null,"local","default"), false);
  assert.equal(mayReusePreferenceMirrors("user-b",null,"manual","unknown"), false);
  assert.equal(mayReusePreferenceMirrors(null,"user-a","account-mirror","account"), false);
});
