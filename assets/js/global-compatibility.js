import { initialiseLanguage } from "./shared/language-runtime.js?v=southstar-i18n-v8";
import { hubRequest } from "./shared/hub-api.js";
import { guardPublicRoute, isGuardedPublicRoute } from "./shared/auth-routing.js";
import { SOUTHSTAR_LANGUAGE_CATALOGS } from "./shared/language-catalogs.js?v=southstar-catalogues-v2";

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

const MINIMUM_USABLE_WIDTH = 320;
const compatibilityCopy = {
  "en-CA": {
    eyebrow: "DISPLAY COMPATIBILITY",
    title: "We're very sorry.",
    description: "This screen configuration is too narrow for SOUTHSTABR to present its interface reliably. We require at least 320 CSS pixels of usable width and a browser with essential layout support. Enlarge the browser window, reduce browser zoom, or use a wider screen. Sign-in, account creation, membership selection, and all other site access are unavailable until the display is compatible.",
    requirement: "MINIMUM WIDTH: 320 CSS PIXELS"
  },
  "pt-BR": {
    eyebrow: "COMPATIBILIDADE DE TELA",
    title: "Sua tela é estreita demais.",
    description: "A largura útil precisa ser de pelo menos 320 pixels CSS, e o navegador deve oferecer suporte aos recursos essenciais de layout. Amplie a janela, reduza o zoom ou use uma tela mais larga. O acesso à SOUTHSTABR ficará indisponível enquanto essa condição não for atendida.",
    requirement: "LARGURA MÍNIMA: 320 PIXELS CSS"
  },
  "es-AR": {
    eyebrow: "COMPATIBILIDAD DE PANTALLA",
    title: "La pantalla es demasiado estrecha.",
    description: "Se necesitan al menos 320 píxeles CSS de ancho útil y un navegador compatible con las funciones esenciales de diseño. Ampliá la ventana, reducí el zoom o usá una pantalla más ancha. El acceso a SOUTHSTABR seguirá bloqueado mientras no se cumpla esta condición.",
    requirement: "ANCHO MÍNIMO: 320 PÍXELES CSS"
  }
};

let gate = null;
let wasBlocked = false;
const managedInert = new Set();

function getLanguage() {
  const value = window.SouthstarLanguage?.getLanguage?.() || document.documentElement.lang || "en-CA";
  return compatibilityCopy[value] ? value : "en-CA";
}
function ensureGate() {
  if (gate) return gate;
  gate = document.createElement("section");
  gate.id = "viewport-compatibility-gate";
  gate.setAttribute("role", "alertdialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-labelledby", "viewport-compatibility-title");
  gate.setAttribute("aria-describedby", "viewport-compatibility-description");
  const panel = document.createElement("div");
  panel.className = "viewport-compatibility-panel";
  const eyebrow = document.createElement("p");
  eyebrow.className = "viewport-compatibility-eyebrow";
  const title = document.createElement("h1");
  title.id = "viewport-compatibility-title";
  title.tabIndex = -1;
  const description = document.createElement("p");
  description.id = "viewport-compatibility-description";
  const requirement = document.createElement("p");
  requirement.className = "viewport-compatibility-requirement";
  panel.append(eyebrow, title, description, requirement);
  gate.append(panel);
  document.body.append(gate);
  return gate;
}
function renderGate() {
  ensureGate();
  const copy = compatibilityCopy[getLanguage()];
  const eyebrow = gate.querySelector(".viewport-compatibility-eyebrow");
  const title = gate.querySelector("#viewport-compatibility-title");
  const description = gate.querySelector("#viewport-compatibility-description");
  const requirement = gate.querySelector(".viewport-compatibility-requirement");
  eyebrow.textContent = copy.eyebrow;
  title.textContent = copy.title;
  description.textContent = copy.description;
  requirement.textContent = copy.requirement;
}
function lockPage() {
  for (const element of document.body.children) {
    if (element === gate || !(element instanceof HTMLElement) || element.inert) continue;
    managedInert.add(element);
    element.inert = true;
  }
}
function unlockPage() {
  for (const element of managedInert) element.inert = false;
  managedInert.clear();
}
function updateCompatibility() {
  const root = document.documentElement;
  const layoutWidth = Number(root.clientWidth || window.innerWidth || 0);
  const physicalCssWidth = Number(window.screen?.width || layoutWidth);
  const effectiveWidth = Math.min(layoutWidth, physicalCssWidth || layoutWidth);
  const profile = effectiveWidth < 700 ? "compact" : effectiveWidth < 1080 ? "tablet" : "wide";

  const supports = window.CSS?.supports;
  const hasEssentialLayout = typeof supports === "function" &&
    supports("display", "grid") &&
    supports("width", "min(100%, 18rem)");
  const blocked = effectiveWidth < MINIMUM_USABLE_WIDTH || !hasEssentialLayout;

  if (blocked) {
    root.dataset.viewportBlocked = "true";
    renderGate();
    lockPage();
    if (!wasBlocked) gate.querySelector("h1")?.focus({ preventScroll: true });
  } else {
    delete root.dataset.viewportBlocked;
    unlockPage();
    gate?.remove();
    gate = null;
  }
  if (blocked !== wasBlocked) {
    window.dispatchEvent(new CustomEvent("southstar:viewportcompatibilitychange", {
      detail: { blocked, effectiveWidth, profile }
    }));
  }
  wasBlocked = blocked;
}
let framePending = false;
function scheduleCompatibilityCheck() {
  if (framePending) return;
  framePending = true;
  window.requestAnimationFrame(() => {
    framePending = false;
    updateCompatibility();
  });
}

updateCompatibility();
void languageReady.then(scheduleCompatibilityCheck);
window.addEventListener("resize", scheduleCompatibilityCheck, { passive: true });
window.addEventListener("orientationchange", scheduleCompatibilityCheck, { passive: true });
window.addEventListener("southstar:languagechange", scheduleCompatibilityCheck);
window.visualViewport?.addEventListener("resize", scheduleCompatibilityCheck, { passive: true });
window.screen?.orientation?.addEventListener?.("change", scheduleCompatibilityCheck);
