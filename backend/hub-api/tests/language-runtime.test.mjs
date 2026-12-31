import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {
  normaliseLanguage,
  detectLanguage,
  resolveLanguageFromSignals,
  resolveInitialLanguage,
  isLanguageSwitcherRoute
} from "../../../assets/js/shared/language-runtime.js";

test("SOUTHSTABR exposes only its three supported interface locales", () => {
  assert.equal(normaliseLanguage("pt-BR"), "pt-BR");
  assert.equal(normaliseLanguage("es-AR"), "es-AR");
  assert.equal(normaliseLanguage("en-CA"), "en-CA");
  assert.equal(normaliseLanguage("es-ES"), "es-AR");
  assert.equal(normaliseLanguage("fr-FR"), null);
});

test("explicit browser language outranks regional hints", () => {
  assert.equal(resolveLanguageFromSignals({browserLanguages:["en-CA","pt-BR"],timeZone:"America/Fortaleza"}),"en-CA");
  assert.equal(resolveLanguageFromSignals({browserLanguages:["es-AR"],timeZone:"America/Toronto"}),"es-AR");
});

test("browser language and timezone resolve the locale without IP-based country inference", () => {
  assert.equal(resolveLanguageFromSignals({browserLanguages:["fr-FR"],timeZone:"America/Fortaleza"}),"pt-BR");
  assert.equal(resolveLanguageFromSignals({browserLanguages:[],timeZone:"America/Vancouver"}),"en-CA");
});

test("unsupported or absent signals use the declared Brazilian Portuguese fallback", () => {
  assert.equal(resolveLanguageFromSignals({browserLanguages:["de-DE"],timeZone:"Europe/Berlin"}),"pt-BR");
  assert.equal(resolveLanguageFromSignals({}),"pt-BR");
});

test("a saved locale is applied before browser signals", () => {
  const environment = {
    navigator:{languages:["en-CA"]},
    Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:"America/Fortaleza"})})}
  };
  assert.equal(resolveInitialLanguage("es-AR",environment),"es-AR");
});

test("the initial locale is resolved synchronously from browser and regional signals", () => {
  const brazil={navigator:{languages:["fr-FR"]},Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:"America/Fortaleza"})})}};
  const canada={navigator:{languages:["en-CA"]},Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:"America/Fortaleza"})})}};
  assert.equal(resolveInitialLanguage(null,brazil),"pt-BR");
  assert.equal(resolveInitialLanguage(null,canada),"en-CA");
});

test("the language switcher is restricted to the intended Southstabr pages", () => {
  for(const route of ["/","/dashboard/","/account/","/register/","/account/index.html"])assert.equal(isLanguageSwitcherRoute(route),true,route);
  for(const route of ["/renewal/","/privacy/","/terms/","/admin/","/admin/index.html"])assert.equal(isLanguageSwitcherRoute(route),false,route);
});

test("the preference runtime has no account database or localStorage persistence path",async()=>{
  const runtime=await readFile(new URL("../../../assets/js/shared/language-runtime.js",import.meta.url),"utf8");
  for (const forbidden of ["coreRequest","localStorage","preferredLanguage","preferredTheme","/preferences/language","/preferences/theme"]) assert.equal(runtime.includes(forbidden),false,forbidden);
  assert.match(runtime,/writeSharedPreferences/);
  assert.match(runtime,/subscribeSharedPreferenceChanges/);
});

test("initial language detection does not make IP lookup requests", async () => {
  const originalFetch=globalThis.fetch;
  let requestCount=0;
  globalThis.fetch=async()=>{requestCount+=1;throw new Error("Network access should not be needed for language detection.");};
  try{
    const locale=await detectLanguage({
      navigator:{languages:["fr-FR"]},
      Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:"Europe/Berlin"})})}
    });
    assert.equal(locale,"pt-BR");
    assert.equal(requestCount,0);
  }finally{globalThis.fetch=originalFetch;}
});
