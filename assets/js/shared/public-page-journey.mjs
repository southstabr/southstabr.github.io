const PAGE_SEQUENCE = new Map([
  ["/", "/privacy/"],
  ["/privacy", "/terms/"],
  ["/terms", "/register/"]
]);

const STORAGE_KEY = "southstabr.public-page-journey.v2";
const MIN_GESTURE_DURATION_MS = 500;
const MAX_GESTURE_DURATION_MS = 2000;
const MIN_MEANINGFUL_UPWARD_DELTA = 1.25;
const MIN_GESTURE_VELOCITY = 0.05;
const MAX_GESTURE_VELOCITY = 0.9;
const MAX_MOVEMENT_GAP_MS = 150;
const MAX_COUNTED_INTERVAL_MS = MAX_MOVEMENT_GAP_MS;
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
    const scrollTop = Math.max(window.scrollY || 0, scroller.scrollTop || 0);
    const viewportHeight = Math.max(1, window.innerHeight || window.visualViewport?.height || 1);
    const documentHeight = Math.max(
      scroller.scrollHeight || 0,
      root.scrollHeight || 0,
      body.scrollHeight || 0
    );
    return documentHeight - (scrollTop + viewportHeight) <= Math.max(32, Math.round(viewportHeight * 0.035));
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
    if (!navigating) renderProgress(0);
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
    delete root.dataset.pageJourneyLeaving;
    body.removeAttribute("aria-busy");

    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}

    renderProgress(0);
    if (animate) showArrivalAnimation();
  }

  async function navigateForward() {
    if (navigating || !nextPath) return;

    navigating = true;
    pagehideObserved = false;
    gesture = null;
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

      if (
        response.status !== 200 ||
        destinationUrl.origin !== location.origin ||
        normalisePath(destinationUrl.pathname) !== normalisePath(nextPath) ||
        (contentType && !/text\/html/i.test(contentType))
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
  createArrow();

  // Footer links are valid gesture surfaces. A vertical drag cancels their click
  // naturally through preventDefault(), while a tap with no drag remains a link.
  document.addEventListener("touchstart", event => {
    if (navigating || gesture || event.touches?.length !== 1 || isFormControl(event.target)) return;

    const touch = event.touches[0];
    gesture = {
      active: false,
      lastX: touch.clientX,
      lastY: touch.clientY,
      lastMovementAt: performance.now(),
      activeMovementMs: 0,
      upwardDistance: 0,
      smoothedVelocity: 0,
      durationMs: MAX_GESTURE_DURATION_MS
    };
  }, { capture: true, passive: true });

  document.addEventListener("touchmove", event => {
    if (!gesture || navigating) return;

    if (event.touches?.length !== 1) {
      cancelGesture();
      return;
    }

    const touch = event.touches[0];
    const deltaX = touch.clientX - gesture.lastX;
    const deltaY = touch.clientY - gesture.lastY;
    const now = performance.now();
    const interval = now - gesture.lastMovementAt;

    if (Math.abs(deltaX) > Math.abs(deltaY) * 1.45 + 10 || deltaY > 2.5) {
      cancelGesture();
      return;
    }

    gesture.lastX = touch.clientX;
    gesture.lastY = touch.clientY;
    gesture.lastMovementAt = now;

    // Track the whole touch sequence, including a fast scroll that reaches
    // the document end. The journey only activates when the user keeps
    // moving upward after reaching that boundary.
    if (!gesture.active) {
      if (!isAtDocumentEnd() || deltaY > -MIN_MEANINGFUL_UPWARD_DELTA) return;
      gesture.active = true;
    }

    if (event.cancelable) event.preventDefault();

    // Ignore tiny finger tremors and stale intervals. Only deliberate,
    // continuous upward movement contributes to progress.
    if (
      deltaY <= -MIN_MEANINGFUL_UPWARD_DELTA &&
      interval > 0 &&
      interval <= MAX_MOVEMENT_GAP_MS
    ) {
      const velocity = Math.abs(deltaY) / Math.max(8, interval);
      const blend = gesture.smoothedVelocity === 0 ? 1 : 0.32;
      gesture.smoothedVelocity += (velocity - gesture.smoothedVelocity) * blend;

      const velocityRange = Math.max(
        0,
        Math.min(
          1,
          (gesture.smoothedVelocity - MIN_GESTURE_VELOCITY) /
            (MAX_GESTURE_VELOCITY - MIN_GESTURE_VELOCITY)
        )
      );

      // Slow, careful movement keeps the full two-second rhythm. A sustained
      // fast swipe progressively shortens the required active movement time,
      // down to half a second. The value is smoothed to avoid sudden jumps.
      const targetDuration =
        MAX_GESTURE_DURATION_MS -
        velocityRange * (MAX_GESTURE_DURATION_MS - MIN_GESTURE_DURATION_MS);
      gesture.durationMs += (targetDuration - gesture.durationMs) * 0.45;
      gesture.activeMovementMs += Math.min(interval, MAX_COUNTED_INTERVAL_MS);
      gesture.upwardDistance += -deltaY;
    }

    const progress = gesture.upwardDistance > 0
      ? Math.max(0.008, Math.min(1, gesture.activeMovementMs / gesture.durationMs))
      : 0;
    renderProgress(progress);

    // Navigation starts on the same movement event that fills the ring.
    if (progress >= 1) navigateForward();
  }, { capture: true, passive: false });
  function finishGesture() {
    if (!gesture) return;
    cancelGesture();
  }

  document.addEventListener("touchend", finishGesture, { capture: true, passive: true });
  document.addEventListener("touchcancel", finishGesture, { capture: true, passive: true });

  window.addEventListener("pagehide", () => {
    pagehideObserved = true;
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

  // A successful forward transition leaves a short-lived handoff record.
  // The destination consumes it once and animates its entire interface upward
  // from below with a simultaneous fade-in.
  let arrivedFromJourney = false;
  try {
    const handoff = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (
      handoff &&
      normalisePath(handoff.to) === currentPath &&
      PAGE_SEQUENCE.get(normalisePath(handoff.from)) === currentPath &&
      Date.now() - Number(handoff.at) < 15000
    ) {
      sessionStorage.removeItem(STORAGE_KEY);
      arrivedFromJourney = true;
    }
  } catch {}

  if (arrivedFromJourney || root.dataset.pageJourneyArrival === "true" || navigationType() === "back_forward") {
    showArrivalAnimation();
  }
}
