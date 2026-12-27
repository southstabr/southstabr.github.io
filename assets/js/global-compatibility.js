import { initialiseLanguage } from "./shared/language-runtime.js?v=southstar-theme-v18";
import { hubRequest } from "./shared/hub-api.js";
import { guardPublicRoute, isGuardedPublicRoute } from "./shared/auth-routing.js";
import { SOUTHSTAR_LANGUAGE_CATALOGS } from "./shared/language-catalogs.js?v=southstar-catalogues-v15";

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

// Keep the adaptive profile tied to the layout viewport.
// Pinch zoom changes only the visual viewport: while that gesture is active,
// do not recalculate responsive classes or any width values derived from them.
const coarsePointerQuery = window.matchMedia?.("(pointer: coarse)") || null;
const visualViewport = window.visualViewport || null;
let baselineVisualScale = Math.max(0.01, Number(visualViewport?.scale) || 1);
let previousViewportProfile = "";

function pinchZoomIsActive() {
  if (!visualViewport) return false;
  const currentScale = Math.max(0.01, Number(visualViewport.scale) || baselineVisualScale);
  const tolerance = Math.max(0.025, baselineVisualScale * 0.025);
  return Math.abs(currentScale - baselineVisualScale) > tolerance;
}

function updateAdaptiveProfile() {
  if (pinchZoomIsActive()) return;

  const root = document.documentElement;
  const layoutWidth = Math.max(1, Math.round(root.clientWidth || window.innerWidth || 1));
  const layoutHeight = Math.max(1, Math.round(window.innerHeight || root.clientHeight || 1));
  const screenWidth = Math.max(1, Math.round(window.screen?.width || layoutWidth));
  const screenHeight = Math.max(1, Math.round(window.screen?.height || layoutHeight));
  const shortEdge = Math.min(screenWidth, screenHeight);
  const touchPoints = Number(navigator.maxTouchPoints || 0);
  const touch = Boolean(coarsePointerQuery?.matches || touchPoints > 0);
  const userAgent = String(navigator.userAgent || "");
  const phoneUserAgent = /iPhone|iPod|Android.*Mobile|Mobile/i.test(userAgent) && !/iPad/i.test(userAgent);
  const handheld = phoneUserAgent || (touch && shortEdge < 600);
  const tabletPlatform = /iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent) ||
    (navigator.platform === "MacIntel" && touchPoints > 1) ||
    (touch && shortEdge <= 780);
  const landscape = layoutWidth > layoutHeight;
  const mobileBrowserMode = handheld && layoutWidth > screenWidth * 1.25 ? "desktop-requested" : "standard";
  // Desktop-requested phones use the browser's full layout viewport. Using the
  // device's physical screen width here would shrink shared width calculations
  // to a narrow mobile column inside a desktop-sized layout viewport.
  const effectiveWidth = mobileBrowserMode === "desktop-requested"
    ? layoutWidth
    : Math.min(layoutWidth, screenWidth);
  const profileWidth = handheld && landscape ? Math.min(effectiveWidth, shortEdge) : effectiveWidth;
  const deviceClass = handheld ? "handheld" : (tabletPlatform ? "tablet" : "computer");
  const profile = handheld || profileWidth < 700
    ? "compact"
    : (deviceClass === "tablet" || profileWidth < 1080 ? "tablet" : "wide");
  const inputMode = touch ? "touch" : "pointer";
  const orientation = landscape ? "landscape" : "portrait";
  // Prefer a vertical reading flow on phones and portrait tablets, even when
  // the browser requests a desktop-sized layout viewport.
  const layoutFlow = handheld || (tabletPlatform && !landscape) || layoutWidth <= 760
    ? "vertical"
    : "balanced";
  const state = {profile,deviceClass,mobileBrowserMode,inputMode,orientation,layoutFlow,effectiveWidth,layoutWidth,screenWidth};
  const serialised = JSON.stringify(state);

  root.dataset.viewportProfile = profile;
  root.dataset.deviceClass = deviceClass;
  root.dataset.mobileBrowserMode = mobileBrowserMode;
  root.dataset.inputMode = inputMode;
  root.dataset.viewportOrientation = orientation;
  root.dataset.layoutFlow = layoutFlow;
  root.style.setProperty("--adaptive-layout-flow", layoutFlow === "vertical" ? "column" : "balanced");
  root.style.setProperty("--adaptive-effective-width", effectiveWidth + "px");

  if (serialised !== previousViewportProfile) {
    previousViewportProfile = serialised;
    window.dispatchEvent(new CustomEvent("southstar:viewportcompatibilitychange", {detail:state}));
  }
}

function scheduleAdaptiveProfile() {
  updateAdaptiveProfile();
}

function resetVisualScaleBaseline() {
  if (visualViewport) baselineVisualScale = Math.max(0.01, Number(visualViewport.scale) || baselineVisualScale);
  updateAdaptiveProfile();
}

updateAdaptiveProfile();
void languageReady.then(scheduleAdaptiveProfile);
window.addEventListener("resize",scheduleAdaptiveProfile,{passive:true});
window.addEventListener("orientationchange",resetVisualScaleBaseline,{passive:true});
window.addEventListener("southstar:languagechange",scheduleAdaptiveProfile);
window.screen?.orientation?.addEventListener?.("change",resetVisualScaleBaseline);
coarsePointerQuery?.addEventListener?.("change",scheduleAdaptiveProfile);
visualViewport?.addEventListener?.("resize",scheduleAdaptiveProfile,{passive:true});
