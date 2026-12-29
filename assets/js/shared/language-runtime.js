import {coreRequest} from "./core-api.js?v=southstabr-core-api-v2";
import {readSharedPreferences,writeSharedPreferences,notifySharedPreferenceChange,SHARED_PREFERENCE_PULSE_KEY} from "./preferences-cookie.js";

const LOCALES = Object.freeze(["pt-BR", "es-AR", "en-CA"]);
const NAMES = Object.freeze({"pt-BR":"Português (Brasil)","es-AR":"Español (Argentina)","en-CA":"English (Canada)"});
const KEY = "southstar.language.preference.v1";
const LEGACY_KEY = "spantial.interface-language.v1";
const THEME_KEY = "southstar.theme.preference.v1";
const THEME_SOURCE_KEY = "southstar.theme.preference.source.v1";
const ACCOUNT_OWNER_KEY = "southstar.account.preference-owner.v1";
const catalogs = Object.create(null);
const textSources = new WeakMap();
const attributeSources = new WeakMap();
const legalBootstrapSources = globalThis.window?.__SOUTHSTABR_LEGAL_BOOTSTRAP_SOURCES__ || null;
let locale = "pt-BR", product = "hub", signedIn = null, signedInUserId = null, syncPending = false;
let theme = "light", themeSyncPending = false, themeVersion = 0;
let manualVersion = 0, observer = null, switcher = null, ready = null;
let languageTransitionLayer = null;
const languageRuntimeInstance = {};
const languageShiftCoordinator = (() => {
  const key = "__southstarLanguageShiftCoordinator";
  const existing = globalThis.window?.[key];
  if (existing && typeof existing === "object") return existing;
  const state = {token:0,activePromise:null,activeTarget:null,activeOwner:null,toastTimer:null};
  if (globalThis.window) Object.defineProperty(globalThis.window,key,{
    value:state,configurable:false,enumerable:false,writable:false
  });
  return state;
})();

function ensureLanguageTransitionLayer() {
  if (languageTransitionLayer?.isConnected) return languageTransitionLayer;
  const existing = document.getElementById("language-transition-layer");
  if (existing) {
    languageTransitionLayer = existing;
    return existing;
  }
  const layer = document.createElement("div");
  layer.id = "language-transition-layer";
  layer.dataset.state = "idle";
  layer.setAttribute("data-no-translate", "");
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = '<div class="language-transition__panel"><div class="language-transition__exchange"><div class="language-transition__language language-transition__language--from" data-transition-from>English (Canada)</div><div class="language-transition__route" aria-hidden="true"><span></span></div><div class="language-transition__language language-transition__language--target" data-transition-to>Português (Brasil)</div></div><p class="language-transition__message" data-transition-message>Changing language</p></div>';
  document.body.append(layer);
  languageTransitionLayer = layer;
  return layer;
}

function waitForFrame() {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}
function showLanguageResultToast(message, failed = false) {
  // A result can only be announced after every active Language Shift veil is gone.
  if (document.documentElement.hasAttribute("data-language-transition") ||
      document.getElementById("language-transition-layer")) return;
  const previous = document.getElementById("language-result-toast");
  if (previous) previous.remove();
  if (languageShiftCoordinator.toastTimer) clearTimeout(languageShiftCoordinator.toastTimer);
  const toast = document.createElement("div");
  toast.id = "language-result-toast";
  toast.dataset.state = "entering";
  toast.dataset.result = failed ? "failed" : "complete";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.textContent = message;
  document.body.append(toast);
  requestAnimationFrame(() => {
    if (toast.isConnected) toast.dataset.state = "visible";
  });
  languageShiftCoordinator.toastTimer = setTimeout(() => {
    if (!toast.isConnected) return;
    toast.dataset.state = "leaving";
    languageShiftCoordinator.toastTimer = setTimeout(() => toast.remove(), 420);
  }, 2400);
}
function waitForTransition(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}
function blockLanguageTransitionInput(event) {
  if (!document.documentElement.hasAttribute("data-language-transition")) return;
  if (event.type === "keydown" && (event.metaKey || event.ctrlKey || event.altKey)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
function transitionCopy(next) {
  return ({
    "pt-BR": {message:"Trocando o idioma",done:"Idioma atualizado",failed:"Não foi possível trocar o idioma"},
    "es-AR": {message:"Cambiando el idioma",done:"Idioma actualizado",failed:"No se pudo cambiar el idioma"},
    "en-CA": {message:"Changing language",done:"Language updated",failed:"The language could not be changed"}
  })[next] || {message:"Changing language",done:"Language updated",failed:"The language could not be changed"};
}
async function runLanguageTransition(next, token) {
  if (next === locale) return true;
  // A previous confirmation must never be carried underneath a new blur veil.
  document.getElementById("language-result-toast")?.remove();
  if (languageShiftCoordinator.toastTimer) clearTimeout(languageShiftCoordinator.toastTimer);
  languageShiftCoordinator.toastTimer = null;
  const layer = ensureLanguageTransitionLayer();
  const copy = transitionCopy(next);
  const previous = locale;
  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  // Keep the complete Language Shift on screen long enough to read comfortably.
  const enterDuration = reducedMotion ? 1 : 900;
  const settleDuration = reducedMotion ? 1 : 2200;
  const confirmDuration = reducedMotion ? 1 : 500;
  const revealDuration = reducedMotion ? 1 : 900;
  const from = layer.querySelector("[data-transition-from]");
  const to = layer.querySelector("[data-transition-to]");
  const message = layer.querySelector("[data-transition-message]");
  if (from) from.textContent = NAMES[previous] || previous;
  if (to) to.textContent = NAMES[next] || next;
  if (message) message.textContent = copy.message;

  document.documentElement.dataset.languageTransition = "active";
  document.body.setAttribute("aria-busy", "true");
  layer.setAttribute("aria-hidden", "false");
  layer.dataset.state = "covering";
  document.addEventListener("click",blockLanguageTransitionInput,true);
  document.addEventListener("keydown",blockLanguageTransitionInput,true);
  let succeeded = false;
  try {
    await waitForFrame();
    await waitForFrame();
    await waitForTransition(enterDuration);
    if (token !== languageShiftCoordinator.token) return false;

    try {
      locale = next;
      apply();
      publishLanguageChange();
      succeeded = true;
      layer.dataset.state = "transferring";
    } catch {
      locale = previous;
      try { apply(); } catch { /* Keep the transition surface available even if recovery also fails. */ }
      layer.dataset.state = "failed";
      if (message) message.textContent = copy.failed;
    }

    await waitForTransition(settleDuration);
    if (token !== languageShiftCoordinator.token) return false;

    if (succeeded) {
      layer.dataset.state = "complete";
      if (message) message.textContent = "";
    }
    await waitForTransition(confirmDuration);
    if (token !== languageShiftCoordinator.token) return false;

    layer.dataset.state = "revealing";
    document.documentElement.dataset.languageTransition = "revealing";
    // Let the browser commit the revealing styles before starting the full CSS window.
    await waitForFrame();
    await waitForTransition(revealDuration);
    return succeeded && token === languageShiftCoordinator.token;
  } finally {
    if (token === languageShiftCoordinator.token) {
      layer.setAttribute("aria-hidden", "true");
      layer.remove();
      languageTransitionLayer = null;
      document.body.removeAttribute("aria-busy");
      delete document.documentElement.dataset.languageTransition;
      document.removeEventListener("click",blockLanguageTransitionInput,true);
      document.removeEventListener("keydown",blockLanguageTransitionInput,true);
      // Do not create the toast until the veil is gone from the DOM and a fresh
      // pair of frames has painted the fully restored page.
      await waitForFrame();
      await waitForFrame();
      if (token === languageShiftCoordinator.token) showLanguageResultToast(succeeded ? copy.done : copy.failed, !succeeded);
    }
  }
}

function applyLanguageWithTransition(next) {
  if (next === locale) return Promise.resolve(true);
  // Cache-busted imports can still create separate ES module instances. They
  // must share one in-flight transition and one completion notification.
  if (languageShiftCoordinator.activePromise) {
    if (languageShiftCoordinator.activeTarget === next) {
      return languageShiftCoordinator.activePromise;
    }
    // The owning runtime may supersede its own transition. A second ES module
    // instance must never cancel or replace the operation already on screen.
    if (languageShiftCoordinator.activeOwner !== languageRuntimeInstance) {
      return Promise.resolve(false);
    }
  }
  const token = ++languageShiftCoordinator.token;
  languageShiftCoordinator.activeTarget = next;
  languageShiftCoordinator.activeOwner = languageRuntimeInstance;
  const operation = runLanguageTransition(next, token);
  languageShiftCoordinator.activePromise = operation;
  const release = () => {
    if (languageShiftCoordinator.activePromise === operation) {
      languageShiftCoordinator.activePromise = null;
      languageShiftCoordinator.activeTarget = null;
      languageShiftCoordinator.activeOwner = null;
    }
  };
  operation.then(release, release);
  return operation;
}

export function normaliseLanguage(value) {
  const raw = String(value || "").trim().replaceAll("_", "-").toLowerCase();
  const exact = LOCALES.find((item) => item.toLowerCase() === raw);
  if (exact) return exact;
  return ({pt:"pt-BR",es:"es-AR",en:"en-CA"})[raw.split("-")[0]] || null;
}

function timezoneSignal(zone) {
  if (zone.startsWith("America/Argentina/") || zone === "America/Buenos_Aires") return "es-AR";
  const brazilZones = new Set([
    "America/Araguaina","America/Bahia","America/Belem","America/Boa_Vista","America/Campo_Grande",
    "America/Cuiaba","America/Eirunepe","America/Fortaleza","America/Maceio","America/Manaus",
    "America/Noronha","America/Porto_Velho","America/Recife","America/Rio_Branco","America/Santarem","America/Sao_Paulo"
  ]);
  if (brazilZones.has(zone)) return "pt-BR";
  const canadaZones = new Set([
    "America/Atikokan","America/Blanc-Sablon","America/Cambridge_Bay","America/Creston","America/Dawson",
    "America/Dawson_Creek","America/Edmonton","America/Fort_Nelson","America/Glace_Bay","America/Goose_Bay",
    "America/Halifax","America/Inuvik","America/Iqaluit","America/Moncton","America/Montreal","America/Nipigon",
    "America/Pangnirtung","America/Rainy_River","America/Rankin_Inlet","America/Regina","America/Resolute",
    "America/St_Johns","America/Swift_Current","America/Thunder_Bay","America/Toronto","America/Vancouver",
    "America/Whitehorse","America/Winnipeg","America/Yellowknife"
  ]);
  return canadaZones.has(zone) ? "en-CA" : null;
}
export function resolveLanguageFromSignals(signals = {}) {
  const scores = {"pt-BR":0,"es-AR":0,"en-CA":0};
  const browser = Array.isArray(signals.browserLanguages) ? signals.browserLanguages : [signals.browserLanguage].filter(Boolean);
  browser.forEach((value, index) => {
    const raw = String(value || "").trim().replaceAll("_", "-");
    const mapped = normaliseLanguage(raw);
    if (!mapped) return;
    scores[mapped] += Math.max(60, 180 - index * 70);
  });
  const zone = timezoneSignal(String(signals.timeZone || ""));
  if (zone) scores[zone] += 30;
  const ranked = LOCALES.map((key, order) => ({key, score:scores[key], order}))
    .sort((a,b) => b.score-a.score || a.order-b.order);
  return ranked[0].score > 0 ? ranked[0].key : "pt-BR";
}

function normalisePathname(value) {
  const path = String(value || "/").split(/[?#]/, 1)[0]
    .replace(/\/index\.html?$/i, "")
    .replace(/\/+$/, "");
  return path || "/";
}

const LANGUAGE_SWITCHER_ROUTES = new Set(["/", "/dashboard", "/account", "/register"]);

export function isLanguageSwitcherRoute(
  pathname = globalThis.location?.pathname || "/",
  search = globalThis.location?.search || ""
) {
  const route = normalisePathname(pathname);
  if (route === "/account") {
    const rawSearch = String(search || "");
    const params = new URLSearchParams(rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch);
    if (["pending", "return"].includes(params.get("payment"))) return false;
  }
  return LANGUAGE_SWITCHER_ROUTES.has(route);
}

export function resolveInitialLanguage(storedLocale, environment = globalThis) {
  const saved = normaliseLanguage(storedLocale);
  if (saved) return saved;
  const nav = environment.navigator || {};
  const browserLanguages = Array.isArray(nav.languages) && nav.languages.length
    ? nav.languages : [nav.language || ""];
  let timeZone = "";
  try { timeZone = environment.Intl?.DateTimeFormat?.().resolvedOptions?.().timeZone || ""; } catch {}
  return resolveLanguageFromSignals({browserLanguages, timeZone});
}

export async function detectLanguage(environment = globalThis) {
  const nav = environment.navigator || {};
  const browserLanguages = Array.isArray(nav.languages) && nav.languages.length ? nav.languages : [nav.language || ""];
  let timeZone = "";
  try { timeZone = environment.Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch {}
  return resolveLanguageFromSignals({browserLanguages,timeZone});
}

function localStorageRef() { try { return globalThis.localStorage; } catch { return null; } }
function readLocal() {
  const shared=readSharedPreferences();
  const sharedLanguage=normaliseLanguage(shared?.language);
  if(sharedLanguage)return {locale:sharedLanguage,source:shared.languageSource||"manual"};
  try {
    const store = localStorageRef();
    const value = store?.getItem(KEY);
    if (value) {
      const item = JSON.parse(value);
      const parsed = normaliseLanguage(item?.locale);
      if (parsed) return {locale:parsed,source:item.source || "local"};
    }
    const old = normaliseLanguage(store?.getItem(LEGACY_KEY));
    if (old) return {locale:old,source:"legacy"};
  } catch {}
  return null;
}
function persistLocal(next, source) {
  const saved=writeSharedPreferences({language:next,languageSource:source});
  try {
    const store = localStorageRef();
    if(saved){
      store?.removeItem(KEY);
      store?.removeItem(LEGACY_KEY);
      notifySharedPreferenceChange(store);
    }else{
      store?.setItem(KEY,JSON.stringify({locale:next,source,updatedAt:new Date().toISOString()}));
      store?.setItem(LEGACY_KEY,next);
    }
  } catch { /* Page-level locale remains active without storage access. */ }
}
function readAccountOwner() {
  try { return localStorageRef()?.getItem(ACCOUNT_OWNER_KEY) || null; } catch { return null; }
}
export function mayReusePreferenceMirrors(userId, savedOwner, languageSource, themeSource) {
  if (typeof userId !== "string" || !userId.trim()) return false;
  if (savedOwner) return savedOwner === userId;
  const anonymousLanguageSource = languageSource === null || ["manual","detected"].includes(languageSource);
  const anonymousThemeSource = themeSource === null || ["manual","default"].includes(themeSource);
  return anonymousLanguageSource && anonymousThemeSource;
}

function persistAccountOwner(userId) {
  if (typeof userId !== "string" || !userId.trim()) return false;
  try { localStorageRef()?.setItem(ACCOUNT_OWNER_KEY,userId); return true; } catch { return false; }
}

async function preference(method, next) {
  if(method==="GET"){
    try{
      const data=await coreRequest("/auth/me");
      return {authenticated:true,userId:data.user?.id||null,language:data.user?.preferredLanguage??null,updatedAt:data.user?.preferredLanguageUpdatedAt??null};
    }catch(error){
      if(error.status===401)return {authenticated:false};
      throw new Error("SOUTHSTAR account preferences are temporarily unavailable.");
    }
  }
  if (!signedInUserId) throw new Error("The signed-in account could not be verified for this preference write.");
  try{
    const data=await coreRequest("/preferences/language",{
      method:"PUT",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({language:next,expectedUserId:signedInUserId})
    });
    return {authenticated:true,...data};
  }catch(error){
    if(error.status===401)return {authenticated:false};
    throw new Error(error.message||"The language preference could not be saved.");
  }
}
function normaliseTheme(value){return value==="light"||value==="dark"?value:null;}
function readLocalTheme(){
  const shared=readSharedPreferences();
  return normaliseTheme(shared?.theme)||(()=>{try{return normaliseTheme(localStorageRef()?.getItem(THEME_KEY));}catch{return null;}})();
}
function readLocalThemeSource(){
  const shared=readSharedPreferences();
  if(shared?.theme)return shared.themeSource||"manual";
  try{
    const source=localStorageRef()?.getItem(THEME_SOURCE_KEY);
    return ["default","manual","account"].includes(source)?source:null;
  }catch{return null;}
}
function persistLocalTheme(value,source="manual"){
  const safeSource=["default","manual","account"].includes(source)?source:"manual";
  const saved=writeSharedPreferences({theme:value,themeSource:safeSource});
  try{
    const store=localStorageRef();
    if(saved){
      store?.removeItem(THEME_KEY);
      store?.removeItem(THEME_SOURCE_KEY);
      notifySharedPreferenceChange(store);
    }else{
      store?.setItem(THEME_KEY,value);
      store?.setItem(THEME_SOURCE_KEY,safeSource);
    }
  }catch{}
}
const ACCOUNT_PREFERENCE_MIRROR_KEYS = Object.freeze([
  KEY,
  LEGACY_KEY,
  THEME_KEY,
  THEME_SOURCE_KEY,
  "southstar.theme.preference.reconciliation.v1",
  ACCOUNT_OWNER_KEY
]);

export function clearAccountMirrors(storage = localStorageRef()) {
  if (!storage || typeof storage.removeItem !== "function") return false;
  try {
    for (const key of ACCOUNT_PREFERENCE_MIRROR_KEYS) storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
function applyTheme(){
  if(!globalThis.document?.documentElement)return;
  document.documentElement.dataset.theme=theme;
  document.documentElement.style.colorScheme=theme;
  const themeMeta=document.querySelector('meta[name="theme-color"]');
  if(themeMeta)themeMeta.content=theme==="dark"?"#000000":"#f1f2ee";
  updateThemeToggle();
}
async function themePreference(method,next){
  if(method==="GET"){
    try{
      const data=await coreRequest("/auth/me");
      return {authenticated:true,userId:data.user?.id||null,theme:data.user?.preferredTheme??"light",updatedAt:data.user?.preferredThemeUpdatedAt??null};
    }catch(error){
      if(error.status===401)return {authenticated:false};
      throw new Error("SOUTHSTAR account preferences are temporarily unavailable.");
    }
  }
  if(!signedInUserId)throw new Error("The signed-in account could not be verified for this preference write.");
  try{
    const data=await coreRequest("/preferences/theme",{
      method:"PUT",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({theme:next,expectedUserId:signedInUserId})
    });
    return {authenticated:true,...data};
  }catch(error){
    if(error.status===401)return {authenticated:false};
    throw new Error(error.message||"The theme preference could not be saved.");
  }
}
async function saveRemoteTheme(){
  // Keep a local mirror even for authenticated accounts. It is the first-paint
  // source on the next visit while the dashboard confirms the database value.
  persistLocalTheme(theme);
  if(!isDashboardPreferenceRoute())return true;
  try{
    const result=await themePreference("PUT",theme);
    signedIn=result.authenticated===true;
    if (signedIn && (!result.userId || (signedInUserId && result.userId!==signedInUserId))) throw new Error("The authenticated account changed during preference synchronisation.");
    if (signedIn) { signedInUserId=result.userId; persistAccountOwner(result.userId); }
    else {
      signedInUserId=null;
      clearAccountMirrors();
      persistLocalTheme(theme,"manual");
    }
    themeSyncPending=false;
    if(signedIn)persistLocalTheme(theme,"account");
    return true;
  }catch{
    themeSyncPending=true;
    persistLocalTheme(theme,"manual");
    return false;
  }
}

function translate(value) {
  const original = String(value ?? "");
  if (locale === "en-CA") return original;
  const key = original.trim().replace(/\s+/g," ");
  const translated = catalogs[product]?.[locale]?.[key] ?? catalogs.common?.[locale]?.[key];
  if (typeof translated !== "string") return original;
  return (original.match(/^\s*/)?.[0] || "") + translated + (original.match(/\s*$/)?.[0] || "");
}
function excluded(node) {
  return !node?.parentElement || Boolean(node.parentElement.closest(
    "script,style,code,pre,textarea,input,select,[contenteditable],[data-user-content],[data-no-translate],.lexical-text,.language-switcher-host"
  ));
}
function translateText(node) {
  if (!node || excluded(node)) return;
  const current = node.nodeValue || "";
  let record = textSources.get(node);
  if (!record) {
    const bootstrapSource = legalBootstrapSources?.text?.get(node);
    record = {source:typeof bootstrapSource === "string" ? bootstrapSource : current,last:current};
    textSources.set(node,record);
  }
  else if (current !== record.last && current !== record.source) record.source = current;
  const next = translate(record.source);
  if (next !== current) node.nodeValue = next;
  record.last = next;
}
function translateAttrs(element) {
  if (!element || element.closest?.("[data-user-content],[data-no-translate],.language-switcher-host")) return;
  let records = attributeSources.get(element);
  if (!records) { records = new Map(); attributeSources.set(element,records); }
  for (const name of ["placeholder","aria-label","aria-description","title","alt","content"]) {
    if (!element.hasAttribute?.(name)) continue;
    const current = element.getAttribute(name) || "";
    let record = records.get(name);
    if (!record) {
      const bootstrapSource = legalBootstrapSources?.attributes?.get(element)?.get(name);
      record = {source:typeof bootstrapSource === "string" ? bootstrapSource : current,last:current};
      records.set(name,record);
    }
    else if (current !== record.last && current !== record.source) record.source = current;
    const next = translate(record.source);
    if (next !== current) element.setAttribute(name,next);
    record.last = next;
  }
}
function translateTree(root = document) {
  const doc = root.nodeType === 9 ? root : root.ownerDocument;
  const Filter = doc?.defaultView?.NodeFilter || globalThis.NodeFilter;
  if (!doc || !Filter) return;
  if (root.nodeType === 1) translateAttrs(root);
  const walker = doc.createTreeWalker(root,Filter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) translateText(node);
  root.querySelectorAll?.("*").forEach(translateAttrs);
}
function apply() {
  if (!globalThis.document?.documentElement) return;
  document.documentElement.lang = locale;
  document.documentElement.dataset.interfaceLanguage = locale;
  translateTree(document);
  updateSwitcher();
}
function observe() {
  if (observer || !globalThis.MutationObserver || !document.documentElement) return;
  observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") translateText(record.target);
      else if (record.type === "attributes") translateAttrs(record.target);
      else for (const node of record.addedNodes) {
        if (node.nodeType === Node.TEXT_NODE) translateText(node);
        else if (node.nodeType === Node.ELEMENT_NODE) translateTree(node);
      }
    }
  });
  observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["placeholder","aria-label","aria-description","title","alt","content"]});
}

function isLegalLanguageRoute(pathname = window.location.pathname) {
  return new Set(["/terms", "/privacy"]).has(normalisePathname(pathname));
}

function switcherMarkup(){
  const choose=locale==="en-CA"?"Choose language":locale==="es-AR"?"Elegí el idioma":"Escolha o idioma";
  const options=LOCALES.map(key=>'<button type="button" role="menuitemradio" aria-checked="'+String(key===locale)+'" data-language="'+key+'">'+NAMES[key]+'</button>').join("");
  return '<style>'+
    ':host{position:relative;z-index:30;display:inline-flex;flex:0 0 auto;align-self:center;color-scheme:inherit;font:13px system-ui;pointer-events:auto}'+
    '.controls{display:inline-flex;align-items:center;gap:8px}.wrap{position:relative}'+
    '.theme-trigger,.language-trigger{display:inline-flex;min-height:38px;align-items:center;justify-content:center;gap:9px;padding:0 11px;border:1px solid var(--ss-line,#d8ded8);background:var(--ss-paper,#fbfcf9);color:var(--ss-ink,#171d19);font:650 12px/1.25 system-ui;white-space:nowrap;cursor:pointer}'+
    '.theme-trigger{width:38px;padding:0}.theme-trigger svg{width:16px;height:16px;display:block}.theme-trigger svg[hidden]{display:none}.theme-trigger:hover,.language-trigger:hover{border-color:var(--ss-accent);background:var(--ss-accent-soft)}'+
    '.language-trigger{max-width:180px}.language-trigger [data-label]{overflow:hidden;text-overflow:ellipsis}.chevron{color:var(--ss-muted);font-size:14px}'+
    '.panel{position:absolute;top:calc(100% + 8px);right:0;z-index:40;width:min(244px,calc(100vw - 24px));padding:9px;border:1px solid var(--ss-line);background:var(--ss-paper);color:var(--ss-ink);box-shadow:0 18px 50px rgba(20,30,23,.18)}'+
    '.panel[hidden]{display:none}.heading{padding:7px 9px 9px;color:var(--ss-muted);font-size:11px;letter-spacing:.07em;text-transform:uppercase}'+
    '.panel button{display:flex;width:100%;min-height:44px;align-items:center;justify-content:space-between;padding:8px 10px;border:0;background:transparent;color:var(--ss-ink);font:500 13px system-ui;text-align:left;cursor:pointer}'+
    '.panel button:hover,.panel button[aria-checked=true]{background:var(--ss-accent-soft)}.panel button[aria-checked=true]::after{content:"✓"}'+
    'button:focus-visible{outline:2px solid var(--ss-accent);outline-offset:3px}'+
    '@media(max-width:560px){.controls{gap:6px}.theme-trigger{width:40px;min-height:40px}.language-trigger{min-height:40px;padding-inline:9px;font-size:11px}.language-trigger [data-label]{max-width:110px}}'+
    '</style><div class="controls"><button class="theme-trigger" type="button" data-theme-toggle aria-label="Switch to dark theme">'+
    '<svg data-theme-icon="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z"/></svg>'+
    '<svg data-theme-icon="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" hidden><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg></button>'+
    '<div class="wrap"><button class="trigger language-trigger" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Change language"><span data-label>'+NAMES[locale]+'</span><span class="chevron" aria-hidden="true">⌄</span></button>'+
    '<div class="panel" role="menu" aria-label="'+choose+'" hidden><div class="heading">'+choose+'</div>'+options+'</div></div></div>';
}

function syncSwitcherRoute() {
  const allowed = product === "hub" && (
    isLanguageSwitcherRoute(window.location.pathname,window.location.search) ||
    isLegalLanguageRoute(window.location.pathname)
  );
  if (!allowed) {
    switcher?.remove();
    switcher = null;
    return;
  }
  if (switcher?.isConnected) return;
  switcher = null;
  mountSwitcher();
}

function mountSwitcher() {
  if (switcher || !document.body) return;
  const route = normalisePathname(window.location.pathname);
  const legalRoute = isLegalLanguageRoute(route);
  if (!legalRoute && !isLanguageSwitcherRoute(route,window.location.search)) return;
  const hostSelector = legalRoute ? ".legal-page .legal-header-actions" : ({
    "/":".site-header",
    "/dashboard":".dashboard-header .header-account",
    "/account":".access-header",
    "/register":".access-header"
  }[route]);
  const host = hostSelector ? document.querySelector(hostSelector) : null;
  if (!host) return;

  switcher = document.createElement("div");
  switcher.className = "language-switcher-host is-inline" + (legalRoute ? " is-legal" : "");
  switcher.setAttribute("data-no-translate","");
  const root = switcher.attachShadow ? switcher.attachShadow({mode:"open"}) : switcher;
  root.innerHTML = switcherMarkup();
  const trigger=root.querySelector(".language-trigger"),themeButton=root.querySelector("[data-theme-toggle]"),panel=root.querySelector(".panel");
  trigger.addEventListener("click",()=>{const opening=panel.hidden;panel.hidden=!opening;trigger.setAttribute("aria-expanded",String(opening));});
  themeButton.addEventListener("click",()=>void setTheme(theme==="dark"?"light":"dark"));
  root.querySelectorAll("[data-language]").forEach(button=>button.addEventListener("click",()=>{void setLanguage(button.getAttribute("data-language"));panel.hidden=true;trigger.setAttribute("aria-expanded","false");}));
  root.addEventListener("keydown",event => {
    if (event.key === "Escape") {
      panel.hidden = true;
      trigger.setAttribute("aria-expanded","false");
      trigger.focus();
    }
  });
  document.addEventListener("pointerdown",event => {
    if (!event.composedPath().includes(switcher)) {
      panel.hidden = true;
      trigger.setAttribute("aria-expanded","false");
    }
  });
  host.append(switcher);
  updateSwitcher();
}

function updateSwitcher() {
  if (!switcher) return;
  const root = switcher.shadowRoot || switcher;
  const trigger=root.querySelector(".language-trigger"),heading=root.querySelector(".heading"),visibleLabel=root.querySelector("[data-label]");
  const choose=locale==="en-CA"?"Choose language":locale==="es-AR"?"Elegí el idioma":"Escolha o idioma";
  if(trigger)trigger.setAttribute("aria-label",locale==="en-CA"?"Change language: "+NAMES[locale]:locale==="es-AR"?"Cambiar idioma: "+NAMES[locale]:"Alterar idioma: "+NAMES[locale]);
  if(heading)heading.textContent=choose;
  if(visibleLabel)visibleLabel.textContent=NAMES[locale];
  root.querySelectorAll("[data-language]").forEach(button=>button.setAttribute("aria-checked",String(button.getAttribute("data-language")===locale)));
  updateThemeToggle();
}
function updateThemeToggle(){
  if(!switcher)return;
  const root=switcher.shadowRoot||switcher,button=root.querySelector("[data-theme-toggle]");
  if(!button)return;
  const moon=root.querySelector('[data-theme-icon="moon"]'),sun=root.querySelector('[data-theme-icon="sun"]');
  if(moon)moon.hidden=theme!=="light";if(sun)sun.hidden=theme!=="dark";
  const labels={"pt-BR":{light:"Ativar tema escuro",dark:"Ativar tema claro"},"es-AR":{light:"Activar tema oscuro",dark:"Activar tema claro"},"en-CA":{light:"Switch to dark theme",dark:"Switch to light theme"}};
  button.setAttribute("aria-label",labels[locale][theme]);button.setAttribute("title",labels[locale][theme]);
}

function isDashboardPreferenceRoute(pathname = globalThis.location?.pathname || "/") {
  return normalisePathname(pathname) === "/dashboard";
}
async function saveRemote() {
  // Only the dashboard owns account-level preference writes.
  if (!isDashboardPreferenceRoute()) {
    persistLocal(locale,"manual");
    return true;
  }
  persistLocal(locale,"account-mirror");
  try {
    const result = await preference("PUT",locale);
    signedIn = result.authenticated === true;
    if (signedIn && (!result.userId || (signedInUserId && result.userId!==signedInUserId))) throw new Error("The authenticated account changed during preference synchronisation.");
    if (signedIn) { signedInUserId=result.userId; persistAccountOwner(result.userId); }
    else {
      signedInUserId=null;
      clearAccountMirrors();
      persistLocal(locale,"manual");
    }
    syncPending = false;
    if(signedIn)persistLocal(locale,"account-mirror");
    return true;
  } catch {
    syncPending = true;
    persistLocal(locale,"account-mirror");
    return false;
  }
}
function publishLanguageChange() {
  if (globalThis.window && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent("southstar:languagechange", { detail: { language: locale } }));
  }
}
let themeTransitionToken = 0;
let themeTransitionLocked = false;
function blockThemeTransitionInput(event) {
  if (!themeTransitionLocked) return;
  if (event.type === "keydown" && event.key === "Tab") return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
async function animateThemeChange(next) {
  if(next===theme)return true;
  if(themeTransitionLocked)return false;
  const token=++themeTransitionToken;
  themeTransitionLocked=true;
  const root=document.documentElement;
  const reducedMotion=Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const fadeOutDuration=reducedMotion?12:800;
  const backgroundDuration=reducedMotion?12:500;
  const fadeInDuration=reducedMotion?12:900;
  const contentLayers=Array.from(document.body.children).filter(element=>element.id!=="language-transition-layer");
  // Preserve intentional translucency in page-level surfaces while using
  // their opacity as a single composited fade for all text and controls.
  for(const layer of contentLayers){
    layer.style.setProperty("--theme-transition-rest-opacity",getComputedStyle(layer).opacity);
  }
  root.dataset.themeTransition="fade-out";
  document.body.setAttribute("aria-busy","true");
  document.addEventListener("click",blockThemeTransitionInput,true);
  document.addEventListener("keydown",blockThemeTransitionInput,true);
  try{
    if(contentLayers[0])void getComputedStyle(contentLayers[0]).opacity;
    await waitForTransition(fadeOutDuration);
    if(token!==themeTransitionToken)return false;

    // Switch the palette while the page canvas and content begin moving
    // together: the background settles in 500 ms as the content returns.
    theme=next;
    applyTheme();
    if(globalThis.window&&typeof CustomEvent==="function")window.dispatchEvent(new CustomEvent("southstar:themechange",{detail:{theme}}));
    root.dataset.themeTransition="background-and-fade-in";
    await waitForTransition(Math.max(backgroundDuration,fadeInDuration));
    return token===themeTransitionToken;
  }finally{
    if(token===themeTransitionToken){
      delete root.dataset.themeTransition;
      for(const layer of contentLayers)layer.style.removeProperty("--theme-transition-rest-opacity");
      document.body.removeAttribute("aria-busy");
      themeTransitionLocked=false;
      document.removeEventListener("click",blockThemeTransitionInput,true);
      document.removeEventListener("keydown",blockThemeTransitionInput,true);
    }
  }
}
export async function setTheme(value){
  const next=normaliseTheme(value);
  if(!next)throw new TypeError("Unsupported SOUTHSTAR theme.");
  if(next===theme)return true;
  // A user action made before the initial account GET completes must win over
  // that older response when the reconciliation phase resumes.
  themeVersion++;
  if(!await animateThemeChange(next))return false;
  persistLocalTheme(next,"manual");
  if(isDashboardPreferenceRoute()&&signedIn===true)return saveRemoteTheme();
  return true;
}
export async function setLanguage(value) {
  const next = normaliseLanguage(value);
  if (!next) throw new TypeError("Unsupported SOUTHSTAR language.");
  if (next === locale) return true;
  const revision = ++manualVersion;
  const applied = await applyLanguageWithTransition(next);
  if (!applied || revision !== manualVersion) return true;
  persistLocal(next,isDashboardPreferenceRoute()&&signedIn===true?"account-mirror":"manual");
  if(isDashboardPreferenceRoute()&&signedIn===true)return saveRemote();
  return true;
}
async function reconcile(revision) {
  if (!isDashboardPreferenceRoute()) return;
  const result=await preference("GET");
  signedIn=result.authenticated===true;
  if(!signedIn||!result.userId)return;
  const themeState=await themePreference("GET");
  if(!themeState.authenticated||themeState.userId!==result.userId)return;
  const local=readLocal();
  if(!mayReusePreferenceMirrors(result.userId,readAccountOwner(),local?.source||null,readLocalThemeSource()||(readLocalTheme()?"unknown":null))){
    clearAccountMirrors();
    locale=normaliseLanguage(result.language)||resolveInitialLanguage(null);
    theme=normaliseTheme(themeState.theme)||"light";
    applyTheme();
    apply();
  }
  signedInUserId=result.userId;
  persistAccountOwner(result.userId);
  if(revision!==manualVersion){await saveRemote();return;}
  const fromAccount=normaliseLanguage(result.language);
  if(fromAccount){locale=fromAccount;persistLocal(locale,"account-mirror");apply();}
  else await saveRemote();
}
async function retrySync() {
  if (!isDashboardPreferenceRoute() || (!syncPending&&!themeSyncPending) || !navigator.onLine) return;
  try {
    const state=await preference("GET");
    signedIn=state.authenticated===true;
    if(signedIn){
      if(!state.userId)return;
      const themeState=await themePreference("GET");
      if(!themeState.authenticated||themeState.userId!==state.userId)return;
      const local=readLocal();
      if(!mayReusePreferenceMirrors(state.userId,readAccountOwner(),local?.source||null,readLocalThemeSource()||(readLocalTheme()?"unknown":null))){
        clearAccountMirrors();
        signedInUserId=state.userId;
        persistAccountOwner(state.userId);
        locale=normaliseLanguage(state.language)||resolveInitialLanguage(null);
        theme=normaliseTheme(themeState.theme)||"light";
        persistLocal(locale,"account-mirror");
        persistLocalTheme(theme,"account");
        applyTheme();
        apply();
        syncPending=false;
        themeSyncPending=false;
        return;
      }
      signedInUserId=state.userId;
      persistAccountOwner(state.userId);
      if(syncPending)await saveRemote();
      if(themeSyncPending)await saveRemoteTheme();
    }else{
      const hadAccountOwner=Boolean(readAccountOwner());
      if(hadAccountOwner){
        clearAccountMirrors();
        applyTheme();
        apply();
      }
      signedInUserId=null;
      syncPending=false;
      themeSyncPending=false;
      persistLocal(locale,"manual");
      persistLocalTheme(theme,"manual");
    }
  }catch{}
}

function releaseThemeBootstrap() {
  const root=document.documentElement;
  if(root.hasAttribute("data-theme-pending")){
    root.removeAttribute("data-theme-pending");
    if(window.__southstarThemeBootstrapTimer){
      clearTimeout(window.__southstarThemeBootstrapTimer);
      delete window.__southstarThemeBootstrapTimer;
    }
  }
}
function recordThemeReconciliation(cachedTheme,confirmedTheme) {
  try{
    localStorageRef()?.setItem("southstar.theme.preference.reconciliation.v1",JSON.stringify({
      cachedTheme,confirmedTheme,source:"dashboard-account",updatedAt:new Date().toISOString()
    }));
  }catch{}
}

export function initialiseLanguage(initialCatalogs = {}, initialProduct = "hub") {
  if (ready) return ready;
  const sharedRuntime = globalThis.window?.SouthstarLanguage;
  if (sharedRuntime?.__languageRuntimeInstance === true && sharedRuntime.ready) {
    locale = normaliseLanguage(sharedRuntime.getLanguage?.()) || locale;
    product = ["hub","moneta","dictionary"].includes(sharedRuntime.getProduct?.())
      ? sharedRuntime.getProduct()
      : product;
    theme = normaliseTheme(sharedRuntime.getTheme?.()) || theme;
    ready = sharedRuntime.ready;
    return ready;
  }
  Object.assign(catalogs,initialCatalogs);
  product = ["hub","moneta","dictionary"].includes(initialProduct) ? initialProduct : "hub";
  const stored = readLocal();
  locale = resolveInitialLanguage(stored?.locale);
  const cachedTheme=readLocalTheme();
  theme=cachedTheme||"light";
  applyTheme();
  
  const runtime = {
    __languageRuntimeInstance: true,
    ready: Promise.resolve(),
    getLanguage: () => locale,
    getProduct: () => product,
    getTheme: () => theme,
    setTheme,
    setLanguage,
    setProduct(name) { product=["hub","moneta","dictionary"].includes(name)?name:"hub"; translateTree(document); },
    registerCatalog(name,catalog) { catalogs[name]=catalog || {}; translateTree(document); },
    supportedLanguages: LOCALES,
    languageNames: NAMES,
    translate
  };
  if (globalThis.window) globalThis.window.SouthstarLanguage = runtime;
  ready = (async () => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", syncSwitcherRoute, { once: true });
    } else {
      syncSwitcherRoute();
    }
    window.addEventListener("popstate", syncSwitcherRoute);
    window.addEventListener("hashchange", syncSwitcherRoute);
    window.addEventListener("pageshow", syncSwitcherRoute);
    window.addEventListener("southstar:navigation", syncSwitcherRoute);
    observe();
    apply();

    const dashboardPreferences=isDashboardPreferenceRoute();
    const revisionAtStart=manualVersion;
    const themeRevisionAtStart=themeVersion;
    let accountChecked=false,accountLocale=null,accountTheme=null;
    let accountLanguageError=false,accountThemeError=false;

    if(dashboardPreferences){
      const results=await Promise.allSettled([preference("GET"),themePreference("GET")]);
      const languageResult=results[0];
      const themeResult=results[1];
      let accountLocale=null,accountTheme=null,languageUserId=null,themeUserId=null;
      let accountLanguageError=false,accountThemeError=false,accountIdentityError=false;

      if(languageResult.status==="fulfilled"){
        signedIn=languageResult.value.authenticated===true;
        accountChecked=true;
        accountLocale=normaliseLanguage(languageResult.value.language);
        languageUserId=languageResult.value.userId||null;
      }else{
        accountLanguageError=true;
      }
      if(themeResult.status==="fulfilled"){
        if(themeResult.value.authenticated===true){
          signedIn=true;
          accountTheme=normaliseTheme(themeResult.value.theme);
          themeUserId=themeResult.value.userId||null;
        }else if(signedIn===null){
          signedIn=false;
        }
      }else{
        accountThemeError=true;
      }

      if(languageUserId&&themeUserId&&languageUserId!==themeUserId)accountIdentityError=true;
      const accountUserId=languageUserId||themeUserId;
      if(signedIn===true&&(!accountUserId||accountIdentityError)){
        accountIdentityError=true;
        accountLanguageError=true;
        accountThemeError=true;
      }

      if(signedIn===false){
        signedInUserId=null;
        if(readAccountOwner()){
          clearAccountMirrors();
          persistLocal(locale,"manual");
          persistLocalTheme(theme,"manual");
          applyTheme();
          apply();
        }else{
          persistLocal(locale,stored?.source||"detected");
          persistLocalTheme(theme,cachedTheme?(readLocalThemeSource()||"manual"):"default");
        }
        syncPending=false;
        themeSyncPending=false;
      }else if(signedIn===true&&accountIdentityError){
        // A response without one stable authenticated user ID cannot safely own
        // any local preference mirror or authorize a fallback write.
        signedInUserId=null;
        accountLanguageError=true;
        accountThemeError=true;
      }else if(signedIn===true){
        const previousOwner=readAccountOwner();
        const accountChanged=!mayReusePreferenceMirrors(
          accountUserId,
          previousOwner,
          stored?.source||null,
          readLocalThemeSource()||(cachedTheme?"unknown":null)
        );
        if(accountChanged){
          clearAccountMirrors();
          // Never carry a previous account's in-memory preference into the
          // next account. Start from the new account's saved values; if none
          // exist, fall back to the browser's initial language and light theme.
          locale=accountLocale||resolveInitialLanguage(null);
          theme=accountTheme||"light";
          applyTheme();
          apply();
        }
        signedInUserId=accountUserId;
        persistAccountOwner(accountUserId);

        if(themeVersion!==themeRevisionAtStart){
          persistLocalTheme(theme,"manual");
          await saveRemoteTheme();
        }else if(accountTheme){
          if(document.documentElement.hasAttribute("data-theme-pending")){
            if(cachedTheme&&cachedTheme!==accountTheme)recordThemeReconciliation(cachedTheme,accountTheme);
            theme=accountTheme;
            applyTheme();
            const reducedMotion=Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
            await waitForTransition(reducedMotion?20:360);
          }else if(theme!==accountTheme){
            recordThemeReconciliation(cachedTheme,accountTheme);
            await animateThemeChange(accountTheme);
          }
          persistLocalTheme(accountTheme,"account");
        }else if(!accountThemeError){
          await saveRemoteTheme();
        }else{
          persistLocalTheme(theme,readLocalThemeSource()||(cachedTheme?"manual":"default"));
        }

        if(manualVersion!==revisionAtStart){
          persistLocal(locale,"account-mirror");
          await saveRemote();
        }else if(accountLocale){
          if(locale!==accountLocale)await applyLanguageWithTransition(accountLocale);
          persistLocal(accountLocale,"account-mirror");
        }else if(!accountLanguageError){
          await saveRemote();
        }else{
          persistLocal(locale,"account-mirror");
        }
      }else{
        // Offline or unavailable session check: preserve local values but do not
        // assign them to an account whose identity could not be verified.
        signedInUserId=null;
        persistLocal(locale,stored?.source||"detected");
        persistLocalTheme(theme,readLocalThemeSource()||(cachedTheme?"manual":"default"));
      }
      releaseThemeBootstrap();
    }else{
      signedIn=null;
      signedInUserId=null;
      persistLocal(locale,stored?.source||"detected");
      persistLocalTheme(theme,readLocalThemeSource()||(cachedTheme?"manual":"default"));
      releaseThemeBootstrap();
    }

    apply();
    if (dashboardPreferences && accountChecked && signedIn===false) {
      syncPending=false;
      themeSyncPending=false;
    }
    window.addEventListener("online",()=>{void retrySync();});
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void retrySync();
    });
    window.addEventListener("storage",event=>{
      if(event.key===SHARED_PREFERENCE_PULSE_KEY){
        const shared=readSharedPreferences();
        const nextLanguage=normaliseLanguage(shared?.language);
        const nextTheme=normaliseTheme(shared?.theme);
        if(nextLanguage&&nextLanguage!==locale)void applyLanguageWithTransition(nextLanguage);
        if(nextTheme&&nextTheme!==theme){theme=nextTheme;applyTheme();}
      }
      if(event.key===KEY&&event.newValue){
        try{
          const next=normaliseLanguage(JSON.parse(event.newValue).locale);
          if(next&&next!==locale)void applyLanguageWithTransition(next);
        }catch{}
      }
      if(event.key===THEME_KEY&&event.newValue){
        const next=normaliseTheme(event.newValue);
        if(next&&next!==theme){
          theme=next;
          applyTheme();
        }
      }
    });
    return locale;
  })();
  runtime.ready = ready;
  return ready;
}
