import { initialiseLanguage } from "./shared/language-runtime.js?v=southstar-theme-v18";
import { hubRequest } from "./shared/hub-api.js";
import { guardPublicRoute, isGuardedPublicRoute } from "./shared/auth-routing.js";
import { SOUTHSTAR_LANGUAGE_CATALOGS } from "./shared/language-catalogues.js?v=southstar-catalogues-v15";

const pathname = window.location.pathname;
const product = pathname.startsWith("/dictionary/") ? "dictionary" :
  pathname.startsWith("/moneta/") ? "moneta" : "hub";
const languageReady = initialiseLanguage(SOUTHSTAR_LANGUAGE_CATALOGS, product);
let authRouteCheck = null;
function verifyPublicRoute() {
  if (!isGuardedPublicRoute(window.location.pathname, window.location.search) || authRouteCheck) return;
  document.documentElement.dataset.authRoutePending = "true";
  authRouteCheck = guardPublicRoute({
    pathname: window.location.pathname,
    search: window.location.search,
    request: hubRequest,
    replace: (destination) => window.location.replace(destination),
    documentElement: document.documentElement
  }).finally(() => { authRouteCheck = null; });
}
verifyPublicRoute();
window.addEventListener("popstate", verifyPublicRoute);
window.addEventListener("hashchange", verifyPublicRoute);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) verifyPublicRoute();
});

// Classify the usable viewport without blocking small screens or browser zoom.
const coarsePointerQuery = window.matchMedia?.("(pointer: coarse)") || null;
let previousViewportProfile = "";

function updateAdaptiveProfile() {
  const root = document.documentElement;
  const layoutWidth = Math.max(1, Math.round(root.clientWidth || window.innerWidth || 1));
  const layoutHeight = Math.max(1, Math.round(window.visualViewport?.height || window.innerHeight || root.clientHeight || 1));
  const screenWidth = Math.max(1, Math.round(window.screen?.width || layoutWidth));
  const screenHeight = Math.max(1, Math.round(window.screen?.height || layoutHeight));
  const shortEdge = Math.min(screenWidth, screenHeight);
  const visualWidth = Math.max(1, Math.round(window.visualViewport?.width || layoutWidth));
  const effectiveWidth = Math.min(layoutWidth, visualWidth, screenWidth);
  const viewportScale = Number(window.visualViewport?.scale || 1);
  const touchPoints = Number(navigator.maxTouchPoints || 0);
  const touch = Boolean(coarsePointerQuery?.matches || touchPoints > 0);
  const userAgent = String(navigator.userAgent || "");
  const phoneUserAgent = /iPhone|iPod|Android.*Mobile|Mobile/i.test(userAgent) && !/iPad/i.test(userAgent);
  const handheld = phoneUserAgent || (touch && shortEdge < 600);
  const tabletPlatform = /iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent) ||
    (navigator.platform === "MacIntel" && touchPoints > 1) ||
    (touch && shortEdge <= 780);
  const landscape = layoutWidth > layoutHeight;
  const profileWidth = handheld && landscape ? Math.min(effectiveWidth, shortEdge) : effectiveWidth;
  const deviceClass = handheld ? "handheld" : (tabletPlatform ? "tablet" : "computer");
  const profile = handheld || profileWidth < 700
    ? "compact"
    : (deviceClass === "tablet" || profileWidth < 1080 ? "tablet" : "wide");
  const mobileBrowserMode = handheld && layoutWidth > screenWidth * 1.25 ? "desktop-requested" : "standard";
  const inputMode = touch ? "touch" : "pointer";
  const orientation = landscape ? "landscape" : "portrait";
  const state = {profile,deviceClass,mobileBrowserMode,inputMode,orientation,effectiveWidth,layoutWidth,screenWidth,visualWidth,viewportScale};
  const serialised = JSON.stringify(state);

  root.dataset.viewportProfile = profile;
  root.dataset.deviceClass = deviceClass;
  root.dataset.mobileBrowserMode = mobileBrowserMode;
  root.dataset.inputMode = inputMode;
  root.dataset.viewportOrientation = orientation;
  root.dataset.viewportScale = String(viewportScale);
  root.style.setProperty("--adaptive-effective-width", effectiveWidth + "px");

  if (serialised !== previousViewportProfile) {
    previousViewportProfile = serialised;
    window.dispatchEvent(new CustomEvent("southstar:viewportcompatibilitychange", {detail:state}));
  }
}

function scheduleAdaptiveProfile() {
  updateAdaptiveProfile();
}

updateAdaptiveProfile();
void languageReady.then(scheduleAdaptiveProfile);
window.addEventListener("resize",scheduleAdaptiveProfile,{passive:true});
window.addEventListener("orientationchange",scheduleAdaptiveProfile,{passive:true});
window.addEventListener("southstar:languagechange",scheduleAdaptiveProfile);
window.visualViewport?.addEventListener("resize",scheduleAdaptiveProfile,{passive:true});
window.screen?.orientation?.addEventListener?.("change",scheduleAdaptiveProfile);
coarsePointerQuery?.addEventListener?.("change",scheduleAdaptiveProfile);
