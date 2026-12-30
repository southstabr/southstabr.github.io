/**
 * Auth Centralizer.
 * The essential account and registration pages remain usable without extensions.
 * Device-specific CSS is selected from the shared physical-device profile.
 */
import { createRegistry } from "./registry.mjs?v=20261228-centralizer-v16";
import { selectExtensions } from "./evaluator.mjs?v=20261228-centralizer-v16";
import { createPresentationObserver } from "./observer.mjs?v=20261228-centralizer-v16";
import { createAuthExtensionDefinitions } from "./auth-catalogue.mjs?v=20261230-auth-centralizer-r7";

const root = document.documentElement;
const page = document.querySelector("body.auth-unified-page");
const region = page?.querySelector(".auth-experience") || page?.querySelector("#main") || page;
if (!page || !region) {
  // The registration app may still be loading. The observer below waits for its markup.
  if (!page) {
    console.warn("[Southstabr Auth Centralizer] Auth page root was not found.");
  }
}

const registry = createRegistry();
registry.registerGroup("A", { exclusive: true, priority: 90, minScore: 0, switchMargin: 0 });
const definitions = createAuthExtensionDefinitions();
for (const definition of definitions) registry.registerExtension(definition);

const loaded = new Map();
const failed = new Set();
let running = true;
let scheduled = false;
let lastContext = null;
let lastSelection = { activeIds: [], groupSelections: {} };
let generation = 0;

function measure() {
  const style = window.getComputedStyle(root);
  const deviceClass = root.dataset.deviceClass || "unknown";
  // Layout selection uses the viewport, not the form card's max-width.
  // A physical handset still uses its detected screen width when desktop-site
  // mode exposes a much wider layout viewport.
  const layoutWidth = Math.max(1, Number(window.visualViewport?.width) || window.innerWidth || root.clientWidth || 1);
  const physicalWidth = Number.parseFloat(style.getPropertyValue("--adaptive-effective-width"));
  const width = deviceClass === "handheld" && Number.isFinite(physicalWidth) && physicalWidth > 0
    ? Math.min(layoutWidth, physicalWidth)
    : layoutWidth;
  const layoutHeight = Math.max(1, Number(window.visualViewport?.height) || window.innerHeight || root.clientHeight || 1);
  const physicalHeight = Number.parseFloat(style.getPropertyValue("--adaptive-screen-height"));
  const height = deviceClass === "handheld" && Number.isFinite(physicalHeight) && physicalHeight > 0
    ? Math.min(layoutHeight, physicalHeight)
    : layoutHeight;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches === true;

  return {
    width,
    height,
    viewportRatio: width / Math.max(1, height),
    deviceClass,
    viewportProfile: root.dataset.viewportProfile || "unknown",
    orientation: root.dataset.viewportOrientation || (width >= height ? "landscape" : "portrait"),
    interactionMode: coarse ? "coarse" : "fine",
    theme: root.dataset.theme || "light",
    language: root.lang || "en-CA"
  };
}

function loadStylesheet(definition) {
  if (!definition?.stylesheet || failed.has(definition.id)) return Promise.resolve(false);
  if (loaded.has(definition.id) && loaded.get(definition.id).link?.isConnected) {
    return loaded.get(definition.id).promise;
  }

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = definition.stylesheet;
  link.dataset.authCentralizer = definition.id;
  link.dataset.state = "loading";

  const promise = new Promise(resolve => {
    let settled = false;
    const timeout = setTimeout(() => finish(false), 6500);
    const finish = success => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (success && link.isConnected) {
        link.dataset.state = "loaded";
        resolve(true);
      } else {
        link.remove();
        failed.add(definition.id);
        resolve(false);
      }
    };
    link.onload = () => finish(true);
    link.onerror = () => finish(false);
    document.head.append(link);
  });

  loaded.set(definition.id, { link, promise });
  return promise;
}

async function evaluate() {
  if (!running) return;
  const run = ++generation;
  const context = measure();
  const unavailable = new Set(failed);
  const selection = selectExtensions(
    registry.getGroups(),
    registry.getExtensions(),
    context,
    lastSelection.groupSelections,
    unavailable
  );
  const chosen = selection.activeIds
    .map(id => registry.getExtension(id))
    .filter(Boolean);
  const results = await Promise.all(chosen.map(async definition => ({
    id: definition.id,
    success: await loadStylesheet(definition)
  })));
  if (!running || run !== generation) return;

  const failedThisPass = results.filter(result => !result.success);
  const activeIds = failedThisPass.length ? [] : chosen.map(item => item.id);
  const profile = activeIds.length
    ? definitions.find(item => item.id === activeIds[0])?.id
    : null;
  const presentation = profile === "A1" ? "handheld" : profile === "A2" ? "tablet" : profile === "A3" ? "wide" : "essential";

  document.querySelectorAll("link[data-auth-centralizer]").forEach(link => {
    if (!activeIds.some(id => link.dataset.authCentralizer === id)) link.remove();
  });
  for (const [id, record] of loaded) {
    if (!activeIds.includes(id) && !record.link.isConnected) loaded.delete(id);
  }

  root.dataset.authPresentationProfile = presentation;
  page.dataset.authCentralizerActive = activeIds.join(" ");
  page.dataset.authCentralizerState = failedThisPass.length ? "essential-fallback" : "ready";
  page.dataset.authCentralizerReady = "true";
  lastContext = context;
  lastSelection = {
    activeIds,
    groupSelections: selection.groupSelections,
    diagnostics: selection.diagnostics
  };
  page.dispatchEvent(new CustomEvent("southstar:auth-centralizerchange", {
    detail: { profile: presentation, activeExtensions: activeIds, context, diagnostics: selection.diagnostics }
  }));
}

function schedule() {
  if (!running || scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    void evaluate().catch(error => {
      root.dataset.authPresentationProfile = "essential";
      if (page) {
        page.dataset.authCentralizerState = "essential-fallback";
        page.dataset.authCentralizerReady = "true";
      }
      console.error("[Southstabr Auth Centralizer] Essential auth layout restored.", error);
    });
  });
}

const observer = createPresentationObserver({
  region,
  footer: page?.querySelector(".auth-footer"),
  windowRef: window,
  documentRef: document,
  onChange: schedule
});
observer.start();
schedule();

const api = {
  schedule,
  retryFailedStylesheets() {
    const count = failed.size;
    failed.clear();
    for (const link of document.querySelectorAll("link[data-auth-centralizer]")) link.remove();
    loaded.clear();
    schedule();
    return count;
  },
  getState: () => ({
    activeExtensions: [...lastSelection.activeIds],
    context: lastContext,
    diagnostics: lastSelection.diagnostics || {},
    failedStylesheets: [...failed],
    profile: root.dataset.authPresentationProfile || "essential"
  }),
  destroy() {
    running = false;
    generation++;
    observer.destroy();
    if (window.__SOUTHSTABR_AUTH_CENTRALIZER__ === api) {
      delete window.__SOUTHSTABR_AUTH_CENTRALIZER__;
    }
    if (page) page.dataset.authCentralizerState = "stopped";
  }
};

window.__SOUTHSTABR_AUTH_CENTRALIZER__ = api;
