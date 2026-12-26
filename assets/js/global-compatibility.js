import { initialiseLanguage } from "./shared/language-runtime.js";
import { SOUTHSTAR_LANGUAGE_CATALOGS } from "./shared/language-catalogs.js";

const languageReady = initialiseLanguage(SOUTHSTAR_LANGUAGE_CATALOGS);
const pathname = window.location.pathname;
window.SouthstarLanguage?.setProduct(
  pathname.startsWith("/dictionary/") ? "lexora" :
  pathname.startsWith("/moneta/") ? "moneta" : "hub"
);

const MINIMUM_USABLE_WIDTH = 280;
const compatibilityCopy = {
  "en-CA": {
    eyebrow: "DISPLAY COMPATIBILITY",
    title: "We're very sorry.",
    description: "This screen configuration is too narrow for SOUTHSTABR to present its interface reliably. We require at least 280 CSS pixels of usable width and a browser with essential layout support. Enlarge the browser window, reduce browser zoom, or use a wider screen. Sign-in, account creation, membership selection, and all other site access are unavailable until the display is compatible.",
    requirement: "MINIMUM WIDTH: 280 CSS PIXELS"
  },
  "pt-BR": {
    eyebrow: "COMPATIBILIDADE DE ECRÃ",
    title: "Pedimos imensas desculpas.",
    description: "Esta configuração de ecrã é demasiado estreita para apresentar a SOUTHSTABR com a qualidade necessária. Precisamos de, pelo menos, 280 píxeis CSS de largura útil e de um navegador com suporte aos recursos essenciais de apresentação. Amplie a janela, reduza o zoom do navegador ou utilize um ecrã mais largo. O início de sessão, a criação de contas, a escolha de planos e todas as restantes funcionalidades ficarão indisponíveis até o ecrã ser compatível.",
    requirement: "LARGURA MÍNIMA: 280 PÍXEIS CSS"
  },
  "es-AR": {
    eyebrow: "COMPATIBILIDAD DE PANTALLA",
    title: "Lo sentimos mucho.",
    description: "Esta configuración de pantalla es demasiado estrecha para mostrar SOUTHSTABR con la calidad necesaria. Necesitamos al menos 280 píxeles CSS de ancho útil y un navegador que admita las funciones esenciales de diseño. Ampliá la ventana, reducí el zoom del navegador o usá una pantalla más ancha. El inicio de sesión, la creación de cuentas, la elección de planes y el resto del sitio permanecerán bloqueados hasta que la pantalla sea compatible.",
    requirement: "ANCHO MÍNIMO: 280 PÍXELES CSS"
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
  root.dataset.layoutProfile = effectiveWidth < 700 ? "compact" : effectiveWidth < 1080 ? "tablet" : "wide";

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
      detail: { blocked, effectiveWidth, profile: root.dataset.layoutProfile }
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
