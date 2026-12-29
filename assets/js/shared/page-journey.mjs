import { coreRequest, clearCoreIdentitySnapshot } from "./core-api.js?v=southstabr-session-routing-v7";
import { resolvePostPolicyDestination } from "./auth-routing.js?v=southstabr-session-routing-v7";

const sequence = new Map([["/", "/terms/"], ["/terms", "/privacy/"], ["/privacy", "/register/"]]);
const markerKey = "southstabr.page-journey.v1";
const root = document.documentElement;
const body = document.body;

function normalise(value) {
  let path = String(value || "/").split(/[?#]/, 1)[0];
  if (path.endsWith("/index.html")) path = path.slice(0, -10);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path || "/";
}

const current = normalise(location.pathname);
const next = sequence.get(current);
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
const phone = () => root.dataset.deviceClass === "handheld" ||
  window.matchMedia?.("(max-width:760px) and (pointer:coarse) and (orientation:portrait)")?.matches === true;
const navigationType = () => performance.getEntriesByType?.("navigation")?.[0]?.type || "";

const copy = () => {
  const language = String(root.lang || "en-CA").toLowerCase();
  if (language.startsWith("pt")) return {
    navLabel: "Continue pela Southstabr",
    next: current === "/" ? "Continuar para os Termos" : current === "/terms" ? "Continuar para a Privacidade" : "Continuar para sua conta",
    checking: "Verificando sua sessão…",
    unavailable: "Não foi possível verificar sua sessão. A página continua disponível. Verifique sua conexão e tente novamente.",
    failed: "Não foi possível abrir a próxima página. Você continua nesta página; tente novamente."
  };
  if (language.startsWith("es")) return {
    navLabel: "Continuar por Southstabr",
    next: current === "/" ? "Continuar a los Términos" : current === "/terms" ? "Continuar a la Privacidad" : "Continuar a tu cuenta",
    checking: "Verificando tu sesión…",
    unavailable: "No pudimos verificar tu sesión. Esta página sigue disponible. Comprueba tu conexión e inténtalo de nuevo.",
    failed: "No pudimos abrir la página siguiente. Sigues aquí; inténtalo de nuevo."
  };
  return {
    navLabel: "Continue through Southstabr",
    next: current === "/" ? "Continue to Terms" : current === "/terms" ? "Continue to Privacy" : "Continue to your account",
    checking: "Checking your session…",
    unavailable: "We couldn't verify your session. This page is still available. Check your connection and try again.",
    failed: "The next page could not be opened. You're still here; try again."
  };
};

let revealCleanupTimer = 0;
let hideTimer = 0;
let navigationTimer = 0;
let navigationWatchdog = 0;
let progressFrame = 0;
let indicator = null;
let indicatorCopy = null;
let indicatorArrow = null;
let continueLink = null;
let continueActions = null;
let statusMessage = null;
let statusKey = "";
let tracking = false;
let navigating = false;
let navigationToken = 0;
let left = false;
let startY = 0;
let pullStartedAt = 0;
let progress = 0;

function scheduleRevealCleanup() {
  clearTimeout(revealCleanupTimer);
  revealCleanupTimer = setTimeout(() => {
    delete root.dataset.journeyRestoring;
    delete root.dataset.journeyArrival;
  }, reducedMotion() ? 0 : 700);
}

function clearMarker() {
  try {
    const marker = JSON.parse(sessionStorage.getItem(markerKey) || "null");
    if (marker?.from === current) sessionStorage.removeItem(markerKey);
  } catch {}
}

function setStatus(key = "") {
  statusKey = key;
  if (!statusMessage) return;
  statusMessage.textContent = key ? (copy()[key] || "") : "";
  statusMessage.hidden = !key;
}

function ensureIndicator() {
  if (indicator) return;
  indicator = document.createElement("div");
  indicator.className = "journey-indicator";
  indicator.hidden = true;
  indicator.setAttribute("role", "progressbar");
  indicator.setAttribute("aria-valuemin", "0");
  indicator.setAttribute("aria-valuemax", "100");
  indicator.setAttribute("aria-live", "polite");
  indicator.innerHTML = '<span class="journey-indicator__ring"><span class="journey-indicator__arrow" aria-hidden="true">↑</span></span><span class="journey-indicator__copy"><strong>Next page</strong><span>Pull to continue · 0%</span></span>';
  body.append(indicator);
  indicatorCopy = indicator.querySelector(".journey-indicator__copy span");
  indicatorArrow = indicator.querySelector(".journey-indicator__arrow");
  if(!continueActions){
    continueActions=document.createElement("nav");
    continueActions.className="journey-actions";
    continueActions.setAttribute("aria-label",copy().navLabel);
    continueActions.hidden=true;
    continueLink=document.createElement("button");
    continueLink.type="button";
    continueLink.className="journey-next-link";
    continueLink.textContent=copy().next;
    continueLink.addEventListener("click",event=>{
      event.preventDefault();
      if(continueLink.getAttribute("aria-disabled")==="true"||navigating)return;
      void navigate();
    });
    statusMessage=document.createElement("p");
    statusMessage.className="journey-status";
    statusMessage.id="journey-status";
    statusMessage.hidden=true;
    continueLink.setAttribute("aria-describedby",statusMessage.id);
    continueActions.append(continueLink,statusMessage);
    const footer=document.querySelector(".site-footer");
    (footer||body).append(continueActions);
  }
}

function showProgress() {
  ensureIndicator();
  clearTimeout(hideTimer);
  indicator.hidden = false;
  indicator.classList.remove("is-failed");
  indicator.classList.add("is-visible");
  const percent = Math.min(100, Math.round(progress));
  indicator.style.setProperty("--journey-progress", percent * 3.6 + "deg");
  indicator.setAttribute("aria-valuenow", String(percent));
  indicator.setAttribute("aria-label", "Continue to the next Southstabr page: " + percent + " percent");
  const heading = indicator.querySelector(".journey-indicator__copy strong");
  if (heading) heading.textContent = "Next page";
  if (indicatorArrow) indicatorArrow.textContent = "↑";
  if (indicatorCopy) indicatorCopy.textContent = "Pull to continue · " + percent + "%";
}

function hideIndicator(delay = 1200) {
  if (!indicator) return;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    indicator.classList.remove("is-visible");
    setTimeout(() => {
      if (indicator && !indicator.classList.contains("is-visible")) indicator.hidden = true;
    }, 220);
  }, delay);
}

function stopProgress() {
  if (progressFrame) cancelAnimationFrame(progressFrame);
  progressFrame = 0;
}

function resetPull() {
  pullStartedAt = 0;
  progress = 0;
  stopProgress();
  if (indicator) {
    indicator.style.setProperty("--journey-progress", "0deg");
    indicator.setAttribute("aria-valuenow", "0");
    indicator.classList.remove("is-failed");
    if (indicatorArrow) indicatorArrow.textContent = "↑";
    if (indicatorCopy) indicatorCopy.textContent = "Pull to continue · 0%";
  }
}

function restoreContent({ failed = false, forceAnimation = false } = {}) {
  navigationToken += 1;
  const wasLeaving = root.dataset.journeyLeaving === "true" || navigating || left;
  clearTimeout(navigationTimer);
  clearTimeout(navigationWatchdog);
  stopProgress();
  tracking = false;
  navigating = false;
  left = false;
  clearMarker();
  delete root.dataset.journeyLeaving;
  delete root.dataset.journeyResolving;
  body.removeAttribute("aria-busy");
  if (continueLink) {
    continueLink.removeAttribute("aria-disabled");
    continueLink.textContent = copy().next;
  }
  updateContinueControl();
  delete root.dataset.journeyArrival;
  delete root.dataset.journeyRestoring;
  if (wasLeaving || forceAnimation) root.dataset.journeyRestoring = "true";
  scheduleRevealCleanup();
  resetPull();
  if (failed) {
    setStatus("failed");
    ensureIndicator();
    indicator.hidden = false;
    indicator.classList.remove("is-visible");
    indicator.classList.add("is-failed");
    indicator.style.setProperty("--journey-progress", "0deg");
    if (indicatorArrow) indicatorArrow.textContent = "↻";
    const heading = indicator.querySelector(".journey-indicator__copy strong");
    if (heading) heading.textContent = "Page not opened";
    if (indicatorCopy) indicatorCopy.textContent = copy().failed;
    requestAnimationFrame(() => indicator?.classList.add("is-visible"));
    hideIndicator(2600);
  } else if (indicator) {
    indicator.classList.remove("is-visible", "is-failed");
    indicator.hidden = true;
  }
}

function isAtDocumentEnd() {
  const scroller = document.scrollingElement || root;
  const scrollTop = Math.max(window.scrollY || 0, scroller.scrollTop || 0);
  const viewportHeight = Math.max(window.innerHeight || 0, window.visualViewport?.height || 0);
  const scrollHeight = Math.max(scroller.scrollHeight, root.scrollHeight, body.scrollHeight);
  return scrollHeight - (scrollTop + viewportHeight) <= Math.max(48, Math.round(viewportHeight * 0.04));
}

function markPageHidden() {
  if (!navigating) return;
  left = true;
  clearTimeout(navigationTimer);
  clearTimeout(navigationWatchdog);
}

function setResolving(active) {
  if (!continueLink) return;
  if (active) {
    continueLink.setAttribute("aria-disabled", "true");
    continueLink.textContent = copy().checking;
  } else {
    continueLink.removeAttribute("aria-disabled");
    continueLink.textContent = copy().next;
  }
}

async function navigate() {
  if (!next || navigating) return;
  navigating = true;
  const token = ++navigationToken;
  tracking = false;
  stopProgress();
  clearTimeout(hideTimer);
  setStatus("");
  body.setAttribute("aria-busy", "true");
  root.dataset.journeyResolving = "true";
  setResolving(true);

  let destination = next;
  if (current === "/privacy") {
    let resolution;
    try {
      clearCoreIdentitySnapshot();
      resolution = await resolvePostPolicyDestination(coreRequest);
    } catch {
      resolution = { state: "unavailable", destination: null };
    }
    if (token !== navigationToken || left) return;
    if (!resolution?.destination) {
      restoreContent();
      setStatus("unavailable");
      return;
    }
    destination = resolution.destination;
    root.dataset.journeyAuthState = resolution.state;
  }

  if (token !== navigationToken || left) return;
  try {
    sessionStorage.setItem(markerKey, JSON.stringify({ from: current, to: destination, at: Date.now() }));
  } catch {}
  delete root.dataset.journeyResolving;
  root.dataset.journeyLeaving = "true";
  if (indicator) {
    indicator.classList.remove("is-visible");
    indicator.hidden = true;
  }
  if(continueActions)continueActions.hidden=true;
  navigationTimer = setTimeout(() => {
    if (token !== navigationToken || left || normalise(location.pathname) !== current) return;
    try { location.assign(destination); }
    catch { restoreContent({ failed: true }); }
  }, reducedMotion() ? 0 : 420);
  navigationWatchdog = setTimeout(() => {
    if (!left && normalise(location.pathname) === current && root.dataset.journeyLeaving === "true") {
      restoreContent({ failed: true });
    }
  }, reducedMotion() ? 1600 : 2400);
}

function updateProgress(now) {
  if (!tracking || !pullStartedAt || navigating) return;
  progress = Math.min(100, (now - pullStartedAt) / 1500 * 100);
  showProgress();
  if (progress >= 100) {
    void navigate();
    return;
  }
  progressFrame = requestAnimationFrame(updateProgress);
}

function updateContinueControl(){
  if(!continueActions||!continueLink)return;
  const visible=Boolean(next)&&isAtDocumentEnd()&&!navigating;
  continueActions.hidden=!visible;
  if(visible)continueLink.textContent=copy().next;
}
function installContinueControl(){
  if(!next)return;
  ensureIndicator();
  updateContinueControl();
  window.addEventListener("scroll",updateContinueControl,{passive:true});
  window.addEventListener("resize",updateContinueControl);
}

if (root.dataset.journeyRestoring === "true" || root.dataset.journeyArrival === "true") scheduleRevealCleanup();

installContinueControl();

document.addEventListener("touchstart", event => {
  if (!next || navigating || event.touches?.length !== 1 || !phone() || !isAtDocumentEnd()) return;
  const scroller = document.scrollingElement || document.documentElement;
  const scrollTop = Math.max(window.scrollY || 0, scroller.scrollTop || 0);
  const viewportHeight = Math.max(window.innerHeight || 0, window.visualViewport?.height || 0);
  const scrollHeight = Math.max(scroller.scrollHeight, root.scrollHeight, body.scrollHeight);
  const gap = scrollHeight - (scrollTop + viewportHeight);
  if (gap > Math.max(48, Math.round(viewportHeight * 0.04))) return;
  clearTimeout(hideTimer);
  resetPull();
  startY = event.touches[0].clientY;
  tracking = true;
}, { capture: true, passive: true });

document.addEventListener("touchmove", event => {
  if (!tracking || navigating) return;
  if (event.touches?.length !== 1 || !isAtDocumentEnd()) {
    tracking = false;
    resetPull();
    hideIndicator();
    return;
  }
  const distance = startY - event.touches[0].clientY;
  if (distance < 14) {
    if (pullStartedAt) {
      resetPull();
      hideIndicator();
    }
    return;
  }
  if (event.cancelable) event.preventDefault();
  if (!pullStartedAt) {
    pullStartedAt = performance.now();
    progress = 0;
    showProgress();
    progressFrame = requestAnimationFrame(updateProgress);
  }
}, { capture: true, passive: false });

function endPull() {
  if (!tracking) return;
  tracking = false;
  stopProgress();
  if (indicator) hideIndicator();
}
document.addEventListener("touchend", endPull, { capture: true, passive: true });
document.addEventListener("touchcancel", endPull, { capture: true, passive: true });

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && tracking) {
    tracking = false;
    resetPull();
    hideIndicator();
  }
});
window.addEventListener("pagehide", markPageHidden, { capture: true });
window.addEventListener("pageshow", event => {
  const cameFromHistory = event?.persisted === true || navigationType() === "back_forward";
  if (left || root.dataset.journeyLeaving === "true" || cameFromHistory) {
    restoreContent({ forceAnimation: cameFromHistory });
  } else if (body.hasAttribute("aria-busy")) {
    body.removeAttribute("aria-busy");
  }
}, { capture: true });
window.addEventListener("popstate", () => {
  if (root.dataset.journeyLeaving === "true" || body.hasAttribute("aria-busy")) restoreContent({ forceAnimation: true });
});
window.addEventListener("focus", () => {
  if (document.visibilityState === "visible" && navigating && !left) {
    navigationWatchdog = setTimeout(() => {
      if (!left && root.dataset.journeyLeaving === "true" && normalise(location.pathname) === current) {
        restoreContent({ failed: true });
      }
    }, 900);
  }
});
if (navigationType() === "back_forward") restoreContent({ forceAnimation: true });
window.addEventListener("southstar:languagechange", () => {
  if (continueLink && !navigating) continueLink.textContent = copy().next;
  if (continueActions) continueActions.setAttribute("aria-label",copy().navLabel);
  updateContinueControl();
  if (statusKey) setStatus(statusKey);
});
