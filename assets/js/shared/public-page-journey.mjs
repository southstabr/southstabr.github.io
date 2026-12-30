const PAGE_SEQUENCE = new Map([
  ["/", "/privacy/"],
  ["/privacy", "/terms/"],
  ["/terms", "/register/"]
]);

const STORAGE_KEY = "southstabr.public-page-journey.v2";
const MIN_GESTURE_DURATION_MS = 200;
const MAX_GESTURE_DURATION_MS = 2000;
const MIN_MEANINGFUL_UPWARD_DELTA = 1.25;
const MIN_NORMALISED_VELOCITY = 0.12;
const MAX_NORMALISED_VELOCITY = 1.5;
const INTENT_SAMPLE_WINDOW_MS = 420;
const MAX_MOVEMENT_GAP_MS = 900;
const MAX_COUNTED_INTERVAL_MS = 150;
const MIN_PULL_DISTANCE_PX = 42;
const MAX_PULL_DISTANCE_PX = 76;
const EXIT_DURATION_MS = 480;
const NAVIGATION_WATCHDOG_MS = 6500;
const PREFLIGHT_TIMEOUT_MS = 6500;
const ARRIVAL_ANIMATION_MS = 900;

const root = document.documentElement;
const body = document.body;

function normalisePath(value) {
  let path = String(value || "/").split(/[?#]/, 1)[0];
  if (path.endsWith("/index.html")) path = path.slice(0, -10);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path || "/";
}

function navigationType() {
  return performance.getEntriesByType?.("navigation")?.[0]?.type || "";
}

const currentPath = normalisePath(location.pathname);
const nextPath = PAGE_SEQUENCE.get(currentPath);

if (nextPath) {
  let arrow = null;
  let arrowPath = null;
  let arrowHideTimer = 0;
  let gesture = null;
  let navigating = false;
  let pagehideObserved = false;
  let navigationTimer = 0;
  let watchdogTimer = 0;
  let arrivalTimer = 0;
  let preflightController = null;


  root.dataset.pageJourneyReady = "true";

  function prefersReducedMotion() {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  }

  function isAtDocumentEnd() {
    const scroller = document.scrollingElement || root;
    const viewportHeight = Math.max(1, window.innerHeight || scroller.clientHeight || 1);
    const footer = typeof document.querySelector === "function" ? document.querySelector("footer, .site-footer") : null;
    if (footer) {
      const bounds = footer.getBoundingClientRect();
      if (bounds.height > 0 && bounds.bottom <= viewportHeight + Math.max(24, Math.round(viewportHeight * 0.035))) return true;
      let ancestor = footer.parentElement;
      while (ancestor && ancestor !== document.documentElement) {
        const style = getComputedStyle(ancestor);
        if (/(auto|scroll|overlay)/.test(style.overflowY) && ancestor.scrollHeight > ancestor.clientHeight + 2 &&
            ancestor.scrollHeight - (ancestor.scrollTop + ancestor.clientHeight) <= Math.max(32, Math.round(ancestor.clientHeight * 0.035))) return true;
        ancestor = ancestor.parentElement;
      }
    }
    const main = typeof document.querySelector === "function" ? document.querySelector("main") : null;
    if (main && main.scrollHeight > main.clientHeight + 2) {
      const style = getComputedStyle(main);
      if (/(auto|scroll|overlay)/.test(style.overflowY) &&
          main.scrollHeight - (main.scrollTop + main.clientHeight) <= Math.max(32, Math.round(main.clientHeight * 0.035))) return true;
    }
    const scrollTop = Math.max(window.scrollY || 0, scroller.scrollTop || 0);
    const documentHeight = scroller.scrollHeight || 0;
    const layoutHeight = Math.max(1, scroller.clientHeight || viewportHeight);
    return documentHeight - (scrollTop + layoutHeight) <= Math.max(32, Math.round(layoutHeight * 0.035));
  }

  function isFormControl(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("input,textarea,select,option,[contenteditable='true'],[role='slider']"));
  }

  function journeyCopy() {
    const language = String(root.lang || "en-CA").toLowerCase();
    if (language.startsWith("pt")) return { title: "Próxima página", instruction: "Puxe para cima para continuar" };
    if (language.startsWith("es")) return { title: "Página siguiente", instruction: "Desliza hacia arriba para continuar" };
    return { title: "Next page", instruction: "Pull up to continue" };
  }

  function createArrow() {
    if (arrow) return;
    arrow = document.createElement("div");
    arrow.className = "journey-indicator";
    arrow.hidden = true;
    arrow.setAttribute("role", "progressbar");
    arrow.setAttribute("aria-valuemin", "0");
    arrow.setAttribute("aria-valuemax", "100");
    arrow.innerHTML = '<span class="journey-indicator__ring"><span class="journey-indicator__arrow" aria-hidden="true">↑</span></span><span class="journey-indicator__copy"><strong></strong><span></span></span>';
    body.append(arrow);
    arrowPath = arrow.querySelector(".journey-indicator__ring");
  }

  function renderProgress(progress) {
    createArrow();
    const value = Math.max(0, Math.min(1, progress));
    const percentage = Math.round(value * 100);
    const copy = journeyCopy();

    window.clearTimeout(arrowHideTimer);
    arrow.dataset.progress = value.toFixed(3);
    arrow.setAttribute("aria-valuenow", String(percentage));
    arrow.setAttribute("aria-label", copy.instruction + ": " + percentage + "%");
    arrow.style.setProperty("--journey-progress", (percentage * 3.6) + "deg");
    arrow.querySelector(".journey-indicator__copy strong").textContent = copy.title;
    arrow.querySelector(".journey-indicator__copy span").textContent = copy.instruction + " · " + percentage + "%";

    if (value <= 0) {
      arrow.classList.remove("is-visible", "is-complete");
      arrowHideTimer = window.setTimeout(() => {
        if (arrow && !arrow.classList.contains("is-visible")) arrow.hidden = true;
      }, 220);
      return;
    }

    arrow.hidden = false;
    arrow.classList.add("is-visible");
    arrow.classList.remove("is-complete");
  }

  function showBoundaryIndicator() {
    createArrow();
    const copy = journeyCopy();
    arrow.dataset.progress = "0";
    arrow.setAttribute("aria-valuenow", "0");
    arrow.setAttribute("aria-label", copy.instruction + ": pull to continue");
    arrow.style.setProperty("--journey-progress", "0deg");
    arrow.querySelector(".journey-indicator__copy strong").textContent = copy.title;
    arrow.querySelector(".journey-indicator__copy span").textContent = copy.instruction;
    window.clearTimeout(arrowHideTimer);
    arrow.hidden = false;
    arrow.classList.add("is-visible");
    arrow.classList.remove("is-complete");
  }

  function updateBoundaryIndicator() {
    if (navigating || gesture?.active) return;
    if (isAtDocumentEnd()) showBoundaryIndicator();
    else renderProgress(0);
  }

  function clearNavigationTimers() {
    window.clearTimeout(navigationTimer);
    window.clearTimeout(watchdogTimer);
    navigationTimer = 0;
    watchdogTimer = 0;
  }

  function showArrivalAnimation() {
    delete root.dataset.pageJourneyLeaving;
    body.removeAttribute("aria-busy");
    root.dataset.pageJourneyArrival = "true";
    window.clearTimeout(arrivalTimer);
    arrivalTimer = window.setTimeout(() => {
      delete root.dataset.pageJourneyArrival;
      arrivalTimer = 0;
    }, ARRIVAL_ANIMATION_MS);
  }

  function cancelGesture() {
    gesture = null;
    if (!navigating) updateBoundaryIndicator();
  }

  function restoreCurrentPage({ animate = true } = {}) {
    clearNavigationTimers();
    if (preflightController) {
      preflightController.abort();
      preflightController = null;
    }
    navigating = false;
    pagehideObserved = false;
    gesture = null;
    window.__southstabrEarlyJourney?.cancel?.();
    delete root.dataset.pageJourneyLeaving;
    body.removeAttribute("aria-busy");

    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}

    updateBoundaryIndicator();
    if (animate) showArrivalAnimation();
  }

  async function navigateForward() {
    if (navigating || !nextPath) return;

    navigating = true;
    pagehideObserved = false;
    gesture = null;
    window.__southstabrEarlyJourney?.cancel?.();
    renderProgress(1);
    arrow.classList.add("is-complete");
    body.setAttribute("aria-busy", "true");

    // Verify the next public document before moving the current screen away.
    // A failed or offline destination therefore leaves the current page usable.
    const controller = new AbortController();
    preflightController = controller;
    const preflightTimer = window.setTimeout(() => controller.abort(), PREFLIGHT_TIMEOUT_MS);

    try {
      const response = await fetch(nextPath, {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
        headers: { Accept: "text/html" },
        signal: controller.signal
      });
      const destinationUrl = new URL(response.url || nextPath, location.href);
      const contentType = response.headers.get("content-type") || "";

      const destinationMarkup = await response.text();
      if (
        response.status !== 200 ||
        destinationUrl.origin !== location.origin ||
        normalisePath(destinationUrl.pathname) !== normalisePath(nextPath) ||
        !/text\/html/i.test(contentType) ||
        !/<html\b/i.test(destinationMarkup.slice(0, 4096))
      ) {
        throw new Error("The next public page did not return a valid HTML document.");
      }
    } catch {
      if (!pagehideObserved) restoreCurrentPage({ animate: true });
      return;
    } finally {
      window.clearTimeout(preflightTimer);
      if (preflightController === controller) preflightController = null;
    }

    if (pagehideObserved) return;

    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        from: currentPath,
        to: normalisePath(nextPath),
        at: Date.now()
      }));
    } catch {}

    root.dataset.pageJourneyLeaving = "true";

    navigationTimer = window.setTimeout(() => {
      navigationTimer = 0;

      try {
        location.assign(nextPath);
        watchdogTimer = window.setTimeout(() => {
          if (
            navigating &&
            !pagehideObserved &&
            normalisePath(location.pathname) === currentPath
          ) {
            restoreCurrentPage({ animate: true });
          }
        }, NAVIGATION_WATCHDOG_MS);
      } catch {
        restoreCurrentPage({ animate: true });
      }
    }, prefersReducedMotion() ? 0 : EXIT_DURATION_MS);
  }
  // Populate the accessibility guidance before the first gesture while keeping the indicator hidden.
  renderProgress(0);

  // The head bootstrap may have captured a fast first-load flick before this
  // module was downloaded and executed. Consume that intent once the journey
  // handlers and destination preflight are ready.
  function consumeEarlyJourneyIntent() {
    if (!window.__southstabrEarlyJourneyReady || navigating) return;
    const earlyState = window.__southstabrEarlyJourney;
    if (earlyState?.expiresAt && performance.now() > earlyState.expiresAt) {
      window.__southstabrEarlyJourneyReady = false;
      return;
    }
    if (!isAtDocumentEnd()) return;
    window.__southstabrEarlyJourneyReady = false;
    renderProgress(1);
    navigateForward();
  }
  window.addEventListener("southstabr:early-journey-ready", consumeEarlyJourneyIntent);
  window.addEventListener("scroll", consumeEarlyJourneyIntent, { capture: true, passive: true });
  consumeEarlyJourneyIntent();

  // Deliberate upward pulls from the page boundary move to the next public page.
  // No rapid-attempt counter or velocity-based accidental-swipe guard is used.
  function pullThreshold() {
    const viewport = Math.max(1, window.visualViewport?.height || window.innerHeight || 1);
    return Math.max(MIN_PULL_DISTANCE_PX, Math.min(MAX_PULL_DISTANCE_PX, viewport * 0.085));
  }

  document.addEventListener("touchstart", event => {
    if (navigating || event.touches?.length !== 1 || isFormControl(event.target)) return;
    if (!isAtDocumentEnd()) {
      gesture = null;
      return;
    }
    const touch = event.touches[0];
    gesture = { active: true, lastX: touch.clientX, lastY: touch.clientY, upwardDistance: 0 };
    showBoundaryIndicator();
  }, { capture: true, passive: true });

  document.addEventListener("touchmove", event => {
    if (!gesture?.active || navigating) return;
    if (event.touches?.length !== 1) {
      cancelGesture();
      return;
    }
    const touch = event.touches[0];
    const deltaX = touch.clientX - gesture.lastX;
    const deltaY = touch.clientY - gesture.lastY;
    gesture.lastX = touch.clientX;
    gesture.lastY = touch.clientY;
    if (Math.abs(deltaX) > Math.abs(deltaY) * 1.35 + 8 || deltaY > 2.5) {
      cancelGesture();
      return;
    }
    if (deltaY >= -0.6) return;
    if (!isAtDocumentEnd()) {
      cancelGesture();
      return;
    }
    if (event.cancelable) event.preventDefault();
    gesture.upwardDistance += -deltaY;
    const progress = Math.min(1, gesture.upwardDistance / pullThreshold());
    renderProgress(progress);
    if (progress >= 1) navigateForward();
  }, { capture: true, passive: false });

  function finishGesture() {
    if (!gesture?.active) return;
    const shouldNavigate = gesture.upwardDistance >= pullThreshold() && isAtDocumentEnd();
    gesture = null;
    if (shouldNavigate) {
      renderProgress(1);
      navigateForward();
    } else {
      updateBoundaryIndicator();
    }
  }
  document.addEventListener("touchend", finishGesture, { capture: true, passive: true });
  document.addEventListener("touchcancel", () => {
    cancelGesture();
    window.__southstabrEarlyJourney?.cancel?.();
  }, { capture: true, passive: true });

  window.addEventListener("scroll", updateBoundaryIndicator, { capture: true, passive: true });
  window.addEventListener("resize", updateBoundaryIndicator, { passive: true });
  window.requestAnimationFrame(updateBoundaryIndicator);

  function cancelPendingInteraction() {
    if (gesture) cancelGesture();
    window.__southstabrEarlyJourney?.cancel?.();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelPendingInteraction();
  }, { capture: true });
  window.addEventListener("blur", cancelPendingInteraction, { capture: true });

  window.addEventListener("pagehide", () => {
    pagehideObserved = true;
    window.__southstabrEarlyJourney?.cancel?.();
    window.clearTimeout(watchdogTimer);
    watchdogTimer = 0;
    if (preflightController) {
      preflightController.abort();
      preflightController = null;
    }
    if (!navigating) cancelGesture();
  }, { capture: true });

  window.addEventListener("pageshow", event => {
    if (event.persisted || navigationType() === "back_forward") {
      restoreCurrentPage({ animate: true });
    }
  }, { capture: true });

  // The regular controller is now installed. The head bootstrap remains
  // active only for a touch that began before this point.
  window.__southstabrJourneyModuleReady = true;

  // A successful forward transition leaves a short-lived handoff record.
  // The destination consumes it once and animates its entire interface upward
  // from below with a simultaneous fade-in.
  let arrivedFromJourney = false;
  try {
    const handoffRaw = sessionStorage.getItem(STORAGE_KEY);
    if (handoffRaw) {
      sessionStorage.removeItem(STORAGE_KEY);
      const handoff = JSON.parse(handoffRaw);
      const handoffAge = Date.now() - Number(handoff?.at);
      if (
        handoff &&
        normalisePath(handoff.to) === currentPath &&
        PAGE_SEQUENCE.get(normalisePath(handoff.from)) === currentPath &&
        Number.isFinite(handoffAge) &&
        handoffAge >= 0 &&
        handoffAge < 15000
      ) {
        arrivedFromJourney = true;
      }
    }
  } catch {}

  if (arrivedFromJourney || root.dataset.pageJourneyArrival === "true" || navigationType() === "back_forward") {
    showArrivalAnimation();
  }
}
