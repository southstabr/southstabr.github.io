import { initialiseLanguage, resolveInitialLanguage } from "./shared/language-runtime.js?v=southstabr-first-paint-r4";
import { getEstrela } from "./estrela/interface-100.mjs?v=20270102-interface100-r3";
import { readSharedPreferences } from "./shared/preferences-cookie.js?v=southstabr-first-paint-r1";
import { coreRequest } from "./shared/core-api.js?v=southstabr-core-api-v19";
import "./shared/studio-api.js?v=southstabr-studio-ingress-v9";
import { guardPublicRoute, guardOwnerRoute, isGuardedPublicRoute, isOwnerRedirectRoute } from "./shared/auth-routing.js?v=southstabr-owner-route-guard-v9";

const estrela = getEstrela();
const estrelaStyle = document.createElement("link");
estrelaStyle.rel = "stylesheet";
estrelaStyle.href = new URL("./css/system/estrela-interface-100.css?v=20270102-interface100-r3",import.meta.url).href;
if (!document.querySelector('link[href*="estrela-interface-100.css"]')) document.head.append(estrelaStyle);
window.addEventListener("southstabr:notice",event=>{
  const detail = event.detail;
  if (detail && typeof detail.message === "string") estrela.notifyMessage(detail.message,detail.kind || "information",detail.options || {});
});

const LANGUAGE_CATALOG_MODULES = Object.freeze({
  "pt-BR": "./shared/language-catalog.pt-BR.js?v=southstabr-home-copy-r4",
  "es-AR": "./shared/language-catalog.es-AR.js?v=southstabr-home-copy-r4",
  "en-CA": "./shared/language-catalog.en-CA.js?v=southstabr-home-copy-r4"
});
const storedPreferences = readSharedPreferences();
const initialLocale = resolveInitialLanguage(storedPreferences?.language || (document.documentElement.dataset.tvMode === "true" ? document.documentElement.lang : null));
const initialCatalogModule = await import(LANGUAGE_CATALOG_MODULES[initialLocale]);
const initialCatalog = initialCatalogModule.LANGUAGE_CATALOG[initialLocale];
const SOUTHSTAR_LANGUAGE_CATALOGS = Object.freeze({
  hub: Object.freeze({ [initialLocale]: initialCatalog.hub }),
  dictionary: Object.freeze({ [initialLocale]: initialCatalog.dictionary }),
  moneta: Object.freeze({ [initialLocale]: initialCatalog.moneta })
});

const pathname = window.location.pathname;
const declaredProduct = String(document.querySelector('meta[name="application-name"]')?.content || "").trim().toLowerCase();
const product = pathname.startsWith("/dictionary/") || declaredProduct === "personal dictionary" ? "dictionary" :
  pathname.startsWith("/moneta/") || declaredProduct === "moneta" ? "moneta" : "hub";
const languageReady = initialiseLanguage(SOUTHSTAR_LANGUAGE_CATALOGS, product);
const loadedLanguageCatalogs = new Map([[initialLocale, initialCatalog]]);
async function loadLanguageCatalog(nextLocale) {
  if (!LANGUAGE_CATALOG_MODULES[nextLocale]) throw new TypeError("Unsupported SOUTHSTABR language.");
  if (!loadedLanguageCatalogs.has(nextLocale)) {
    const module = await import(LANGUAGE_CATALOG_MODULES[nextLocale]);
    const catalog = module.LANGUAGE_CATALOG[nextLocale];
    if (!catalog) throw new Error("The requested language catalogue is unavailable.");
    loadedLanguageCatalogs.set(nextLocale, catalog);
    for (const productName of ["hub", "dictionary", "moneta"]) {
      const merged = Object.create(null);
      for (const [localeKey, loaded] of loadedLanguageCatalogs) {
        merged[localeKey] = loaded[productName] || {};
      }
      window.SouthstarLanguage.registerCatalog(productName, merged);
    }
  }
}
window.SouthstarLanguage?.setCatalogLoader?.(loadLanguageCatalog);
let authRouteCheck = null;
let ownerRouteCheck = null;
function verifyOwnerRoute() {
  const pathname = window.location.pathname;
  if (!isOwnerRedirectRoute(pathname) || ownerRouteCheck) return;
  const checkedPath = pathname;
  document.documentElement.dataset.ownerRoutePending = "true";
  ownerRouteCheck = guardOwnerRoute({
    pathname,
    request: coreRequest,
    replace: destination => {
      if (window.location.pathname === checkedPath) window.location.replace(destination);
    },
    documentElement: document.documentElement
  }).finally(() => { ownerRouteCheck = null; });
}
function verifyPublicRoute() {
  verifyOwnerRoute();
  const authPath=window.location.pathname.replace(/\/+$/,"")||"/";
  // The route-specific auth app owns customer sign-in and registration.
  if(authPath==="/account"||authPath==="/register"){
    delete document.documentElement.dataset.authRoutePending;
    return;
  }
  if (!isGuardedPublicRoute(window.location.pathname, window.location.search) || authRouteCheck) return;
  document.documentElement.dataset.authRoutePending = "true";
  authRouteCheck = guardPublicRoute({
    pathname: window.location.pathname,
    search: window.location.search,
    request: coreRequest,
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
window.addEventListener("southstabr:availability-restored", () => {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/" || path === "/renewal") verifyPublicRoute();
});

// One orientation gate is shared by every Southstabr first-party product.
// It blocks only physical phones in landscape; tablets and computers remain free.
const orientationGate = (() => {
  if (!document.body) return null;
  const gate = document.createElement("section");
  gate.id = "southstar-orientation-gate";
  gate.className = "southstar-orientation-gate";
  gate.hidden = true;
  gate.tabIndex = -1;
  gate.setAttribute("role", "alertdialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-live", "assertive");
  gate.setAttribute("aria-labelledby", "southstar-orientation-title");
  gate.setAttribute("aria-describedby", "southstar-orientation-description");
  gate.innerHTML = `
    <div class="orientation-gate__content">
      <div class="orientation-gate__brand"><span aria-hidden="true">✳</span><span>Southstabr</span></div>
      <div class="orientation-gate__panel">
        <div class="orientation-gate__illustration" aria-hidden="true">
          <svg viewBox="0 0 220 176" role="presentation">
            <path class="orientation-gate__orbit" d="M53 57C36 73 36 103 54 119"/>
            <path class="orientation-gate__orbit" d="m43 113 11 7 7-11"/>
            <path class="orientation-gate__orbit" d="M167 119c18-16 18-46 0-62"/>
            <path class="orientation-gate__orbit" d="m178 63-11-7-7 11"/>
            <rect class="orientation-gate__phone" x="82" y="20" width="56" height="116" rx="12"/>
            <rect class="orientation-gate__screen" x="88" y="30" width="44" height="92" rx="5"/>
            <path class="orientation-gate__speaker" d="M103 25h14"/>
            <circle class="orientation-gate__home" cx="110" cy="129" r="2"/>
            <path class="orientation-gate__spark" d="M110 148v10m-5-5h10"/>
          </svg>
        </div>
        <span class="orientation-gate__eyebrow" data-orientation-eyebrow>PORTRAIT ORIENTATION REQUIRED</span>
        <h1 id="southstar-orientation-title" data-orientation-title>Keep your screen upright</h1>
        <p id="southstar-orientation-description" data-orientation-description>This experience is designed for portrait mode. Rotate your phone back to continue.</p>
        <div class="orientation-gate__hint"><span aria-hidden="true">↻</span><span data-orientation-hint>The page will resume automatically when your screen is upright.</span></div>
      </div>
      <div class="orientation-gate__foot">A CONSISTENT EXPERIENCE ACROSS Southstabr</div>
    </div>`;
  document.body.append(gate);
  return gate;
})();
const orientationGateInertState = new Map();
let orientationGateFocusReturn = null;

function updateOrientationGateCopy() {
  if (!orientationGate) return;
  const language = String(document.documentElement.lang || "en-CA").toLowerCase();
  const copy = language.startsWith("pt")
    ? {
        eyebrow:"ORIENTAÇÃO VERTICAL OBRIGATÓRIA",
        title:"Mantenha a tela na vertical",
        description:"Esta experiência foi projetada para o modo vertical. Gire o celular de volta para continuar.",
        hint:"A página será retomada automaticamente quando a tela estiver na vertical."
      }
    : language.startsWith("es")
      ? {
          eyebrow:"ORIENTACIÓN VERTICAL OBLIGATORIA",
          title:"Mantén la pantalla en vertical",
          description:"Esta experiencia está diseñada para el modo vertical. Gira el teléfono para continuar.",
          hint:"La página se reanudará automáticamente cuando la pantalla esté en vertical."
        }
      : {
          eyebrow:"PORTRAIT ORIENTATION REQUIRED",
          title:"Keep your screen upright",
          description:"This experience is designed for portrait mode. Rotate your phone back to continue.",
          hint:"The page will resume automatically when your screen is upright."
        };
  orientationGate.querySelector("[data-orientation-eyebrow]").textContent = copy.eyebrow;
  orientationGate.querySelector("[data-orientation-title]").textContent = copy.title;
  orientationGate.querySelector("[data-orientation-description]").textContent = copy.description;
  orientationGate.querySelector("[data-orientation-hint]").textContent = copy.hint;
}

function setOrientationGate(active) {
  if (!orientationGate) return;
  const shouldShow = Boolean(active);
  const isVisible = !orientationGate.hidden;
  if (shouldShow === isVisible) return;

  if (shouldShow) {
    orientationGateFocusReturn = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    document.body.querySelectorAll(":scope > *").forEach(element => {
      if (element === orientationGate) return;
      orientationGateInertState.set(element, Boolean(element.inert));
      element.inert = true;
    });
    updateOrientationGateCopy();
    orientationGate.hidden = false;
    document.documentElement.dataset.handheldLandscape = "true";
    window.requestAnimationFrame(() => {
      if (!orientationGate.hidden) orientationGate.focus({ preventScroll: true });
    });
    return;
  }

  orientationGate.hidden = true;
  document.documentElement.removeAttribute("data-handheld-landscape");
  orientationGateInertState.forEach((wasInert, element) => {
    if (element.isConnected) element.inert = wasInert;
  });
  orientationGateInertState.clear();
  if (orientationGateFocusReturn?.isConnected && !orientationGateFocusReturn.inert) {
    orientationGateFocusReturn.focus?.({ preventScroll: true });
  }
  orientationGateFocusReturn = null;
}

updateOrientationGateCopy();
window.addEventListener("southstar:languagechange", updateOrientationGateCopy);

// Separate physical device geometry from the browser's layout viewport.
// A phone remains a phone even when its browser requests the desktop site.
// Compensate only for the browser's desktop-fit reduction, while keeping the
// phone's vertical layout and touch controls. Pinch zoom remains independent.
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
  const screen = window.screen;
  const layoutWidth = Math.max(1, Math.round(root.clientWidth || window.innerWidth || 1));
  const layoutHeight = Math.max(1, Math.round(window.innerHeight || root.clientHeight || 1));
  const screenWidth = Math.max(1, Math.round(screen?.width || layoutWidth));
  const screenHeight = Math.max(1, Math.round(screen?.height || layoutHeight));
  const availableWidth = Math.max(1, Math.min(screenWidth, Math.round(screen?.availWidth || screenWidth)));
  const availableHeight = Math.max(1, Math.min(screenHeight, Math.round(screen?.availHeight || screenHeight)));
  const shortEdge = Math.min(screenWidth, screenHeight);
  const longEdge = Math.max(screenWidth, screenHeight);
  const screenAspectRatio = longEdge / Math.max(1, shortEdge);
  const touchPoints = Number(navigator.maxTouchPoints || 0);
  const touch = Boolean(coarsePointerQuery?.matches || touchPoints > 0);
  const userAgent = String(navigator.userAgent || "");
  const phoneUserAgent = /iPhone|iPod|Android.*Mobile|Mobile/i.test(userAgent) && !/iPad/i.test(userAgent);
  const pixelRatio = Math.max(1, Number(window.devicePixelRatio) || 1);
  // Android desktop-site mode replaces the mobile User-Agent and commonly
  // expands the layout viewport to 980 CSS pixels. Use touch capability and
  // the physical screen's tall aspect ratio as independent phone evidence.
  // The density-adjusted check also covers browsers exposing screen dimensions
  // in device pixels instead of CSS pixels.
  const phoneGeometry = touch && screenAspectRatio >= 1.75 &&
    (shortEdge <= 900 || shortEdge / pixelRatio <= 600);
  const handheld = phoneUserAgent || (touch && shortEdge < 600) || phoneGeometry;
  const tabletPlatform = !handheld && (
    /iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent) ||
    (navigator.platform === "MacIntel" && touchPoints > 1) ||
    (touch && shortEdge <= 1100 && shortEdge >= 600)
  );

  // Physical orientation wins over the enlarged desktop layout viewport.
  const physicalLandscape = screenWidth > screenHeight;
  const orientation = physicalLandscape ? "landscape" : "portrait";
  // Device identity takes priority over the browser's "desktop site" request.
  // A phone remains a phone: its navigation, typography and vertical composition
  // must not change when the browser exposes a wide desktop-style layout viewport.
  const deviceClass = handheld ? "handheld" : (tabletPlatform ? "tablet" : "computer");
  const desktopRequested = handheld && layoutWidth > availableWidth * 1.25;
  const mobileBrowserMode = handheld ? "handheld-stable" : "standard";
  const uiScale = desktopRequested
    ? Math.min(3.25, Math.max(1, layoutWidth / availableWidth))
    : 1;
  const bodyWidth = desktopRequested ? layoutWidth / uiScale : layoutWidth;
  // Convert the enlarged desktop layout viewport back to the physical handset's
  // CSS-pixel height. This avoids 100svh-sized child surfaces leaving a blank
  // scrollable tail after the browser scales the page to fit the phone.
  const effectiveViewportHeight = Math.max(1, Math.round(layoutHeight / uiScale));
  const effectiveWidth = handheld ? availableWidth : Math.min(layoutWidth, availableWidth);
  const profileWidth = deviceClass === "handheld" && physicalLandscape
    ? Math.min(effectiveWidth, shortEdge)
    : effectiveWidth;
  const profile = deviceClass === "handheld" || profileWidth < 700
    ? "compact"
    : (deviceClass === "tablet" || profileWidth < 1080 ? "tablet" : "wide");
  const inputMode = touch ? "touch" : "pointer";

  // Layout density follows the physical screen, never the browser's requested
  // desktop viewport. A phone therefore keeps one composition in both modes.
  // Wider real displays reclaim columns only when their actual available width
  // is above the same breakpoint used by the homepage's responsive structure.
  const layoutFlow = handheld || (deviceClass === "tablet" ? effectiveWidth <= 1080 : layoutWidth <= 1080)
    ? "vertical"
    : "balanced";

  const state = {
    profile,deviceClass,mobileBrowserMode,inputMode,orientation,layoutFlow,
    effectiveWidth,layoutWidth,screenWidth,screenHeight,availableWidth,availableHeight,effectiveViewportHeight,uiScale
  };
  const serialised = JSON.stringify(state);

  root.dataset.viewportProfile = profile;
  root.dataset.deviceClass = deviceClass;
  root.dataset.mobileBrowserMode = mobileBrowserMode;
  root.dataset.desktopLayoutRequested = String(desktopRequested);
  root.dataset.inputMode = inputMode;
  root.dataset.viewportOrientation = orientation;
  setOrientationGate(handheld && physicalLandscape);
  root.dataset.layoutFlow = layoutFlow;
  root.style.setProperty("--adaptive-layout-flow", layoutFlow === "vertical" ? "column" : "balanced");
  root.style.setProperty("--adaptive-effective-width", effectiveWidth + "px");
  root.style.setProperty("--adaptive-screen-width", availableWidth + "px");
  root.style.setProperty("--adaptive-screen-height", availableHeight + "px");
  root.style.setProperty("--adaptive-viewport-height", effectiveViewportHeight + "px");
  root.style.setProperty("--adaptive-ui-scale", uiScale.toFixed(4));
  root.style.setProperty("--adaptive-body-width", bodyWidth.toFixed(2) + "px");
  const handheldTitleWidth = desktopRequested ? Math.min(availableWidth, layoutWidth / uiScale) : availableWidth;
  const handheldTitleSize = Math.min(59, Math.max(42, handheldTitleWidth * 0.111));
  const handheldPreviewTitleSize = Math.min(20, Math.max(18, availableWidth * 0.0513));
  root.style.setProperty("--adaptive-handheld-title-size", handheldTitleSize.toFixed(2) + "px");
  root.style.setProperty("--adaptive-handheld-preview-title-size", handheldPreviewTitleSize.toFixed(2) + "px");

  if (serialised !== previousViewportProfile) {
    previousViewportProfile = serialised;
    window.dispatchEvent(new CustomEvent("southstar:viewportcompatibilitychange", {detail:state}));
  }
}

function scheduleAdaptiveProfile() {
  updateAdaptiveProfile();
  scheduleLayoutAudit();
}

function resetVisualScaleBaseline() {
  if (visualViewport) baselineVisualScale = Math.max(0.01, Number(visualViewport.scale) || baselineVisualScale);
  updateAdaptiveProfile();
  scheduleLayoutAudit();
}

// Runtime geometry audit for structural containers.
const layoutAuditSelector = [
  "main",".home-hero",".home-products",".product-grid",
  ".dashboard-main",".welcome-panel",".overview-grid",".system-grid",
  ".access-shell",".register-shell",".auth-stage",".form-panel",
  ".registration-grid",".registration-plans",".registration-fields",".plan-grid",
  ".legal-page main",".legal-page .contents"
].join(",");
let layoutAuditQueued = false;

function auditLayoutBounds() {
  const viewportWidth = Math.max(1, document.documentElement.clientWidth || window.innerWidth || 1);
  const requestedDesktop = document.documentElement.dataset.desktopLayoutRequested === "true";
  const elements = Array.from(document.querySelectorAll(layoutAuditSelector));
  let overflowCount = 0;
  let underfilledCount = 0;

  elements.forEach(element => {
    if (!element.isConnected || element.hidden) return;
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const overflows = rect.left < -2 || rect.right > viewportWidth + 2 || rect.width > viewportWidth + 2;
    if (overflows) {
      element.dataset.layoutFit = "stack";
      overflowCount++;
    }

    const isMainSurface = element.matches(
      ".home-hero,.home-products,.product-grid,.dashboard-main,.access-shell,.register-shell,.auth-stage,.legal-page main"
    );
    if (requestedDesktop && isMainSurface && rect.width < viewportWidth * 0.82) {
      element.dataset.layoutFit = "expand";
      underfilledCount++;
    }
  });

  const documentOverflow = document.documentElement.scrollWidth > viewportWidth + 2;
  document.documentElement.dataset.layoutAudit = overflowCount || documentOverflow ? "overflow" : "clear";
  document.documentElement.dataset.layoutUnderfilled = underfilledCount ? "true" : "false";
  document.documentElement.dataset.layoutOverflowCount = String(overflowCount + (documentOverflow ? 1 : 0));
}

function scheduleLayoutAudit() {
  if (layoutAuditQueued || typeof window.requestAnimationFrame !== "function") return;
  layoutAuditQueued = true;
  window.requestAnimationFrame(() => {
    layoutAuditQueued = false;
    auditLayoutBounds();
  });
}

updateAdaptiveProfile();
void languageReady.then(() => {
  scheduleAdaptiveProfile();
  scheduleLayoutAudit();
});
window.addEventListener("resize",scheduleAdaptiveProfile,{passive:true});
window.addEventListener("orientationchange",resetVisualScaleBaseline,{passive:true});
window.addEventListener("southstar:languagechange",scheduleAdaptiveProfile);
window.screen?.orientation?.addEventListener?.("change",resetVisualScaleBaseline);
coarsePointerQuery?.addEventListener?.("change",scheduleAdaptiveProfile);
visualViewport?.addEventListener?.("resize",scheduleAdaptiveProfile,{passive:true});
window.addEventListener("load",scheduleLayoutAudit,{once:true});
document.fonts?.ready?.then(scheduleLayoutAudit);

if (document.body && "ResizeObserver" in window) {
  const layoutResizeObserver = new ResizeObserver(scheduleLayoutAudit);
  layoutResizeObserver.observe(document.body);
  document.querySelectorAll(layoutAuditSelector).forEach(element => layoutResizeObserver.observe(element));
}
if (document.body && "MutationObserver" in window) {
  const layoutMutationObserver = new MutationObserver(scheduleLayoutAudit);
  layoutMutationObserver.observe(document.body, {
    childList:true,subtree:true,attributes:true,
    attributeFilter:["class","style","hidden"]
  });
}
