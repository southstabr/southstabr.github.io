const PAGE_SEQUENCE = new Map([
  ["/", "/privacy/"],
  ["/privacy", "/terms/"],
  ["/terms", "/register/"]
]);

const STORAGE_KEY = "southstabr.public-page-journey.v1";
const UPWARD_GESTURE_DURATION_MS = 2000;
const MIN_UPWARD_DISTANCE_PX = 170;
const MAX_MOVEMENT_GAP_MS = 135;
const MAX_COUNTED_INTERVAL_MS = 85;
const EXIT_DURATION_MS = 480;

const root = document.documentElement;
const body = document.body;

function normalisePath(value) {
  let path = String(value || "/").split(/[?#]/, 1)[0];
  if (path.endsWith("/index.html")) path = path.slice(0, -10);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path || "/";
}

const currentPath = normalisePath(location.pathname);
const nextPath = PAGE_SEQUENCE.get(currentPath);

if (nextPath) {
  let arrow = null;
  let arrowPath = null;
  let arrowPathLength = 0;
  let gesture = null;
  let navigating = false;
  let navigationTimer = 0;

  root.dataset.pageJourneyReady = "true";

  function prefersReducedMotion() {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  }

  function isAtDocumentEnd() {
    const scroller = document.scrollingElement || root;
    const scrollTop = Math.max(window.scrollY || 0, scroller.scrollTop || 0);
    const viewportHeight = Math.max(window.innerHeight || 0, window.visualViewport?.height || 0);
    const scrollHeight = Math.max(scroller.scrollHeight, root.scrollHeight, body.scrollHeight);
    return scrollHeight - (scrollTop + viewportHeight) <= Math.max(20, Math.round(viewportHeight * 0.025));
  }

  function isInteractiveTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("a,button,input,textarea,select,summary,[role='button'],[contenteditable='true']"));
  }

  function createArrow() {
    if (arrow) return;
    arrow = document.createElement("div");
    arrow.className = "public-journey-arrow";
    arrow.hidden = true;
    arrow.setAttribute("aria-hidden", "true");
    arrow.innerHTML = '<svg viewBox="0 0 64 100" focusable="false" aria-hidden="true"><path d="M32 90V17 M10 39L32 17L54 39"></path></svg>';
    body.append(arrow);
    arrowPath = arrow.querySelector("path");
    try {
      arrowPathLength = arrowPath.getTotalLength();
      arrowPath.style.strokeDasharray = String(arrowPathLength);
      arrowPath.style.strokeDashoffset = String(arrowPathLength);
    } catch {
      arrowPathLength = 136;
      arrowPath.style.strokeDasharray = String(arrowPathLength);
      arrowPath.style.strokeDashoffset = String(arrowPathLength);
    }
  }

  function renderProgress(progress) {
    createArrow();
    const value = Math.max(0, Math.min(1, progress));
    if (value <= 0) {
      arrow.classList.remove("is-visible", "is-complete");
      arrow.hidden = true;
      arrow.dataset.progress = "0";
      arrow.style.transform = "translate(-50%, 28px) scale(.94)";
      arrowPath.style.strokeDashoffset = String(arrowPathLength);
      return;
    }
    arrow.hidden = false;
    arrow.classList.add("is-visible");
    arrow.classList.remove("is-complete");
    arrow.dataset.progress = value.toFixed(3);
    arrow.style.transform = "translate(-50%, " + ((1 - value) * 28) + "px) scale(" + (0.94 + value * 0.06) + ")";
    arrowPath.style.strokeDashoffset = String(arrowPathLength * (1 - value));
  }

  function cancelGesture() {
    gesture = null;
    if (!navigating) renderProgress(0);
  }

  function navigateForward() {
    if (navigating || !nextPath) return;
    navigating = true;
    gesture = null;
    renderProgress(1);
    arrow.classList.add("is-complete");
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        from: currentPath,
        to: normalisePath(nextPath),
        at: Date.now()
      }));
    } catch {}
    body.setAttribute("aria-busy", "true");
    root.dataset.pageJourneyLeaving = "true";
    navigationTimer = window.setTimeout(() => {
      try {
        location.assign(nextPath);
      } catch {
        restoreCurrentPage();
      }
    }, prefersReducedMotion() ? 0 : EXIT_DURATION_MS);
  }

  function restoreCurrentPage() {
    window.clearTimeout(navigationTimer);
    navigating = false;
    delete root.dataset.pageJourneyLeaving;
    body.removeAttribute("aria-busy");
    try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
    renderProgress(0);
  }

  createArrow();

  document.addEventListener("touchstart", event => {
    if (navigating || gesture || event.touches?.length !== 1 || !isAtDocumentEnd()) return;
    const touch = event.touches[0];
    if (touch.clientY < window.innerHeight * 0.56 || isInteractiveTarget(event.target)) return;
    gesture = {
      lastX: touch.clientX,
      lastY: touch.clientY,
      lastMovementAt: performance.now(),
      activeMovementMs: 0,
      upwardDistance: 0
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

    if (Math.abs(deltaX) > Math.abs(deltaY) * 1.5 + 8 || deltaY > 1.4) {
      cancelGesture();
      return;
    }

    gesture.lastX = touch.clientX;
    gesture.lastY = touch.clientY;
    gesture.lastMovementAt = now;

    if (deltaY < -0.35 && interval <= MAX_MOVEMENT_GAP_MS) {
      gesture.activeMovementMs += Math.min(interval, MAX_COUNTED_INTERVAL_MS);
      gesture.upwardDistance += -deltaY;
    }

    if (event.cancelable) event.preventDefault();

    const timeProgress = gesture.activeMovementMs / UPWARD_GESTURE_DURATION_MS;
    const distanceProgress = gesture.upwardDistance / MIN_UPWARD_DISTANCE_PX;
    const progress = Math.min(1, timeProgress, distanceProgress);
    renderProgress(progress);

    if (progress >= 1) navigateForward();
  }, { capture: true, passive: false });

  function finishGesture() {
    if (!gesture) return;
    cancelGesture();
  }

  document.addEventListener("touchend", finishGesture, { capture: true, passive: true });
  document.addEventListener("touchcancel", finishGesture, { capture: true, passive: true });

  window.addEventListener("pagehide", () => {
    if (!navigating) cancelGesture();
  }, { capture: true });

  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    restoreCurrentPage();
    root.dataset.pageJourneyArrival = "true";
    window.setTimeout(() => delete root.dataset.pageJourneyArrival, 760);
  }, { capture: true });

  if (root.dataset.pageJourneyArrival === "true") {
    window.setTimeout(() => delete root.dataset.pageJourneyArrival, 760);
  }
}
