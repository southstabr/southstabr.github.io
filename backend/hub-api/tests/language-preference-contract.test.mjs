import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("account language preference is read and written only through an authenticated HUB session", () => {
  assert.match(api, /async function readLanguagePreference\(req, origin\)/);
  assert.match(api, /async function writeLanguagePreference\(req, origin\)/);
  assert.match(api, /identity\(req\)/);
  assert.match(api, /path==="\/preferences\/language"/);
  assert.match(api, /req\.method==="PUT" && path==="\/preferences\/language"/);
});

test("language preferences are restricted to the three supported SOUTHSTAR locales", () => {
  for (const locale of ["pt-BR", "es-AR", "en-CA"]) assert.ok(api.includes(locale));
  assert.match(api, /SUPPORTED_INTERFACE_LANGUAGES\.has\(language\)/);
  assert.match(api, /preferred_language_updated_at=NOW\(\)/);
});

test("/auth/me exposes the account-wide language preference for app bootstrapping", () => {
  assert.match(api, /preferredLanguage:user\.preferred_language\?\?null/);
});

test("theme preferences require authentication and only persist light or dark",()=>{
  assert.match(api,/async function readThemePreference/);
  assert.match(api,/async function writeThemePreference/);
  assert.ok(api.includes('path==="/preferences/theme"'));
  assert.ok(api.includes("preferred_theme_updated_at=NOW()"));
  assert.ok(api.includes('!["light","dark"].includes(value)'));
});


test("language and theme preference routes return the verified account ID", () => {
  assert.match(api, /async function readLanguagePreference\(req, origin\)[\s\S]*?userId: user\.id/);
  assert.match(api, /async function writeLanguagePreference\(req, origin\)[\s\S]*?userId: user\.id/);
  assert.match(api, /async function readThemePreference\(req,origin\)[\s\S]*?userId:user\.id/);
  assert.match(api, /async function writeThemePreference\(req,origin\)[\s\S]*?userId:user\.id/);
});


test("preference writes require the current authenticated user ID", () => {
  assert.match(api, /body\?\.expectedUserId !== "string" \|\| body\.expectedUserId !== user\.id/);
});
