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
    preferences: "PREFERÊNCIAS DA INTERFACE",
    languageLabel: "Idioma",
    themeLabel: "Tema",
    lightTheme: "Tema claro",
    darkTheme: "Tema escuro",
    title: "Estamos cuidando de uma pausa temporária nos nossos serviços.",
    body: "Neste momento, não conseguimos confirmar o acesso aos serviços centrais da Southstabr. Por segurança, esta área ficará em pausa até que a conexão esteja estável novamente. Isso não significa que sua conta ou seus dados foram perdidos.",
    noteTitle: "Seus dados continuam protegidos",
    note: "Seus dados não foram apagados. Operações sem confirmação não serão consideradas concluídas. Para evitar duplicidade, não repita um cadastro ou pagamento que já tenha iniciado.",
    status: "Uma pausa temporária nos serviços",
    checking: "Estamos verificando a conexão…",
    waiting: "A verificação acontece automaticamente. Se precisar, tente novamente daqui a alguns minutos.",
    footer: "Você não precisa limpar cookies, sair da conta ou redefinir sua senha."
  },
  "es-AR": {
    eyebrow: "SOUTHSTABR · DISPONIBILIDAD",
    preferences: "PREFERENCIAS DE LA INTERFAZ",
    languageLabel: "Idioma",
    themeLabel: "Tema",
    lightTheme: "Tema claro",
    darkTheme: "Tema oscuro",
    title: "Estamos atendiendo una pausa temporal en nuestros servicios.",
    body: "En este momento no podemos confirmar el acceso a los servicios centrales de Southstabr. Por seguridad, esta área permanecerá en pausa hasta que la conexión vuelva a estar estable. Esto no significa que tu cuenta o tus datos se hayan perdido.",
    noteTitle: "Tus datos siguen protegidos",
    note: "Tus datos no fueron eliminados. Las operaciones sin confirmación no se considerarán completadas. Para evitar duplicados, no repitas un registro o pago que ya hayas iniciado.",
    status: "Una pausa temporal en los servicios",
    checking: "Estamos comprobando la conexión…",
    waiting: "La comprobación se realiza automáticamente. Si lo necesitás, volvé a intentarlo dentro de unos minutos.",
    footer: "No necesitás borrar cookies, cerrar sesión ni restablecer tu contraseña."
  },
  "en-CA": {
    eyebrow: "SOUTHSTABR · SERVICE AVAILABILITY",
    preferences: "INTERFACE PREFERENCES",
    languageLabel: "Language",
    themeLabel: "Theme",
    lightTheme: "Light theme",
    darkTheme: "Dark theme",
    title: "We’re taking care of a temporary service pause.",
    body: "We can’t currently confirm access to Southstabr’s central services. For your protection, this area will remain paused until the connection is stable again. This does not mean your account or data has been lost.",
    noteTitle: "Your data remains protected",
    note: "Your data has not been deleted. Unconfirmed operations will not be treated as completed. To avoid duplicates, please don’t repeat a registration or payment you’ve already started.",
    status: "A temporary pause in service",
    checking: "We’re checking the connection…",
    waiting: "We’ll check automatically. If needed, please try again in a few minutes.",
    footer: "There’s no need to clear cookies, sign out, or reset your password."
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
    stylesheet.href = "/assets/css/availability-gate.css?v=availability-gate-r6";
    stylesheet.dataset.southstabrAvailabilityStyle = "true";
    document.head.append(stylesheet);
  }
  gate = document.createElement("section");
  gate.id = "southstabr-availability-gate";
  gate.className = "availability-gate";
  gate.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:none;pointer-events:none;place-items:center;overflow-y:auto;padding:clamp(1rem,4vw,3rem);color:#edf1f2;background:#070a0b";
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
            <circle class="availability-gate__signal" cx="120" cy="85" r="31"/>
            <path class="availability-gate__signal-mark" d="M120 68v21m0 10v1"/>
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
        <p class="availability-gate__waiting" data-availability-waiting></p>
      </div>
      <div class="availability-gate__preferences" aria-label="Interface preferences">
        <span class="availability-gate__preferences-heading" data-availability-preferences></span>
        <label><span data-availability-language-label></span>
          <select data-availability-language aria-label="Interface language">
            <option value="pt-BR">Português (Brasil)</option>
            <option value="en-CA">English (Canada)</option>
            <option value="es-AR">Español (Argentina)</option>
          </select>
        </label>
        <button type="button" data-availability-theme></button>
      </div>
      <footer class="availability-gate__footer"><span class="availability-gate__footer-mark" aria-hidden="true">✳</span><span data-availability-footer></span></footer>
    </div>`;
  document.body.append(gate);
  renderCopy();
  return gate;
}

function renderCopy() {
  if (!gate) return;
  const copy = COPY[locale()];
  const pairs = [
    ["[data-availability-eyebrow]", "eyebrow"],
    ["[data-availability-preferences]", "preferences"],
    ["[data-availability-language-label]", "languageLabel"],
    ["[data-availability-status]", "status"],
    ["[data-availability-title]", "title"],
    ["[data-availability-body]", "body"],
    ["[data-availability-note-title]", "noteTitle"],
    ["[data-availability-note]", "note"],
    ["[data-availability-waiting]", "waiting"],
    ["[data-availability-footer]", "footer"]
  ];
  for (const [selector, key] of pairs) {
    const node = gate.querySelector(selector);
    if (node) node.textContent = copy[key];
  }
  const language = gate.querySelector("[data-availability-language]");
  if (language && language.value !== locale()) language.value = locale();
  const themeButton = gate.querySelector("[data-availability-theme]");
  if (themeButton) {
    const currentTheme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    themeButton.textContent = currentTheme === "dark" ? copy.lightTheme : copy.darkTheme;
    themeButton.setAttribute("aria-label", copy.themeLabel + ": " + themeButton.textContent);
    themeButton.setAttribute("aria-pressed", String(currentTheme === "dark"));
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
  gate.style.display = "grid";
  gate.style.pointerEvents = "auto";
  document.documentElement.dataset.serviceUnavailable = "true";
  renderCopy();
  requestAnimationFrame(() => { if (gate && !gate.hidden) gate.focus({ preventScroll: true }); });
}

function unlockBackground() {
  if (!gate || gate.hidden) return;
  gate.hidden = true;
  gate.style.display = "none";
  gate.style.pointerEvents = "none";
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
  const waiting = gate.querySelector("[data-availability-waiting]");
  const copy = COPY[locale()];
  if (waiting) waiting.textContent = copy.checking;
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
  if (waiting) waiting.textContent = copy.waiting;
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
    gate.querySelector("[data-availability-language]")?.addEventListener("change", async event => {
      const runtime = window.SouthstarLanguage;
      const next = String(event.currentTarget?.value || "");
      if (!runtime || typeof runtime.setLanguage !== "function" || !["pt-BR", "en-CA", "es-AR"].includes(next)) {
        renderCopy();
        return;
      }
      const applied = await runtime.setLanguage(next).catch(() => false);
      if (!applied) renderCopy();
    });
    gate.querySelector("[data-availability-theme]")?.addEventListener("click", async () => {
      const runtime = window.SouthstarLanguage;
      if (!runtime || typeof runtime.setTheme !== "function") return;
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      const applied = await runtime.setTheme(next).catch(() => false);
      if (!applied) renderCopy();
    });
    renderCopy();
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
