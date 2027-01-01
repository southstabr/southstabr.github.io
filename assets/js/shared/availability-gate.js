const EXEMPT_PATHS = new Set(["/terms", "/terms/index.html", "/privacy", "/privacy/index.html"]);
const RETRY_INTERVAL_MS = 180000;
const PROBE_STORAGE_KEY = "southstabr.availability.probe.v1";
const PROBE_COOLDOWN_MS = 45000;
let retryAttempt = 0;
let gate = null;
let retryTimer = null;
let focusReturn = null;
let inertSnapshot = [];

const COPY = {
  "pt-BR": {
    eyebrow: "SOUTHSTABR · DISPONIBILIDADE",
    title: "Estamos preparando tudo para você voltar.",
    body: "O serviço que confirma o acesso e protege os dados da plataforma atingiu temporariamente sua capacidade ou está indisponível. Pausamos esta área para evitar operações incompletas e manter sua conta segura.",
    noteTitle: "Sua conta continua protegida",
    note: "Seus dados não foram apagados. Nenhuma operação que não tenha sido confirmada será tratada como concluída. Evite repetir pagamentos ou cadastros enquanto a conexão não for restabelecida.",
    status: "Acesso temporariamente indisponível",
    retry: "Verificar novamente",
    checking: "Verificando a disponibilidade…",
    waiting: "A verificação será repetida automaticamente.",
    footer: "Você não precisa limpar cookies nem redefinir sua senha."
  },
  "es-AR": {
    eyebrow: "SOUTHSTABR · DISPONIBILIDAD",
    title: "Estamos preparando todo para que puedas volver.",
    body: "El servicio que confirma el acceso y protege los datos de la plataforma alcanzó temporalmente su capacidad o no está disponible. Pausamos esta área para evitar operaciones incompletas y mantener tu cuenta segura.",
    noteTitle: "Tu cuenta sigue protegida",
    note: "Tus datos no fueron eliminados. Ninguna operación que no haya sido confirmada se considerará completada. Evitá repetir pagos o registros mientras se restablece la conexión.",
    status: "Acceso temporalmente no disponible",
    retry: "Comprobar nuevamente",
    checking: "Comprobando la disponibilidad…",
    waiting: "La comprobación se repetirá automáticamente.",
    footer: "No necesitás borrar cookies ni restablecer tu contraseña."
  },
  "en-CA": {
    eyebrow: "SOUTHSTABR · SERVICE AVAILABILITY",
    title: "We’re getting things ready for your return.",
    body: "The service that confirms access and protects platform data has temporarily reached its available capacity or is unavailable. We’ve paused this area to prevent incomplete operations and keep your account safe.",
    noteTitle: "Your account remains protected",
    note: "Your data has not been deleted. An operation that has not been confirmed will not be treated as completed. Please avoid repeating payments or registrations while the connection is being restored.",
    status: "Access temporarily unavailable",
    retry: "Check again",
    checking: "Checking service availability…",
    waiting: "We’ll check again automatically.",
    footer: "You do not need to clear cookies or reset your password."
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
    stylesheet.href = "/assets/css/availability-gate.css?v=availability-gate-r2";
    stylesheet.dataset.southstabrAvailabilityStyle = "true";
    document.head.append(stylesheet);
  }
  gate = document.createElement("section");
  gate.id = "southstabr-availability-gate";
  gate.className = "availability-gate";
  gate.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow-y:auto;padding:clamp(1rem,4vw,3rem);color:#edf1f2;background:#070a0b";
  gate.hidden = true;
  gate.tabIndex = -1;
  gate.setAttribute("role", "alertdialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-live", "assertive");
  gate.setAttribute("aria-labelledby", "southstabr-availability-title");
  gate.setAttribute("aria-describedby", "southstabr-availability-description");
  gate.innerHTML = `
    <div class="availability-gate__shell">
      <div class="availability-gate__brand"><span class="availability-gate__brand-mark" aria-hidden="true">✳</span><span>Southstabr</span></div>
      <div class="availability-gate__content">
        <div class="availability-gate__art" aria-hidden="true">
          <svg viewBox="0 0 240 164" fill="none">
            <path class="availability-gate__orbit" d="M31 85c0-39 32-71 71-71m36 0c39 0 71 32 71 71m0 0c0 39-32 71-71 71m-36 0c-39 0-71-32-71-71"/>
            <path class="availability-gate__orbit" d="M51 85h18m102 0h18M120 34v17m0 62v17"/>
            <rect class="availability-gate__device" x="91" y="43" width="58" height="78" rx="13"/>
            <path class="availability-gate__screen" d="M103 61h34M103 72h24M103 91c5-7 10-7 15 0s10 7 15 0"/>
            <circle class="availability-gate__spark" cx="120" cy="132" r="3"/>
            <path class="availability-gate__spark" d="M120 4v8m-4-4h8M216 37v8m-4-4h8M24 121v8m-4-4h8"/>
          </svg>
        </div>
        <span class="availability-gate__eyebrow" data-availability-eyebrow></span>
        <span class="availability-gate__status"><i aria-hidden="true"></i><span data-availability-status></span></span>
        <h1 id="southstabr-availability-title" data-availability-title></h1>
        <p class="availability-gate__description" id="southstabr-availability-description" data-availability-body></p>
        <div class="availability-gate__assurance">
          <span class="availability-gate__assurance-mark" aria-hidden="true">✓</span>
          <div><strong data-availability-note-title></strong><p data-availability-note></p></div>
        </div>
        <button class="availability-gate__retry" type="button" data-availability-retry><span aria-hidden="true">↻</span><span data-availability-retry-label></span></button>
        <p class="availability-gate__waiting" data-availability-waiting></p>
      </div>
      <footer class="availability-gate__footer"><span class="availability-gate__footer-mark" aria-hidden="true">✳</span><span data-availability-footer></span></footer>
    </div>`;
  document.body.append(gate);
  gate.querySelector("[data-availability-retry]").addEventListener("click", () => checkRecovery(true));
  renderCopy();
  return gate;
}

function renderCopy() {
  if (!gate) return;
  const copy = COPY[locale()];
  const pairs = [
    ["[data-availability-eyebrow]", "eyebrow"],
    ["[data-availability-status]", "status"],
    ["[data-availability-title]", "title"],
    ["[data-availability-body]", "body"],
    ["[data-availability-note-title]", "noteTitle"],
    ["[data-availability-note]", "note"],
    ["[data-availability-retry-label]", "retry"],
    ["[data-availability-waiting]", "waiting"],
    ["[data-availability-footer]", "footer"]
  ];
  for (const [selector, key] of pairs) {
    const node = gate.querySelector(selector);
    if (node) node.textContent = copy[key];
  }
}

function lockBackground() {
  if (!gate || !gate.hidden) return;
  focusReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  inertSnapshot = [];
  for (const child of [...document.body.children]) {
    if (child === gate || child.tagName === "SCRIPT" || child.tagName === "STYLE") continue;
    inertSnapshot.push([child, Boolean(child.inert)]);
    child.inert = true;
  }
  gate.hidden = false;
  document.documentElement.dataset.serviceUnavailable = "true";
  renderCopy();
  requestAnimationFrame(() => { if (gate && !gate.hidden) gate.focus({ preventScroll: true }); });
}

function unlockBackground() {
  if (!gate || gate.hidden) return;
  gate.hidden = true;
  document.documentElement.removeAttribute("data-service-unavailable");
  for (const [element, wasInert] of inertSnapshot) {
    if (element.isConnected) element.inert = wasInert;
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
    if (previous && Number(previous.at) > Date.now() - PROBE_COOLDOWN_MS) {
      if (previous.state === "ready") clearAvailabilityGate();
      return false;
    }
    localStorage.setItem(PROBE_STORAGE_KEY, JSON.stringify({ at: Date.now(), state: "checking" }));
  } catch {}
  return true;
}

function publishRecoveryProbe(state) {
  try { localStorage.setItem(PROBE_STORAGE_KEY, JSON.stringify({ at: Date.now(), state })); } catch {}
}

function scheduleRecoveryCheck() {
  if (retryTimer) clearTimeout(retryTimer);
  const delay = Math.min(300000, RETRY_INTERVAL_MS * (2 ** Math.min(retryAttempt, 2))) + Math.floor(Math.random() * 20000);
  retryTimer = setTimeout(checkRecovery, delay);
}

export function showAvailabilityGate(details = {}) {
  if (isExempt()) return;
  makeGate();
  if (!gate) return;
  const code = String(details.code || details.error || "service_unavailable").slice(0, 80);
  gate.dataset.reason = code;
  lockBackground();
  if (!retryTimer) scheduleRecoveryCheck();
}

export function clearAvailabilityGate() {
  const wasActive = Boolean(gate && !gate.hidden);
  unlockBackground();
  if (wasActive) {
    try { window.dispatchEvent(new CustomEvent("southstabr:availability-restored")); } catch {}
  }
}

async function checkRecovery(force = false) {
  if (!gate || gate.hidden || gate.dataset.checking === "true") return;
  if (document.visibilityState !== "visible") {
    scheduleRecoveryCheck();
    return;
  }
  if (!force && !claimRecoveryProbe()) {
    if (!gate || gate.hidden) return;
    scheduleRecoveryCheck();
    return;
  }
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  gate.dataset.checking = "true";
  const button = gate.querySelector("[data-availability-retry]");
  const label = gate.querySelector("[data-availability-retry-label]");
  const waiting = gate.querySelector("[data-availability-waiting]");
  const copy = COPY[locale()];
  if (button) button.disabled = true;
  if (label) label.textContent = copy.checking;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch("https://southstabr-core-ingress.southstabr-api.workers.dev/health", {
        method: "GET", credentials: "omit", cache: "no-store", signal: controller.signal,
        headers: { "Accept": "application/json" }
      });
    } finally { clearTimeout(timer); }
    const data = await response.json().catch(() => ({}));
    if (response.ok && data?.ok === true && data?.coreReady !== false) {
      retryAttempt = 0;
      publishRecoveryProbe("ready");
      clearAvailabilityGate();
      return;
    }
  } catch {}
  publishRecoveryProbe("unavailable");
  if (button) button.disabled = false;
  if (label) label.textContent = copy.retry;
  if (waiting) waiting.textContent = copy.waiting;
  gate.dataset.checking = "false";
  retryAttempt = Math.min(3, retryAttempt + 1);
  scheduleRecoveryCheck();
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const start = () => {
    makeGate();
    window.addEventListener("southstar:languagechange", renderCopy);
  };
  window.addEventListener("storage", event => {
    if (event.key !== PROBE_STORAGE_KEY || !event.newValue) return;
    try {
      const state = JSON.parse(event.newValue);
      if (state?.state === "ready") clearAvailabilityGate();
    } catch {}
  });
  window.SouthstabrAvailabilityGate = Object.freeze({
    show: showAvailabilityGate,
    clear: clearAvailabilityGate,
    isActive: () => Boolean(gate && !gate.hidden)
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
