import { getEstrela } from "../estrela/interface-100.mjs?v=20270102-interface100-r4";

const EXEMPT_PATHS = new Set(["/terms", "/terms/index.html", "/privacy", "/privacy/index.html"]);
const RETRY_INTERVAL_MS = 30000;
const RECOVERY_CONFIRMATION_MS = 7000;
const RECOVERY_CONFIRMATION_POLL_MS = 2000;
const PROBE_STORAGE_KEY = "southstabr.availability.probe.v1";
const PROBE_COOLDOWN_MS = 45000;
let retryAttempt = 0;
let gate = null;
let retryTimer = null;
let recoveryController = null;
let recoveryConfirmStartedAt = 0;
let recoveryConfirmSuccesses = 0;
let focusReturn = null;
let inertSnapshot = [];
let backgroundObserver = null;
let recoveryGeneration = 0;
let lastConfirmedRecoveryAt = 0;
let availabilityRequested = false;
let externalScreenToken = null;
let screenArbiter = null;

function getScreenArbiter() {
  if (screenArbiter?.claimExternalScreen) return screenArbiter;
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (window.SouthstabrEstrela?.claimExternalScreen) {
    screenArbiter = window.SouthstabrEstrela;
    return screenArbiter;
  }
  screenArbiter = getEstrela({ documentRef: document, windowRef: window });
  return screenArbiter?.claimExternalScreen ? screenArbiter : null;
}

const COPY = {
  "pt-BR": {
    unavailable: { title: "Estamos enfrentando problemas.", body: "Nossos serviços estão temporariamente indisponíveis. Tente novamente em instantes." },
    capacity: { title: "Estamos com alta demanda.", body: "Muitas pessoas estão utilizando nossos serviços. Estamos protegendo a capacidade do sistema e verificando quando o acesso pode ser retomado." },
    dependency: { title: "Um serviço necessário está indisponível.", body: "Uma parte da infraestrutura não respondeu como esperado. Estamos verificando o serviço antes de liberar o acesso." },
    connection: { title: "Não conseguimos confirmar a conexão.", body: "A resposta do serviço não chegou de forma confiável. Estamos verificando novamente antes de liberar o acesso." },
    maintenance: { title: "Estamos realizando uma manutenção.", body: "Este serviço está temporariamente limitado enquanto uma manutenção é concluída." },
    reload: "Recarregar página"
  },
  "es-AR": {
    unavailable: { title: "Estamos teniendo problemas.", body: "Nuestros servicios no están disponibles temporalmente. Volvé a intentarlo en unos instantes." },
    capacity: { title: "Estamos recibiendo mucha demanda.", body: "Muchas personas están utilizando nuestros servicios. Estamos protegiendo la capacidad del sistema y verificando cuándo se puede restablecer el acceso." },
    dependency: { title: "Un servicio necesario no está disponible.", body: "Una parte de la infraestructura no respondió como se esperaba. Estamos verificando el servicio antes de habilitar el acceso." },
    connection: { title: "No pudimos confirmar la conexión.", body: "La respuesta del servicio no llegó de forma confiable. Estamos verificando nuevamente antes de habilitar el acceso." },
    maintenance: { title: "Estamos realizando mantenimiento.", body: "Este servicio está temporalmente limitado mientras finaliza el mantenimiento." },
    reload: "Recargar página"
  },
  "en-CA": {
    unavailable: { title: "We’re experiencing problems.", body: "Our services are temporarily unavailable. Please try again in a moment." },
    capacity: { title: "We’re experiencing high demand.", body: "Many people are using our services. We’re protecting system capacity and checking when access can safely resume." },
    dependency: { title: "A required service is unavailable.", body: "Part of the infrastructure did not respond as expected. We’re checking the service before restoring access." },
    connection: { title: "We couldn’t confirm the connection.", body: "The service response did not arrive reliably. We’re checking again before restoring access." },
    maintenance: { title: "Maintenance is in progress.", body: "This service is temporarily limited while maintenance is completed." },
    reload: "Reload page"
  }
};

function locale() {
  const value = String(document.documentElement.lang || document.documentElement.dataset.interfaceLanguage || "pt-BR").toLowerCase();
  return value.startsWith("es") ? "es-AR" : value.startsWith("en") ? "en-CA" : "pt-BR";
}

function isExempt() {
  const path = String(location.pathname || "/").replace(/\/+$/, "") || "/";
  return EXEMPT_PATHS.has(path);
}

function makeGate() {
  if (gate || !document.body || isExempt()) return gate;
  if (!document.querySelector('link[data-southstabr-availability-style]')) {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = "/assets/css/availability-gate.css?v=availability-gate-r15";
    stylesheet.dataset.southstabrAvailabilityStyle = "true";
    document.head.append(stylesheet);
  }
  gate = document.createElement("section");
  gate.id = "southstabr-availability-gate";
  gate.className = "availability-gate";
  gate.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:none;pointer-events:none;place-items:center;overflow-y:auto;padding:clamp(1rem,4vw,3rem)";
  gate.hidden = true;
  gate.tabIndex = -1;
  gate.setAttribute("role", "alertdialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-live", "assertive");
  gate.setAttribute("aria-labelledby", "southstabr-availability-title");
  gate.setAttribute("aria-describedby", "southstabr-availability-description");
  gate.innerHTML = `
    <div class="availability-gate__content">
      <div class="availability-gate__icon" aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="25"/><path d="M32 18v17m0 11h.01"/></svg>
      </div>
      <h1 id="southstabr-availability-title" data-availability-title></h1>
      <p class="availability-gate__description" id="southstabr-availability-description" data-availability-body></p>
      <button class="availability-gate__reload" type="button" data-availability-reload></button>
    </div>`
  document.body.append(gate);
  gate.querySelector("[data-availability-reload]")?.addEventListener("click", () => window.location.reload());
  renderCopy();
  return gate;
}

function renderCopy() {
  if (!gate) return;
  const language = COPY[locale()];
  const code = String(gate.dataset.reason || "").toLowerCase();
  const level = String(gate.dataset.level || "").toLowerCase();
  const category = level === "capacity_limited" ||
    /capacity|rate_limit|queue_full|queue_wait|p0_rate|p1_rate|overload|too_many/.test(code)
      ? "capacity"
      : /maintenance|scheduled_maintenance/.test(code)
        ? "maintenance"
        : /database|provider|routing|coordinator|gateway|storage/.test(code)
          ? "dependency"
          : /deadline|timed_out/.test(code)
            ? "timeout"
            : /timeout|unreachable|network|connection|offline/.test(code)
              ? "connection"
            : "unavailable";
  const copy = language[category] || language.unavailable;
  const title = gate.querySelector("[data-availability-title]");
  const body = gate.querySelector("[data-availability-body]");
  const reload = gate.querySelector("[data-availability-reload]");
  if (title) title.textContent = copy.title;
  if (body) body.textContent = copy.body;
  if (reload) reload.textContent = language.reload;
}

function hideBackgroundChild(element) {
  if (!element || element === gate || element.tagName === "SCRIPT" || element.tagName === "STYLE") return;
  if (inertSnapshot.some(entry => entry[0] === element)) return;
  const style = element.style;
  inertSnapshot.push([
    element,
    Boolean(element.inert),
    style?.getPropertyValue("visibility") || "",
    style?.getPropertyPriority("visibility") || ""
  ]);
  element.inert = true;
  style?.setProperty("visibility", "hidden", "important");
}

function isGateActive() {
  return availabilityRequested;
}

function isGatePresented() {
  return Boolean(gate && document.documentElement?.dataset.serviceUnavailable === "true");
}

function waitForAvailabilityDecision() {
  // ESTRELA arbitrates presentation; availability itself is committed immediately.
  // Seven seconds are reserved only for independent recovery confirmation.
  return Promise.resolve(isGateActive());
}

function resetRecoveryConfirmation() {
  recoveryConfirmStartedAt = 0;
  recoveryConfirmSuccesses = 0;
}

function cancelRecoveryProbe() {
  recoveryGeneration += 1;
  if (recoveryController) recoveryController.abort();
  recoveryController = null;
  if (gate) gate.dataset.checking = "false";
  resetRecoveryConfirmation();
}

function revealPendingAvailabilityGate() {
  if (!isGatePresented() || !gate || gate.dataset.pendingReveal !== "true") return false;
  delete gate.dataset.pendingReveal;
  gate.hidden = false;
  gate.style.display = "grid";
  gate.style.pointerEvents = "auto";
  gate.style.setProperty("visibility", "visible", "important");
  requestAnimationFrame(() => { if (gate && !gate.hidden) gate.focus({ preventScroll: true }); });
  return true;
}

function lockBackground() {
  if (!gate || !document.body) return;
  const firstActivation = !isGatePresented();
  const deferReveal = document.documentElement.dataset.southstabrBooting === "true";
  if (firstActivation) {
    focusReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inertSnapshot = [];
  }

  if (deferReveal) {
    gate.hidden = true;
    gate.dataset.pendingReveal = "true";
    gate.style.display = "none";
    gate.style.pointerEvents = "none";
    gate.style.removeProperty("visibility");
  } else {
    delete gate.dataset.pendingReveal;
    gate.hidden = false;
    gate.style.display = "grid";
    gate.style.pointerEvents = "auto";
    gate.style.setProperty("visibility", "visible", "important");
  }
  gate.dataset.presentationActive = "true";
  document.documentElement.dataset.serviceUnavailable = "true";

  for (const child of [...document.body.children]) hideBackgroundChild(child);

  if (!backgroundObserver && typeof MutationObserver === "function") {
    backgroundObserver = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) hideBackgroundChild(node);
        }
      }
    });
    backgroundObserver.observe(document.body, { childList: true });
  }

  renderCopy();
  if (firstActivation) {
    if (!deferReveal) {
      requestAnimationFrame(() => { if (gate && !gate.hidden) gate.focus({ preventScroll: true }); });
    }
    // The preloader owns the transition. If it is active, the gate is held
    // hidden until the star exit and the complete 1.5-second cooldown finish.
    window.__southstabrReleasePreloader?.();
  }
}

function unlockBackground() {
  recoveryGeneration += 1;
  if (recoveryController) recoveryController.abort();
  recoveryController = null;
  resetRecoveryConfirmation();
  if (!gate) return;
  if (backgroundObserver) {
    backgroundObserver.disconnect();
    backgroundObserver = null;
  }

  gate.hidden = true;
  gate.style.display = "none";
  gate.style.pointerEvents = "none";
  gate.style.removeProperty("visibility");
  gate.dataset.checking = "false";
  delete gate.dataset.pendingReveal;
  delete gate.dataset.presentationActive;
  document.documentElement.removeAttribute("data-service-unavailable");

  for (const [element, wasInert, previousVisibility, previousPriority] of inertSnapshot) {
    if (!element.isConnected) continue;
    element.inert = wasInert;
    if (element.style) {
      if (previousVisibility) element.style.setProperty("visibility", previousVisibility, previousPriority);
      else element.style.removeProperty("visibility");
    }
  }
  inertSnapshot = [];
  if (focusReturn?.isConnected && !focusReturn.inert) focusReturn.focus?.({ preventScroll: true });
  focusReturn = null;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
}

function claimRecoveryProbe() {
  try {
    const previous = JSON.parse(localStorage.getItem(PROBE_STORAGE_KEY) || "null");
    if (previous && Number(previous.at) > Date.now() - PROBE_COOLDOWN_MS &&
      previous.state !== "ready") return false;
    localStorage.setItem(PROBE_STORAGE_KEY, JSON.stringify({ at: Date.now(), state: "checking" }));
  } catch {}
  return true;
}

function publishRecoveryProbe(state) {
  try { localStorage.setItem(PROBE_STORAGE_KEY, JSON.stringify({ at: Date.now(), state })); } catch {}
}

function scheduleRecoveryCheck(force = false, overrideDelay = null) {
  if (retryTimer) clearTimeout(retryTimer);
  const delay = Number.isFinite(overrideDelay)
    ? Math.max(0, overrideDelay)
    : Math.min(120000, RETRY_INTERVAL_MS * (2 ** Math.max(0, retryAttempt - 1)));
  retryTimer = setTimeout(() => checkRecovery(force), delay);
}

function commitAvailabilityRecovery() {
  const wasRequested = isGateActive();
  lastConfirmedRecoveryAt = Date.now();
  availabilityRequested = false;
  if (wasRequested) {
    try { window.dispatchEvent(new CustomEvent("southstabr:availability-restoring")); } catch {}
  }
  const token = externalScreenToken;
  externalScreenToken = null;
  if (token) {
    try { getScreenArbiter()?.clearScreen(token); } catch {}
  }
  // A queued external screen has no active callback to release its background.
  // A presented screen does, but this final idempotent guard covers a failed
  // or unavailable arbiter without ever leaving the page inert.
  if (isGatePresented()) unlockBackground();
  if (wasRequested) {
    try { window.dispatchEvent(new CustomEvent("southstabr:availability-restored")); } catch {}
  }
}

export function showAvailabilityGate(details = {}) {
  if (isExempt()) return Promise.resolve(false);
  // Ignore failures from requests that began before a later, independently
  // confirmed recovery. Late responses must not resurrect a stale outage.
  const requestStartedAt = Number(details.requestStartedAt);
  if (Number.isFinite(requestStartedAt) && requestStartedAt > 0 &&
      (requestStartedAt <= lastConfirmedRecoveryAt ||
       (recoveryConfirmStartedAt > 0 && requestStartedAt <= recoveryConfirmStartedAt))) {
    return Promise.resolve(false);
  }
  makeGate();
  if (!gate) return Promise.resolve(false);
  const code = String(details.code || details.error || "service_unavailable").slice(0, 80);
  const previousCode = gate.dataset.reason || "";
  const alreadyRequested = isGateActive();
  gate.dataset.reason = code;
  const level = String(details.availability?.level || "").slice(0, 64);
  if (level) gate.dataset.level = level;
  else delete gate.dataset.level;
  renderCopy();

  // Repeated copies of the same outage reuse their original ESTRELA claim and
  // never restart the independent recovery confirmation window.
  if (alreadyRequested) {
    if (previousCode !== code) {
      cancelRecoveryProbe();
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      scheduleRecoveryCheck(true, 0);
    }
    return Promise.resolve(true);
  }

  // The service outage is committed immediately. ESTRELA owns screen priority;
  // this specialised controller still owns the gate, background lock and probes.
  cancelRecoveryProbe();
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  availabilityRequested = true;
  const arbiter = getScreenArbiter();
  if (arbiter?.claimExternalScreen) {
    try {
      externalScreenToken = arbiter.claimExternalScreen("ER-051", {
        dedupeKey: "availability:global",
        onActivate: lockBackground,
        onDeactivate: unlockBackground
      });
    } catch {
      externalScreenToken = null;
    }
  }
  if (!externalScreenToken) lockBackground();
  scheduleRecoveryCheck(true, 0);
  return Promise.resolve(true);
}

export function clearAvailabilityGate() {
  // A successful auth/identity response is only a recovery hint. It must never
  // remove the outage screen directly; the shared health probe confirms recovery.
  if (!isGateActive() || gate?.dataset.checking === "true" || recoveryConfirmStartedAt) return;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  void checkRecovery(true);
}

async function checkRecovery(force = false) {
  if (!isGateActive() || gate.dataset.checking === "true") return;
  const generation = recoveryGeneration;
  if (document.visibilityState !== "visible") {
    scheduleRecoveryCheck();
    return;
  }
  if (!force && !claimRecoveryProbe()) {
    if (!isGateActive()) return;
    scheduleRecoveryCheck();
    return;
  }
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  gate.dataset.checking = "true";
  const controller = new AbortController();
  recoveryController = controller;
  let response;
  let data = {};
  try {
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      response = await fetch("https://southstabr-core-ingress.southstabr-api.workers.dev/health", {
        method: "GET", credentials: "omit", cache: "no-store", signal: controller.signal,
        headers: { "Accept": "application/json" }
      });
    } finally { clearTimeout(timer); }
    data = await response.json().catch(() => ({}));
  } catch {}
  if (recoveryController === controller) recoveryController = null;
  if (generation !== recoveryGeneration || !isGateActive()) return;

  const healthy = Boolean(response?.ok && data?.ok === true &&
    data?.coreReady !== false && data?.availability?.status !== "unavailable");
  if (healthy) {
    retryAttempt = 0;
    publishRecoveryProbe("ready");
    if (!recoveryConfirmStartedAt) recoveryConfirmStartedAt = Date.now();
    recoveryConfirmSuccesses += 1;
    gate.dataset.checking = "false";

    // Require repeated successful probes spanning the complete seven-second
    // window. A single positive response can never uncover the page.
    if (Date.now() - recoveryConfirmStartedAt >= RECOVERY_CONFIRMATION_MS &&
        recoveryConfirmSuccesses >= 3) {
      commitAvailabilityRecovery();
      return;
    }
    scheduleRecoveryCheck(false, RECOVERY_CONFIRMATION_POLL_MS);
    return;
  }

  resetRecoveryConfirmation();
  publishRecoveryProbe("unavailable");
  gate.dataset.checking = "false";
  retryAttempt = Math.min(3, retryAttempt + 1);
  scheduleRecoveryCheck();
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const start = () => {
    makeGate();
    if (!gate) return;
    window.addEventListener("southstar:languagechange", renderCopy);
    window.addEventListener("southstar:themechange", renderCopy);
    window.addEventListener("southstar:preferenceschange", renderCopy);
    renderCopy();
  };
  window.addEventListener("storage", event => {
    if (event.key !== PROBE_STORAGE_KEY || !event.newValue) return;
    try {
      const state = JSON.parse(event.newValue);
      // A different tab's success is a hint only. This tab must independently
      // confirm the health endpoint for the full recovery window.
      if (state?.state === "ready" && isGateActive()) clearAvailabilityGate();
    } catch {}
  });
  window.SouthstabrAvailabilityGate = Object.freeze({
    show: showAvailabilityGate,
    clear: clearAvailabilityGate,
    isActive: isGateActive,
    revealPending: revealPendingAvailabilityGate,
    waitForDecision: waitForAvailabilityDecision
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
