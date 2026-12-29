/**
 * Legal-page Centralizer.
 * Essential CSS owns readable content; extensions are isolated, measured and optional.
 */
import { createRegistry } from "./registry.mjs?v=20261228-centralizer-v16";
import { selectExtensions } from "./evaluator.mjs?v=20261228-centralizer-v16";
import { createPresentationObserver } from "./observer.mjs?v=20261228-centralizer-v16";
import { createLegalExtensionDefinitions } from "./legal-catalogue.mjs?v=20261229-heading-r2";

const root = document.documentElement;
const body = document.body;
const page = document.querySelector(".legal-document");
const region = page || root;
const kind = ["terms", "privacy"].includes(body?.dataset.legalDocument)
  ? body.dataset.legalDocument
  : null;
const registry = createRegistry();
const disabled = new Set();
const failed = new Set();
const loaded = new Map();
const pending = new Map();
let generation = 0;
let scheduled = false;
let centralizerFailed = false;
let currentSelection = { activeIds: [], groupSelections: {} };
let lastContext = null;
let lastDiagnostics = { selected: [], rejected: [], failed: [], fallback: "pending" };

const extensionDefinitions = kind ? createLegalExtensionDefinitions(kind) : [];

registry.registerGroup("A", { exclusive: true, priority: 90, minScore: 42, switchMargin: 7 });
registry.registerGroup("B", { exclusive: true, priority: 45, minScore: 38, switchMargin: 5 });
for (const definition of extensionDefinitions) registry.registerExtension(definition);

function measure() {
  const bounds = region.getBoundingClientRect();
  const layoutWidth = root.clientWidth || window.innerWidth || 1;
  const width = Math.max(0, Math.min(layoutWidth, bounds.width || layoutWidth));
  const viewportHeight = Math.max(0, window.visualViewport?.height || window.innerHeight || 1);
  const height = Math.max(0, Math.min(viewportHeight, root.clientHeight || viewportHeight));
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches === true;
  return {
    width,
    height,
    viewportHeight,
    viewportRatio: width / Math.max(1, height),
    deviceClass: root.dataset.deviceClass || "unknown",
    viewportProfile: root.dataset.viewportProfile || "unknown",
    orientation: root.dataset.viewportOrientation || (width >= height ? "landscape" : "portrait"),
    interactionMode: coarse ? "coarse" : "fine",
    theme: root.dataset.theme || "light",
    language: root.lang || "en-CA",
    kind,
    page
  };
}

function loadStylesheet(definition) {
  if (failed.has(definition.id)) return Promise.resolve(false);
  if (loaded.has(definition.id)) return loaded.get(definition.id);

  const existing = pending.get(definition.id);
  if (existing?.link?.isConnected) return existing.promise;
  if (existing) pending.delete(definition.id);

  const link = document.createElement("link");
  let resolvePromise;
  let settled = false;
  let timer = null;
  const promise = new Promise(resolve => { resolvePromise = resolve; });
  const pendingRecord = { link, promise };

  const finish = ok => {
    if (settled) return;
    settled = true;
    if (timer !== null) clearTimeout(timer);
    const connected = link.isConnected;
    if (ok && connected) {
      link.dataset.state = "loaded";
      loaded.set(definition.id, Promise.resolve(true));
    } else {
      link.remove();
      if (!ok && connected) {
        failed.add(definition.id);
        console.warn("[Southstabr legal Centralizer] Optional stylesheet failed; Essential CSS remains active.", definition.id);
      }
    }
    if (pending.get(definition.id) === pendingRecord) pending.delete(definition.id);
    resolvePromise(ok && connected);
  };

  link.rel = "stylesheet";
  link.href = definition.stylesheet;
  link.dataset.legalExtension = definition.id;
  link.dataset.state = "loading";
  link.onload = () => finish(true);
  link.onerror = () => finish(false);
  timer = setTimeout(() => finish(false), 6500);
  pending.set(definition.id, pendingRecord);

  try {
    document.head.append(link);
  } catch {
    finish(false);
  }
  return promise;
}

async function applySelection(selection) {
  const selected = new Set(selection.activeIds);
  for (const definition of extensionDefinitions) {
    if (selected.has(definition.id)) continue;
    document.querySelector('link[data-legal-extension="' + definition.id + '"]')?.remove();
    loaded.delete(definition.id);
  }

  const chosen = extensionDefinitions.filter(item => selected.has(item.id));
  const results = await Promise.all(chosen.map(async item => [item.id, await loadStylesheet(item)]));
  return new Map(results);
}

function currentSelectedStylesheets() {
  return currentSelection.activeIds.filter(id =>
    !document.querySelector('link[data-legal-extension="' + id + '"][data-state="loaded"]')
  );
}

function restoreEssentialContent(error) {
  generation += 1;
  scheduled = false;
  centralizerFailed = true;
  for (const link of document.querySelectorAll("link[data-legal-extension]")) link.remove();
  loaded.clear();
  pending.clear();
  currentSelection = { activeIds: [], groupSelections: {} };
  lastDiagnostics = {
    context: lastContext ? { ...lastContext } : null,
    selected: [],
    rejected: extensionDefinitions.map(item => ({ id: item.id, reason: "centralizer-error" })),
    failed: [...failed],
    fallback: "essential",
    error: error?.name || "Error"
  };
  if (body) {
    body.dataset.legalCentralizer = "fallback";
    body.dataset.legalExtensions = "";
    body.dataset.legalCentralizerFallback = "essential";
    body.dataset.legalCentralizerRevision = String(Number(body.dataset.legalCentralizerRevision || 0) + 1);
  }
  console.error("[Southstabr legal Centralizer] Evaluation failed. Reverting to Essential CSS.", error);
}

async function evaluate() {
  scheduled = false;
  if (centralizerFailed || !body) return;

  const run = ++generation;
  const context = measure();
  lastContext = context;
  const previous = currentSelection?.groupSelections || {};
  const unavailable = new Set([...disabled, ...failed]);
  const selection = selectExtensions(
    registry.getGroups(),
    registry.getExtensions(),
    context,
    previous,
    unavailable
  );

  const results = await applySelection(selection);
  if (run !== generation) return;

  const active = selection.activeIds.filter(id => results.get(id) === true);
  const failedDuringRun = selection.activeIds.some(id => results.get(id) === false && failed.has(id));
  if (failedDuringRun) return evaluate();

  currentSelection = { ...selection, activeIds: active };
  const fallback = failed.size > 0 || active.length !== selection.activeIds.length ? "essential" : "none";
  body.dataset.legalCentralizer = "ready";
  body.dataset.legalExtensions = active.join(" ");
  body.dataset.legalCentralizerFallback = fallback;
  body.dataset.legalCentralizerRevision = String(Number(body.dataset.legalCentralizerRevision || 0) + 1);

  const rejected = extensionDefinitions.filter(item => !active.includes(item.id)).map(item => ({
    id: item.id,
    reason: selection.diagnostics?.[item.group]?.candidates?.find(candidate => candidate.id === item.id)?.reason ||
      (failed.has(item.id) ? "stylesheet-failed" : disabled.has(item.id) ? "manually-disabled" : "not-selected")
  }));
  lastDiagnostics = {
    context: { ...context },
    selected: [...active],
    rejected,
    failed: [...failed],
    fallback,
    horizontalOverflow: root.scrollWidth > root.clientWidth + 1
  };

  if (root.dataset.centralizerAudit === "true") {
    console.info("Southstabr legal presentation evaluation", lastDiagnostics);
  }
}

function schedule() {
  if (scheduled || centralizerFailed || !body) return;
  scheduled = true;
  (window.requestAnimationFrame || (callback => setTimeout(callback, 16)))(() => {
    void evaluate().catch(restoreEssentialContent);
  });
}

const api = {
  getDiagnostics: () => ({
    ...lastDiagnostics,
    context: lastDiagnostics.context ? { ...lastDiagnostics.context } : null,
    selected: [...(lastDiagnostics.selected || [])],
    rejected: [...(lastDiagnostics.rejected || [])],
    failed: [...failed]
  }),
  retryFailedStylesheets: () => {
    failed.clear();
    centralizerFailed = false;
    scheduled = false;
    return evaluate().catch(error => {
      restoreEssentialContent(error);
      return false;
    });
  },
  setExtensionEnabled: (id, enabled) => {
    if (!extensionDefinitions.some(item => item.id === id)) return false;
    if (enabled) disabled.delete(id);
    else disabled.add(id);
    schedule();
    return true;
  },
  validate: () => ({
    essentialIndependent: Boolean(document.querySelector('link[rel="stylesheet"][href*="/assets/css/essential/legal.css"]')?.sheet) &&
      document.querySelectorAll(".legal-content > section").length > 0,
    horizontalOverflow: root.scrollWidth > root.clientWidth + 1,
    missingSelectedStylesheets: currentSelectedStylesheets()
  })
};
window.__SOUTHSTABR_LEGAL_CENTRALIZER__ = api;

try {
  const observer = createPresentationObserver({
    region,
    footer: document.querySelector(".legal-page footer"),
    windowRef: window,
    documentRef: document,
    onChange: schedule
  });
  observer.start();
} catch (error) {
  restoreEssentialContent(error);
}
schedule();
