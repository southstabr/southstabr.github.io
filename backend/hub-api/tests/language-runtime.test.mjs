import test from "node:test";
import assert from "node:assert/strict";
import { normaliseLanguage, resolveLanguageFromSignals } from "../../../assets/js/shared/language-runtime.js";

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
