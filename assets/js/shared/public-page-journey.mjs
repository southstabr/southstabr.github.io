const PAGE_SEQUENCE = new Map([
  ["/", "/privacy/"],
  ["/privacy", "/terms/"],
  ["/terms", "/register/"]
]);

const STORAGE_KEY = "southstabr.public-page-journey.v2";
const HOME_PULL_MIN_DISTANCE_PX = 72;
const HOME_PULL_MAX_DISTANCE_PX = 96;
const LEGAL_PULL_MIN_DISTANCE_PX = 118;
const LEGAL_PULL_MAX_DISTANCE_PX = 152;
const EXIT_DURATION_MS = 560;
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
    const viewportHeight = Math.max(1, window.visualViewport?.height || window.innerHeight || root.clientHeight || 1);
    const tolerance = Math.max(48, Math.round(viewportHeight * 0.055));
    const scroller = document.scrollingElement || root;
    const footer = document.querySelector(".site-footer") ||
      document.querySelector("body.legal-page > footer") ||
      document.querySelector("footer:not(.tv-footer)");

    const isScrollable = element => {
      if (!element || typeof getComputedStyle !== "function") return false;
      const style = getComputedStyle(element);
      return /(auto|scroll|overlay)/i.test(style.overflowY || "") &&
        element.scrollHeight > element.clientHeight + 2;
    };
    const isNearEnd = element =>
      element.scrollHeight - (element.scrollTop + element.clientHeight) <= tolerance;

    if (footer) {
      const bounds = footer.getBoundingClientRect();
      const rendered = typeof footer.getClientRects !== "function" || footer.getClientRects().length > 0;
      if (rendered && bounds.height > 0 && bounds.bottom <= viewportHeight + tolerance &&
          bounds.bottom >= -tolerance) return true;

      let ancestor = footer.parentElement;
      while (ancestor && ancestor !== document.body && ancestor !== root) {
        if (isScrollable(ancestor) && isNearEnd(ancestor)) return true;
        ancestor = ancestor.parentElement;
      }
    }

    const main = document.querySelector("main");
    if (isScrollable(main) && isNearEnd(main)) return true;

    const scrollTop = Math.max(
      window.scrollY || 0,
      scroller.scrollTop || 0,
      root.scrollTop || 0,
      body.scrollTop || 0
    );
    const documentHeight = Math.max(
      scroller.scrollHeight || 0,
      root.scrollHeight || 0,
      body.scrollHeight || 0
    );
    const layoutHeight = Math.max(1, window.innerHeight || scroller.clientHeight || viewportHeight);
    return documentHeight - (scrollTop + layoutHeight) <= tolerance;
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
    arrowPath.style.setProperty("--journey-progress", (percentage * 3.6) + "deg");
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
    arrowPath.style.setProperty("--journey-progress", "0deg");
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
    if (currentPath === "/") {
      return Math.max(HOME_PULL_MIN_DISTANCE_PX, Math.min(HOME_PULL_MAX_DISTANCE_PX, viewport * 0.11));
    }
    return Math.max(LEGAL_PULL_MIN_DISTANCE_PX, Math.min(LEGAL_PULL_MAX_DISTANCE_PX, viewport * 0.16));
  }

  document.addEventListener("touchstart", event => {
    if (navigating || event.touches?.length !== 1 || isFormControl(event.target)) return;
    if (!isAtDocumentEnd()) {
      gesture = null;
      return;
    }
    const touch = event.touches[0];
    gesture = { active: true, lastX: touch.clientX, lastY: touch.clientY, upwardDistance: 0, threshold: pullThreshold(), upwardStartedAt: 0 };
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
    if (!gesture.upwardStartedAt) gesture.upwardStartedAt = performance.now();
    if (!isAtDocumentEnd()) {
      cancelGesture();
      return;
    }
    if (event.cancelable) event.preventDefault();
    gesture.upwardDistance += -deltaY;
    const progress = Math.min(1, gesture.upwardDistance / gesture.threshold);
    renderProgress(progress);
    // Reaching 100% arms the gesture. Navigation waits until the finger is released.
  }, { capture: true, passive: false });

  function finishGesture() {
    if (!gesture?.active) return;
    const pullDuration = gesture.upwardStartedAt ? performance.now() - gesture.upwardStartedAt : 0;
    const shouldNavigate = gesture.upwardDistance >= gesture.threshold && pullDuration >= 400 && isAtDocumentEnd();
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
  document.addEventListener("scroll", updateBoundaryIndicator, { capture: true, passive: true });
  document.addEventListener("scrollend", updateBoundaryIndicator, { capture: true, passive: true });
  window.addEventListener("resize", updateBoundaryIndicator, { passive: true });
  window.visualViewport?.addEventListener("resize", updateBoundaryIndicator, { passive: true });
  window.addEventListener("load", updateBoundaryIndicator, { once: true });
  window.requestAnimationFrame(() => {
    updateBoundaryIndicator();
    window.requestAnimationFrame(updateBoundaryIndicator);
  });
  document.fonts?.ready?.then(updateBoundaryIndicator).catch(() => {});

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
