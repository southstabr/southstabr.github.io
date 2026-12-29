import test from "node:test";
import assert from "node:assert/strict";
import {readSharedPreferences,writeSharedPreferences,notifySharedPreferenceChange} from "../assets/js/shared/preferences-cookie.js";

function mockDocument(initial=[]) {
  const jar = new Map(initial);
  let lastSetCookie = "";
  const setCookies = [];
  return {
    get cookie() { return [...jar].map(([key,value]) => key + "=" + value).join("; "); },
    set cookie(value) {
      lastSetCookie = value;
      setCookies.push(value);
      const [pair,...attributes] = value.split(";");
      const separator = pair.indexOf("=");
      const name = pair.slice(0,separator);
      const content = pair.slice(separator+1);
      if (attributes.some(attribute => /^\s*Max-Age=0\s*$/i.test(attribute))) jar.delete(name);
      else jar.set(name,content);
    },
    get lastSetCookie() { return lastSetCookie; },
    get setCookies() { return setCookies; },
    jar
  };
}

const secureLocation = {hostname:"southstabr.github.io",protocol:"https:"};

test("display preferences use one host-only, versioned, secure cookie",()=>{
  const document = mockDocument();
  assert.equal(writeSharedPreferences({language:"en-CA",theme:"dark",languageSource:"manual",themeSource:"manual"},document,secureLocation),true);
  assert.deepEqual(readSharedPreferences(document,secureLocation),{
    language:"en-CA",theme:"dark",languageSource:"manual",themeSource:"manual"
  });
  const written = document.setCookies.find(value => value.startsWith("__Host-southstar.preferences.v2="));
  assert.ok(written,"The new preference cookie must be written");
  assert.ok(written.includes("Path=/"));
  assert.ok(written.includes("Max-Age=31536000"));
  assert.ok(written.includes("Secure"));
  assert.ok(written.includes("SameSite=Lax"));
  assert.equal(written.includes("Domain="),false);
});

test("changing one preference preserves the other and rejects unsupported values",()=>{
  const document = mockDocument();
  writeSharedPreferences({language:"pt-BR",theme:"dark"},document,secureLocation);
  writeSharedPreferences({language:"es-AR"},document,secureLocation);
  assert.deepEqual(readSharedPreferences(document,secureLocation),{
    language:"es-AR",theme:"dark",languageSource:"detected",themeSource:"default"
  });
  assert.equal(writeSharedPreferences({language:"fr-FR",theme:"system"},document,secureLocation),true);
  assert.equal(readSharedPreferences(document,secureLocation).language,"es-AR");
  assert.equal(readSharedPreferences(document,secureLocation).theme,"dark");
});

test("legacy preference cookies migrate to the new host-only cookie",()=>{
  const legacy = encodeURIComponent(JSON.stringify({v:1,language:"pt-BR",theme:"dark",languageSource:"account-mirror",themeSource:"account"}));
  const document = mockDocument([["southstar.preferences.v1",legacy]]);
  const saved = readSharedPreferences(document,secureLocation);
  assert.deepEqual(saved,{language:"pt-BR",theme:"dark",languageSource:"manual",themeSource:"manual"});
  assert.ok(document.jar.has("__Host-southstar.preferences.v2"));
  assert.equal(document.jar.has("southstar.preferences.v1"),false);
});

test("preference cookies are not written on insecure origins or without a host",()=>{
  const document = mockDocument();
  assert.equal(writeSharedPreferences({language:"en-CA"},document,{hostname:"southstabr.github.io",protocol:"http:"}),false);
  assert.equal(writeSharedPreferences({language:"en-CA"},document,{hostname:"",protocol:"https:"}),false);
  assert.equal(document.cookie,"");
  assert.equal(readSharedPreferences(document,{hostname:"southstabr.github.io",protocol:"http:"}),null);
});

test("Secure preference cookies also work on the localhost development origin",()=>{
  const document = mockDocument();
  const local = {hostname:"localhost",protocol:"http:"};
  assert.equal(writeSharedPreferences({language:"pt-BR",theme:"dark"},document,local),true);
  assert.equal(readSharedPreferences(document,local).language,"pt-BR");
  const written=document.setCookies.find(value=>value.startsWith("__Host-southstar.preferences.v2="));
  assert.ok(written?.includes("Secure"),"The development exception does not remove the Secure attribute");
});

test("malformed and unknown-version cookies fail closed",()=>{
  assert.equal(readSharedPreferences(mockDocument([["__Host-southstar.preferences.v2","%7Bbad"]]),secureLocation),null);
  const unknown = encodeURIComponent(JSON.stringify({v:9,language:"pt-BR",theme:"dark"}));
  assert.equal(readSharedPreferences(mockDocument([["__Host-southstar.preferences.v2",unknown]]),secureLocation),null);
});

test("clearing the theme override preserves the language preference",()=>{
  const document = mockDocument();
  writeSharedPreferences({language:"pt-BR",theme:"dark"},document,secureLocation);
  assert.equal(writeSharedPreferences({clearTheme:true},document,secureLocation),true);
  assert.deepEqual(readSharedPreferences(document,secureLocation),{
    language:"pt-BR",theme:null,languageSource:"detected",themeSource:"default"
  });
});

test("cross-tab changes use BroadcastChannel instead of localStorage pulses",()=>{
  const originalChannel = globalThis.BroadcastChannel;
  const originalWindow = globalThis.window;
  const sent = [];
  class FakeChannel {
    addEventListener() {}
    removeEventListener() {}
    postMessage(value) { sent.push(value); }
  }
  globalThis.BroadcastChannel = FakeChannel;
  globalThis.window = {dispatchEvent() { return true; }};
  try {
    assert.equal(notifySharedPreferenceChange(),true);
    assert.deepEqual(sent,[{type:"preferences-updated"}]);
  } finally {
    if (originalChannel === undefined) delete globalThis.BroadcastChannel;
    else globalThis.BroadcastChannel = originalChannel;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
