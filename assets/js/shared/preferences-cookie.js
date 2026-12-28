const COOKIE_NAME = "southstar.preferences.v1";
const COOKIE_DOMAIN = "southstabr.github.io";
const PULSE_KEY = "southstar.preferences.pulse.v1";
const LANGUAGES = new Set(["pt-BR","es-AR","en-CA"]);
const THEMES = new Set(["light","dark"]);
const LANGUAGE_SOURCES = new Set(["manual","detected","account-mirror","legacy","local"]);
const THEME_SOURCES = new Set(["default","manual","account"]);

function compatibleHost(locationRef) {
  const host=String(locationRef?.hostname||"").toLowerCase();
  return host===COOKIE_DOMAIN||host.endsWith("."+COOKIE_DOMAIN);
}
function normaliseSource(value,allowed,fallback) {
  return typeof value==="string"&&allowed.has(value)?value:fallback;
}
export function readSharedPreferences(documentRef=globalThis.document,locationRef=globalThis.location) {
  if(!documentRef||!compatibleHost(locationRef))return null;
  try{
    const prefix=COOKIE_NAME+"=";
    const raw=String(documentRef.cookie||"").split(";").map(value=>value.trim()).find(value=>value.startsWith(prefix));
    if(!raw)return null;
    const parsed=JSON.parse(decodeURIComponent(raw.slice(prefix.length)));
    if(parsed?.v!==1)return null;
    return {
      language:LANGUAGES.has(parsed.language)?parsed.language:null,
      theme:THEMES.has(parsed.theme)?parsed.theme:null,
      languageSource:normaliseSource(parsed.languageSource,LANGUAGE_SOURCES,"manual"),
      themeSource:normaliseSource(parsed.themeSource,THEME_SOURCES,"manual")
    };
  }catch{return null;}
}
export function writeSharedPreferences(patch={},documentRef=globalThis.document,locationRef=globalThis.location) {
  if(!documentRef||!compatibleHost(locationRef)||locationRef?.protocol!=="https:")return false;
  const current=readSharedPreferences(documentRef,locationRef)||{};
  const language=LANGUAGES.has(patch.language)?patch.language:current.language||null;
  const clearTheme=patch.clearTheme===true;
  const theme=clearTheme?null:(THEMES.has(patch.theme)?patch.theme:current.theme||null);
  const next={
    v:1,
    language,
    theme,
    languageSource:normaliseSource(patch.languageSource,LANGUAGE_SOURCES,current.languageSource||"detected"),
    themeSource:clearTheme?"default":normaliseSource(patch.themeSource,THEME_SOURCES,current.themeSource||"default")
  };
  try{
    const value=encodeURIComponent(JSON.stringify(next));
    if(value.length>512)return false;
    documentRef.cookie=COOKIE_NAME+"="+value+"; Domain="+COOKIE_DOMAIN+"; Path=/; Max-Age=31536000; Secure; SameSite=Lax";
    return true;
  }catch{return false;}
}
export function notifySharedPreferenceChange(storage=globalThis.localStorage) {
  try{
    storage?.setItem(PULSE_KEY,String(Date.now()));
    return true;
  }catch{return false;}
}
export const SHARED_PREFERENCE_PULSE_KEY=PULSE_KEY;

if(typeof window!=="undefined"){
  window.SouthstarPreferences=Object.freeze({
    read:readSharedPreferences,
    write:writeSharedPreferences,
    notify:notifySharedPreferenceChange
  });
}
