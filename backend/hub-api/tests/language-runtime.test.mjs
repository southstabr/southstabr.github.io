import test from "node:test";
import assert from "node:assert/strict";
import {
  normaliseLanguage,
  resolveLanguageFromSignals,
  resolveInitialLanguage,
  isLanguageSwitcherRoute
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
    countryCode:"BR"
  }),"en-CA");
  assert.equal(resolveLanguageFromSignals({
    browserLanguages:["es-AR"],
    timeZone:"America/Toronto",
    countryCode:"CA"
  }),"es-AR");
});

test("timezone and IP country resolve the locale when browser preferences are unsupported", () => {
  assert.equal(resolveLanguageFromSignals({browserLanguages:["fr-FR"],timeZone:"America/Fortaleza"}),"pt-BR");
  assert.equal(resolveLanguageFromSignals({browserLanguages:["fr-FR"],countryCode:"AR"}),"es-AR");
  assert.equal(resolveLanguageFromSignals({browserLanguages:[],timeZone:"America/Vancouver"}),"en-CA");
});

test("unsupported or absent signals use the declared Brazilian Portuguese fallback", () => {
  assert.equal(resolveLanguageFromSignals({browserLanguages:["de-DE"],timeZone:"Europe/Berlin",countryCode:"DE"}),"pt-BR");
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
