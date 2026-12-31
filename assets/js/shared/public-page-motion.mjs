const root = document.documentElement;
const body = document.body;
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;

const pause = ms => new Promise(resolve => window.setTimeout(resolve, ms));
const nextFrame = () => new Promise(resolve => window.requestAnimationFrame(() => resolve()));

async function waitUntil(test, timeoutMs) {
  const started = performance.now();
  while (performance.now() - started < timeoutMs) {
    try {
      if (test()) return true;
    } catch (_) {}
    await pause(45);
  }
  return false;
}

async function waitForRuntime() {
  const legal = body.classList.contains("legal-page");
  await waitUntil(() => {
    const runtime = window.SouthstarLanguage;
    const languageReady = Boolean(root.dataset.interfaceLanguage && runtime?.ready &&
      typeof runtime.ready.then === "function");
    const legalPaintReady = !legal ||
      ["ready", "late-fallback"].includes(root.dataset.legalFirstPaint);
    const legalLayoutReady = !legal || body.dataset.legalCentralizer === "ready";
    return languageReady && legalPaintReady && legalLayoutReady;
  }, legal ? 2900 : 2500);

  const runtimePromise = window.SouthstarLanguage?.ready;
  if (runtimePromise && typeof runtimePromise.then === "function") {
    await Promise.race([Promise.resolve(runtimePromise).catch(() => {}), pause(900)]);
  }
}

async function waitForStylesheets() {
  const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .filter(link => !link.disabled);
  const settle = link => {
    try {
      if (link.sheet) return Promise.resolve();
    } catch (_) {
      return Promise.resolve();
    }
    return new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        link.removeEventListener("load", finish);
        link.removeEventListener("error", finish);
        resolve();
      };
      link.addEventListener("load", finish, { once: true });
      link.addEventListener("error", finish, { once: true });
      window.setTimeout(finish, 1200);
    });
  };
  await Promise.race([Promise.all(links.map(settle)), pause(1500)]);
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready.catch(() => {}), pause(1300)]);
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

async function initialiseMotion() {
  await waitForRuntime();
  await waitForStylesheets();
  await Promise.all([nextFrame(), nextFrame()]);
  prepareTextReveal();
  body.dataset.southstabrMotion = "ready";

  if (typeof window.__southstabrReleasePreloader === "function") {
    await nextFrame();
    await nextFrame();
    window.__southstabrReleasePreloader();
  }

  window.dispatchEvent(new CustomEvent("southstabr:interface-ready", {
    detail: {
      language: root.dataset.interfaceLanguage || root.lang || "en-CA",
      viewportWidth: root.clientWidth || window.innerWidth || 0,
      viewportHeight: window.visualViewport?.height || window.innerHeight || 0
    }
  }));
}

initialiseMotion().catch(() => {
  prepareTextReveal();
  body.dataset.southstabrMotion = "fallback";
  window.__southstabrReleasePreloader?.();
});