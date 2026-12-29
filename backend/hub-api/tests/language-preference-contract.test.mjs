import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");

test("language and theme preferences are no longer read from or written to the account database",()=>{
  for(const route of ["/preferences/language","/preferences/theme"])assert.equal(api.includes(route),false,route);
  for(const identifier of ["readLanguagePreference","writeLanguagePreference","readThemePreference","writeThemePreference","preferred_language","preferred_theme","preferredLanguage","preferredTheme"])assert.equal(api.includes(identifier),false,identifier);
  assert.doesNotMatch(api,/UPDATE public\\.users SET preferred_/);
});

test("the authenticated account response contains identity and access data, not display preferences",()=>{
  assert.match(api,/user:{id:user.id,username:user.username,role:user.role,accountType:accountRow.account_type||user.account_type,lastLoginAt:user.last_login_at}/);
  assert.doesNotMatch(api,/preferredLanguage|preferredTheme/);
});
