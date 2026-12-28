import test from "node:test";
import assert from "node:assert/strict";
import {readSharedPreferences,writeSharedPreferences,notifySharedPreferenceChange,SHARED_PREFERENCE_PULSE_KEY} from "../assets/js/shared/preferences-cookie.js";

function mockDocument(initial=""){
  let cookie=initial,lastSetCookie="";
  return {get cookie(){return cookie;},set cookie(value){lastSetCookie=value;cookie=value.split(";")[0];},get lastSetCookie(){return lastSetCookie;}};
}

test("shared interface preferences use a small versioned cookie scoped to the SOUTHSTABR site",()=>{
  const document=mockDocument();
  const location={hostname:"southstabr.github.io",protocol:"https:"};
  assert.equal(writeSharedPreferences({language:"en-CA",theme:"dark",languageSource:"manual",themeSource:"manual"},document,location),true);
  const saved=readSharedPreferences(document,location);
  assert.deepEqual(saved,{language:"en-CA",theme:"dark",languageSource:"manual",themeSource:"manual"});
  assert.match(document.lastSetCookie,/Domain=southstabr\.github\.io/);
  assert.match(document.lastSetCookie,/Path=\//);
});

test("updating one preference preserves the other and never stores arbitrary values",()=>{
  const document=mockDocument();
  const location={hostname:"southstabr.github.io",protocol:"https:"};
  writeSharedPreferences({language:"pt-BR",theme:"dark"},document,location);
  writeSharedPreferences({language:"es-AR"},document,location);
  assert.deepEqual(readSharedPreferences(document,location),{
    language:"es-AR",theme:"dark",languageSource:"detected",themeSource:"default"
  });
  assert.equal(writeSharedPreferences({language:"fr-FR",theme:"system"},document,location),true);
  assert.equal(readSharedPreferences(document,location).language,"es-AR");
  assert.equal(readSharedPreferences(document,location).theme,"dark");
});

test("shared preference cookies are not written for unrelated domains or insecure origins",()=>{
  const document=mockDocument();
  assert.equal(writeSharedPreferences({language:"en-CA"},document,{hostname:"example.com",protocol:"https:"}),false);
  assert.equal(writeSharedPreferences({language:"en-CA"},document,{hostname:"southstabr.github.io",protocol:"http:"}),false);
  assert.equal(document.cookie,"");
  assert.equal(readSharedPreferences(document,{hostname:"example.com",protocol:"https:"}),null);
});

test("invalid and malformed preference cookies fail closed",()=>{
  const location={hostname:"southstabr.github.io",protocol:"https:"};
  assert.equal(readSharedPreferences(mockDocument("southstar.preferences.v1=%7Bbad"),location),null);
  assert.equal(readSharedPreferences(mockDocument("southstar.preferences.v1=%7B%22v%22%3A2%7D"),location),null);
});

test("clearing the shared theme override preserves the shared language preference",()=>{
  const document=mockDocument();
  const location={hostname:"southstabr.github.io",protocol:"https:"};
  writeSharedPreferences({language:"pt-BR",theme:"dark",themeSource:"manual"},document,location);
  assert.equal(writeSharedPreferences({clearTheme:true,themeSource:"default"},document,location),true);
  assert.deepEqual(readSharedPreferences(document,location),{
    language:"pt-BR",theme:null,languageSource:"detected",themeSource:"default"
  });
});

test("cross-tab notification stores only a change pulse, never preference values",()=>{
  const values=new Map();
  const storage={setItem:(key,value)=>values.set(key,value)};
  assert.equal(notifySharedPreferenceChange(storage),true);
  assert.equal(values.has(SHARED_PREFERENCE_PULSE_KEY),true);
  assert.match(values.get(SHARED_PREFERENCE_PULSE_KEY),/^\d+$/);
});
