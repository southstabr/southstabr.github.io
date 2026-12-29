const COOKIE_NAME = "__Host-southstar.preferences.v2";
const LEGACY_COOKIE_NAME = "southstar.preferences.v1";
const CHANNEL_NAME = "southstar.preferences.v2";
const LEGACY_STORAGE_KEYS = Object.freeze([
  "southstar.language.preference.v1",
  "spantial.interface-language.v1",
  "southstar.theme.preference.v1",
  "southstar.theme.preference.source.v1",
  "southstar.theme.preference.reconciliation.v1",
  "southstar.account.preference-owner.v1",
  "southstar.preferences.pulse.v1"
]);
const LANGUAGES = new Set(["pt-BR","es-AR","en-CA"]);
const THEMES = new Set(["light","dark"]);
const LANGUAGE_SOURCES = new Set(["manual","detected","legacy"]);
const THEME_SOURCES = new Set(["default","manual"]);
let preferenceChannel = null;
let legacyCleanupDone = false;

function secureOrigin(locationRef) {
  const host = String(locationRef?.hostname || "").toLowerCase();
  const loopback = ["localhost","127.0.0.1","::1","[::1]"].includes(host);
  return Boolean(host) && (locationRef.protocol === "https:" || loopback);
}
function normaliseSource(value,allowed,fallback) {
  return typeof value === "string" && allowed.has(value) ? value : fallback;
}
function parseCookie(documentRef,name) {
  try {
    const prefix = name + "=";
    const item = String(documentRef.cookie || "").split(";").map(value => value.trim()).find(value => value.startsWith(prefix));
    if (!item) return null;
    const parsed = JSON.parse(decodeURIComponent(item.slice(prefix.length)));
    if (!parsed || ![1,2].includes(parsed.v)) return null;
    return {
      language: LANGUAGES.has(parsed.language) ? parsed.language : null,
      theme: THEMES.has(parsed.theme) ? parsed.theme : null,
      languageSource: normaliseSource(parsed.languageSource,LANGUAGE_SOURCES,"manual"),
      themeSource: normaliseSource(parsed.themeSource,THEME_SOURCES,"manual")
    };
  } catch {
    return null;
  }
}
function cleanupLegacyStorage() {
  if (legacyCleanupDone) return;
  legacyCleanupDone = true;
  try {
    const storage = globalThis.localStorage;
    for (const key of LEGACY_STORAGE_KEYS) storage?.removeItem(key);
  } catch {}
}
function expireLegacyCookie(documentRef) {
  try {
    documentRef.cookie = LEGACY_COOKIE_NAME + "=; Domain=southstabr.github.io; Path=/; Max-Age=0; Secure; SameSite=Lax";
    documentRef.cookie = LEGACY_COOKIE_NAME + "=; Path=/; Max-Age=0; Secure; SameSite=Lax";
  } catch {}
}
function channel() {
  if (preferenceChannel) return preferenceChannel;
  try {
    if (typeof BroadcastChannel === "function") preferenceChannel = new BroadcastChannel(CHANNEL_NAME);
  } catch {}
  return preferenceChannel;
}
export function readSharedPreferences(documentRef=globalThis.document,locationRef=globalThis.location) {
  if (!documentRef || !secureOrigin(locationRef)) return null;
  cleanupLegacyStorage();
  const current = parseCookie(documentRef,COOKIE_NAME);
  if (current) return current;
  const legacy = parseCookie(documentRef,LEGACY_COOKIE_NAME);
  if (!legacy) return null;
  writeSharedPreferences(legacy,documentRef,locationRef);
  return legacy;
}
export function writeSharedPreferences(patch={},documentRef=globalThis.document,locationRef=globalThis.location) {
  if (!documentRef || !secureOrigin(locationRef)) return false;
  const current = parseCookie(documentRef,COOKIE_NAME) || parseCookie(documentRef,LEGACY_COOKIE_NAME) || {};
  const clearTheme = patch.clearTheme === true;
  const next = {
    v: 2,
    language: LANGUAGES.has(patch.language) ? patch.language : current.language || null,
    theme: clearTheme ? null : (THEMES.has(patch.theme) ? patch.theme : current.theme || null),
    languageSource: normaliseSource(patch.languageSource,LANGUAGE_SOURCES,current.languageSource || "detected"),
    themeSource: clearTheme ? "default" : normaliseSource(patch.themeSource,THEME_SOURCES,current.themeSource || "default")
  };
  try {
    const value = encodeURIComponent(JSON.stringify(next));
    if (value.length > 512) return false;
    documentRef.cookie = COOKIE_NAME + "=" + value + "; Path=/; Max-Age=31536000; Secure; SameSite=Lax";
    const saved = parseCookie(documentRef,COOKIE_NAME);
    if (!saved) return false;
    expireLegacyCookie(documentRef);
    cleanupLegacyStorage();
    return true;
  } catch {
    return false;
  }
}
export function notifySharedPreferenceChange() {
  let notified = false;
  try {
    const bus = channel();
    if (bus) {
      bus.postMessage({type:"preferences-updated"});
      notified = true;
    }
  } catch {}
  try {
    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("southstar:preferenceschange"));
      notified = true;
    }
  } catch {}
  return notified;
}
export function subscribeSharedPreferenceChanges(callback) {
  if (typeof callback !== "function") return () => {};
  const bus = channel();
  try { bus?.addEventListener("message",callback); } catch {}
  try { window.addEventListener("southstar:preferenceschange",callback); } catch {}
  return () => {
    try { bus?.removeEventListener("message",callback); } catch {}
    try { window.removeEventListener("southstar:preferenceschange",callback); } catch {}
  };
}

if (typeof window !== "undefined") {
  window.SouthstarPreferences = Object.freeze({
    read: readSharedPreferences,
    write: writeSharedPreferences,
    notify: notifySharedPreferenceChange,
    subscribe: subscribeSharedPreferenceChanges
  });
}
