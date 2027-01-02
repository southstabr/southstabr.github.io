const root = document.documentElement;
const body = document.body;
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;

const STYLESHEET_SETTLE_TIMEOUT_MS = 7000;
const FONT_READY_TIMEOUT_MS = 1500;
const pause = ms => new Promise(resolve => window.setTimeout(resolve, ms));
const nextFrame = () => new Promise(resolve => window.requestAnimationFrame(() => resolve()));

async function waitUntil(test) {
  while (true) {
    try {
      if (test()) return true;
    } catch (_) {}
    await pause(45);
  }
}

async function waitForRuntime() {
  const legal = body.classList.contains("legal-page");
  await waitUntil(() => Boolean(root.dataset.interfaceLanguage &&
    window.SouthstarLanguage?.ready &&
    typeof window.SouthstarLanguage.ready.then === "function"));
  await window.SouthstarLanguage.ready;

  if (legal) {
    await waitUntil(() =>
      ["ready", "late-fallback"].includes(root.dataset.legalFirstPaint) &&
      ["ready", "fallback"].includes(body.dataset.legalCentralizer)
    );
  } else if (body.dataset.centralizerPage) {
    // CENTRALIZER owns the final CSS composition. Never reveal the page while
    // it is still evaluating or loading its selected stylesheets.
    await waitUntil(() =>
      (body.dataset.centralizerReady === "true" &&
        ["passed", "essential-fallback", "awaiting-interface-reveal"].includes(body.dataset.centralizerValidation)) ||
      body.dataset.centralizerState === "fallback"
    );
  }
}

async function waitForStylesheets() {
  const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .filter(link => !link.disabled);
  const states = window.__southstabrStylesheetStates;
  const settle = link => {
    const href = link.href || link.getAttribute("href") || "";
    const knownState = href && states instanceof Map ? states.get(href) : null;
    if (knownState) return Promise.resolve(knownState);
    try {
      if (link.sheet) return Promise.resolve("loaded");
    } catch (_) {
      return Promise.resolve("loaded");
    }
    return new Promise(resolve => {
      let done = false;
      let timeoutId = 0;
      const finish = (state, timedOut = false) => {
        if (done) return;
        done = true;
        if (timeoutId) window.clearTimeout(timeoutId);
        link.removeEventListener("load", onLoad);
        link.removeEventListener("error", onError);
        if (timedOut) {
          // A stylesheet that never settles cannot hold the entire interface
          // behind the preloader indefinitely or apply a late, unsynchronised
          // visual change after the approved composition has been revealed.
          link.disabled = true;
          link.dataset.southstabrLoadState = "timed-out";
        }
        if (href && states instanceof Map) states.set(href, timedOut ? "failed" : state);
        resolve(state);
      };
      const onLoad = () => finish("loaded");
      const onError = () => finish("failed");
      link.addEventListener("load", onLoad, { once: true });
      link.addEventListener("error", onError, { once: true });
      timeoutId = window.setTimeout(
        () => finish("timed-out", true),
        STYLESHEET_SETTLE_TIMEOUT_MS
      );
      const currentState = href && states instanceof Map ? states.get(href) : null;
      if (currentState) finish(currentState);
      else {
        try { if (link.sheet) finish("loaded"); } catch (_) { finish("loaded"); }
      }
    });
  };

  const results = await Promise.all(links.map(settle));
  root.dataset.southstabrStylesheets = results.every(state => state === "loaded") ? "ready" : "degraded";
  if (document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      pause(FONT_READY_TIMEOUT_MS)
    ]);
  }
}

const legalSelector = [
  ".legal-intro h1",
  ".legal-intro .lede",
  ".legal-content > section > h2",
  ".legal-content > section > h3",
  ".legal-content > section > p",
  ".legal-content > section > ol",
  ".legal-content > section > ul",
  ".legal-content .legal-subsection > h3",
  ".legal-content .legal-subsection > p",
  ".legal-content .legal-subsection > ol",
  ".legal-content .legal-subsection > ul",
  ".legal-content .plan-reference-grid"
].join(",");

const homeSelector = [
  ".home-page main h1",
  ".home-page main h2",
  ".home-page main h3",
  ".home-page main p",
  ".home-page main li",
  ".home-page main .home-callout",
  ".home-page main .home-feature",
  ".home-page main .home-intro",
  ".home-page main .home-action"
].join(",");

function prepareTextReveal() {
  const selector = body.classList.contains("legal-page") ? legalSelector : homeSelector;
  const main = body.querySelector("main");
  if (!main) return;

  let observer = null;
  if (!reducedMotion && "IntersectionObserver" in window) {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-motion-visible");
        observer.unobserve(entry.target);
      }
    }, {
      root: null,
      rootMargin: "0px 0px -8% 0px",
      threshold: 0.06
    });
  }

  let sequence = 0;
  function addTarget(element) {
    if (!(element instanceof Element) || element.hasAttribute("data-motion-item")) return;
    element.setAttribute("data-motion-item", "");
    element.style.setProperty("--motion-delay", String(Math.min(sequence++, 4) * 34) + "ms");
    if (observer) observer.observe(element);
    else element.classList.add("is-motion-visible");
  }

  function scan(node) {
    if (!(node instanceof Element)) return;
    if (node.matches(selector)) addTarget(node);
    node.querySelectorAll(selector).forEach(addTarget);
  }

  scan(main);
  if (!reducedMotion && "MutationObserver" in window) {
    const mutations = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) scan(node);
      }
    });
    mutations.observe(main, { childList: true, subtree: true });
    window.setTimeout(() => mutations.disconnect(), 12000);
  }

  if (observer) {
    window.setTimeout(() => {
      main.querySelectorAll("[data-motion-item]:not(.is-motion-visible)").forEach(element => {
        const bounds = element.getBoundingClientRect();
        if (bounds.bottom >= 0 && bounds.top <= (window.innerHeight || 0)) {
          element.classList.add("is-motion-visible");
          observer.unobserve(element);
        }
      });
    }, 900);
  }
  root.dataset.southstabrMotionReady = "true";
}

function availabilityGateActive() {
  return root.dataset.serviceUnavailable === "true" ||
    window.SouthstabrAvailabilityGate?.isActive?.() === true;
}

async function waitForAvailabilityRestore() {
  if (!availabilityGateActive()) return;
  await new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener("southstabr:availability-restoring", finish);
      resolve();
    };
    window.addEventListener("southstabr:availability-restoring", finish, { once: true });
    if (!availabilityGateActive()) finish();
  });
}

async function initialiseMotion() {
  await waitForRuntime();
  await waitForStylesheets();
  await Promise.all([nextFrame(), nextFrame()]);

  if (availabilityGateActive()) {
    body.dataset.southstabrMotion = "paused";
    window.__southstabrReleasePreloader?.();
    // Do not prepare or reveal the normal page while the full-screen service
    // notice owns the viewport. Recovery releases this wait before un-hiding it.
    await waitForAvailabilityRestore();
  }

  prepareTextReveal();
  body.dataset.southstabrMotion = "ready";
  root.dataset.southstabrMotionReady = "true";

  if (typeof window.__southstabrReleasePreloader === "function") {
    await nextFrame();
    await nextFrame();
    await window.__southstabrReleasePreloader();
  }

  window.dispatchEvent(new CustomEvent("southstabr:interface-ready", {
    detail: {
      language: root.dataset.interfaceLanguage || root.lang || "en-CA",
      viewportWidth: root.clientWidth || window.innerWidth || 0,
      viewportHeight: window.visualViewport?.height || window.innerHeight || 0,
      stylesheets: root.dataset.southstabrStylesheets || "unknown"
    }
  }));
}

initialiseMotion().catch(error => {
  body.dataset.southstabrMotion = "failed";
  root.dataset.southstabrBootFailure = "true";
  window.console?.error?.("Southstabr interface readiness could not be confirmed.", error);
});