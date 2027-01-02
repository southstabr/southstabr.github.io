/**
 * CENTRALIZER
 * Browser adapter for the generic registry and pure evaluator.
 * Essential markup and styles are deliberately outside this module.
 */
import { createRegistry } from "./registry.mjs?v=20261228-centralizer-v15";
import { selectExtensions } from "./evaluator.mjs?v=20261228-centralizer-v15";
import { calculateDesktopExpansion, finite } from "./rules.mjs?v=20261228-centralizer-v15";
import { createPresentationObserver } from "./observer.mjs?v=20261228-centralizer-v15";

export function createCentralizer({
  page,
  region,
  windowRef = globalThis.window,
  documentRef = globalThis.document
} = {}) {
  if (!page || !region || !windowRef || !documentRef) {
    throw new TypeError("CENTRALIZER requires a page, a measurement region, window and document.");
  }

  const registry = createRegistry();
  const disabled = new Set();
  const failedStylesheets = new Set();
  const stylesheetLoads = new Map();
  const stylesheetStates = new Map();
  const STYLESHEET_TIMEOUT_MS = 7000;
  let running = false;
  let scheduled = false;
  let generation = 0;
  let animationFrame = 0;
  let currentSelection = { activeIds: [], groupSelections: {}, diagnostics: {} };
  let currentContext = null;
  let auditMode = false;
  let currentDiagnostics = {};
  const suppressedByGeometry = new Map();
  const validationAttempts = new Map();
  let lastValidationResult = null;

  // An optional component may contain copy that is Essential within that
  // component. A supporting/decorative ancestor defines the scope: hiding that
  // component is allowed, but hiding an Essential page-level region is not.
  function isEssentialInPageScope(element) {
    if (!element || element.dataset?.contentPriority !== "essential") return false;
    let ancestor = element.parentElement;
    while (ancestor && ancestor !== page) {
      const priority = ancestor.dataset?.contentPriority;
      if (priority === "supporting" || priority === "decorative") return false;
      ancestor = ancestor.parentElement;
    }
    return true;
  }


  const observer = createPresentationObserver({
    region,
    footer: page.querySelector(".site-footer"),
    windowRef,
    documentRef,
    onChange: schedule
  });

  function readContext() {
    const root = documentRef.documentElement;
    const rootStyle = windowRef.getComputedStyle(root);
    const bounds = region.getBoundingClientRect();
    const deviceClass = root.dataset.deviceClass || "unknown";
    const physicalWidth = parseFloat(rootStyle.getPropertyValue("--adaptive-effective-width"));
    const layoutWidth = Math.max(0, finite(bounds.width));
    const width = deviceClass === "handheld" && Number.isFinite(physicalWidth) && physicalWidth > 0
      ? Math.min(layoutWidth, physicalWidth)
      : layoutWidth;

    const visualHeight = finite(windowRef.visualViewport?.height, finite(windowRef.innerHeight));
    const physicalHeight = parseFloat(rootStyle.getPropertyValue("--adaptive-screen-height"));
    const availableViewportHeight =
      deviceClass === "handheld" && Number.isFinite(physicalHeight) && physicalHeight > 0
        ? Math.min(visualHeight || physicalHeight, physicalHeight)
        : visualHeight;

    const header = page.querySelector(".site-header");
    const headerHeight = header ? finite(header.getBoundingClientRect().height) : 0;
    const height = Math.max(0, availableViewportHeight - headerHeight - 32);

    const footer = page.querySelector(".site-footer");
    const footerStyle = footer ? windowRef.getComputedStyle(footer) : null;
    const footerBounds = footer?.getBoundingClientRect();
    const footerPadding = footerStyle
      ? finite(parseFloat(footerStyle.paddingLeft)) + finite(parseFloat(footerStyle.paddingRight))
      : 0;
    const footerWidth = Math.max(0, finite(footerBounds?.width) - footerPadding);
    const footerHeight = Math.max(0, finite(footerBounds?.height));
    const viewportWidth = finite(root.clientWidth, finite(windowRef.innerWidth));
    const desktopExpansion = calculateDesktopExpansion(viewportWidth, deviceClass);
    const geometryKey = [width, height, footerWidth].map(value => Math.round(value * 10) / 10).join(":");
    const contentInventory = Object.freeze({
      essential: [...page.querySelectorAll('[data-content-priority="essential"]')].filter(isEssentialInPageScope).length,
      supporting: page.querySelectorAll('[data-content-priority="supporting"]').length,
      decorative: page.querySelectorAll('[data-content-priority="decorative"]').length
    });

    return {
      width,
      height,
      footerWidth,
      footerHeight,
      geometryKey,
      desktopExpansion,
      layoutWidth,
      viewportHeight: availableViewportHeight,
      deviceClass,
      viewportProfile: root.dataset.viewportProfile || "unknown",
      layoutFlow: root.dataset.layoutFlow || "unknown",
      theme: root.dataset.theme || "light",
      language: root.lang || "en-CA",
      contentInventory,
      page
    };
  }

  function loadStylesheet(path) {
    if (!path || failedStylesheets.has(path)) return Promise.resolve(false);
    if (stylesheetLoads.has(path)) return stylesheetLoads.get(path);

    const existing = [...documentRef.querySelectorAll("link[data-centralizer-stylesheet]")].find(link =>
      link.dataset.centralizerStylesheet === path &&
      link.dataset.loadState === "loaded"
    );
    if (existing) {
      const ready = Promise.resolve(true);
      stylesheetLoads.set(path, ready);
      stylesheetStates.set(path, { state: "loaded", source: "existing-link" });
      return ready;
    }

    stylesheetStates.set(path, { state: "loading", startedAt: Date.now() });
    const promise = new Promise(resolve => {
      const link = documentRef.createElement("link");
      let settled = false;
      let timeoutId = 0;

      const finish = (loaded, reason = null) => {
        if (settled) return;
        settled = true;
        if (timeoutId) windowRef.clearTimeout(timeoutId);
        if (loaded) {
          link.dataset.loadState = "loaded";
          stylesheetStates.set(path, { state: "loaded", completedAt: Date.now() });
        } else {
          link.dataset.loadState = reason === "timeout" ? "timed-out" : "failed";
          link.remove();
          failedStylesheets.add(path);
          stylesheetLoads.delete(path);
          stylesheetStates.set(path, { state: "failed", reason, completedAt: Date.now() });
        }
        resolve(loaded);
      };

      link.rel = "stylesheet";
      link.href = path;
      link.dataset.centralizerStylesheet = path;
      link.dataset.loadState = "loading";
      link.onload = () => finish(true);
      link.onerror = () => finish(false, "network-error");
      timeoutId = windowRef.setTimeout(() => finish(false, "timeout"), STYLESHEET_TIMEOUT_MS);

      try {
        documentRef.head.append(link);
      } catch {
        finish(false, "attachment-error");
      }
    });

    stylesheetLoads.set(path, promise);
    return promise;
  }

  function hasEssentialContent(element) {
    if (!element) return false;
    if (isEssentialInPageScope(element)) return true;
    return [...(element.querySelectorAll?.('[data-content-priority="essential"]') || [])]
      .some(isEssentialInPageScope);
  }

  function applySelection(selection, context) {
    const active = new Set(selection.activeIds);
    const changes = [];

    for (const extension of registry.getExtensions()) {
      if (!extension.target) continue;
      let targets = [];
      try {
        targets = [...page.querySelectorAll(extension.target)];
      } catch {
        continue;
      }
      for (const element of targets) {
        changes.push({ element, extension, enabled: active.has(extension.id) });
      }
    }

    const activeElement = documentRef.activeElement;
    const focusLoss = changes.find(change =>
      !change.enabled &&
      activeElement &&
      change.element.contains(activeElement)
    );
    if (focusLoss) {
      const fallback = focusLoss.extension.focusFallback
        ? page.querySelector(focusLoss.extension.focusFallback)
        : page.querySelector("[data-extension-focus-fallback]");
      if (fallback && typeof fallback.focus === "function") {
        fallback.focus({ preventScroll: true });
      }
    }

    for (const change of changes) {
      // An extension can enhance Essential content, but cannot make that content
      // disappear merely because another layout won the scoring comparison.
      const protectedContent = !change.enabled && hasEssentialContent(change.element);
      change.element.hidden = protectedContent ? false : !change.enabled;
      if (change.enabled) {
        change.element.dataset.extensionActive = change.extension.id;
        delete change.element.dataset.centralizerPreserved;
      } else {
        delete change.element.dataset.extensionActive;
        if (protectedContent) change.element.dataset.centralizerPreserved = "essential";
        else delete change.element.dataset.centralizerPreserved;
      }
    }

    // Page-specific presentation state belongs to the page catalogue, not the engine.
    for (const group of registry.getGroups()) {
      if (typeof group.apply !== "function") continue;
      try {
        group.apply(selection.groupSelections[group.id] || [], page, context, selection);
      } catch {
        // A catalogue callback cannot disable Essential content.
      }
    }

    // Never leave the homepage without a product destination. If an optional
    // presentation is hidden by a missing stylesheet or conflicting CSS, restore
    // the Essential directory and let normal document flow pull the footer up.
    const previewTarget = page.querySelector(".preview-wrap");
    const directoryTarget = page.querySelector(".home-products");
    const isRendered = element => Boolean(
      element &&
      !element.hidden &&
      windowRef.getComputedStyle(element).display !== "none" &&
      element.getBoundingClientRect().width > 0
    );
    if (!isRendered(previewTarget) && !isRendered(directoryTarget) && directoryTarget) {
      if (previewTarget) previewTarget.hidden = true;
      directoryTarget.hidden = false;
      delete directoryTarget.dataset.extensionActive;
      page.dataset.productShowcase = "directory";
      page.dataset.centralizerFallback = "essential-directory";
    } else {
      delete page.dataset.centralizerFallback;
    }

    const footer = page.querySelector(".site-footer");

    page.dataset.centralizerActive = selection.activeIds.join(" ");
    page.dataset.centralizerReady = "true";
    page.dataset.centralizerState = "ready";
    page.dataset.adaptiveContentReady = "true";
    page.style.setProperty("--home-desktop-expansion", String(context.desktopExpansion || 1));
    page.dataset.centralizerRevision = String(finite(page.dataset.centralizerRevision) + 1);

    currentSelection = selection;
    currentContext = context;
    currentDiagnostics = {
      ...(selection.diagnostics || {}),
      ...(lastValidationResult ? { validation: lastValidationResult } : {})
    };
    if (auditMode) {
      windowRef.console?.groupCollapsed?.("SOUTHSTABR Centralizer evaluation");
      windowRef.console?.table?.(registry.getGroups().map(group => ({ group: group.id, selected: (selection.groupSelections[group.id] || []).join(", ") || "none", reason: selection.diagnostics?.[group.id]?.reason || "not evaluated" })));
      for (const group of registry.getGroups()) {
        windowRef.console?.groupCollapsed?.("Group " + group.id + " candidates");
        windowRef.console?.table?.(selection.diagnostics?.[group.id]?.candidates || []);
        windowRef.console?.log?.("Outcome", selection.diagnostics?.[group.id]);
        windowRef.console?.groupEnd?.();
      }
      windowRef.console?.log?.("Environment", selection.diagnostics?.environment);
      windowRef.console?.log?.("Composition", selection.diagnostics?.composition);
      windowRef.console?.groupEnd?.();
    }
    const requestValidationFrame = windowRef.requestAnimationFrame || (callback => windowRef.setTimeout(callback, 16));
    requestValidationFrame(() => validateRenderedComposition(selection, context));

    page.dispatchEvent(new windowRef.CustomEvent("southstar:centralizerchange", {
      detail: {
        activeExtensions: [...selection.activeIds],
        groups: selection.groupSelections,
        scores: selection.diagnostics,
        context
      }
    }));
  }


  function validateRenderedComposition(selection, context) {
    if (!running) return;
    const root = documentRef.documentElement;
    if (root.dataset.southstabrBooting === "true" || root.dataset.southstabrRevealing === "true") {
      page.dataset.centralizerValidation = "awaiting-interface-reveal";
      currentDiagnostics = {
        ...currentDiagnostics,
        validation: { state: "awaiting-interface-reveal", reason: "global-preloader-active" }
      };
      return;
    }
    const issues = [];
    const active = new Set(selection.activeIds);
    const footer = page.querySelector(".site-footer");
    const footerLinks = page.querySelector(".footer-links");
    const heroCopy = page.querySelector(".hero-copy");
    const preview = page.querySelector(".preview-wrap");
    const directory = page.querySelector(".home-products");
    if (!footerLinks || footerLinks.hidden || !footerLinks.getBoundingClientRect().width) issues.push({ region: "essential-footer", extensionIds: [] });
    if (!heroCopy || heroCopy.hidden || !heroCopy.getBoundingClientRect().width) issues.push({ region: "essential-hero", extensionIds: [] });
    if ((!preview || preview.hidden) && (!directory || directory.hidden)) issues.push({ region: "essential-product-content", extensionIds: [...active] });
    const hiddenEssential = [...page.querySelectorAll('[data-content-priority="essential"]')]
      .filter(isEssentialInPageScope)
      .filter(element => {
        const hiddenAncestor = element.closest("[hidden]");
        const style = windowRef.getComputedStyle(element);
        return Boolean(hiddenAncestor) || style.display === "none" || style.visibility === "hidden";
      });
    if (hiddenEssential.length) {
      const implicated = new Set(hiddenEssential.flatMap(element => {
        const owner = element.closest("[data-extension-active]");
        return owner?.dataset.extensionActive ? [owner.dataset.extensionActive] : [];
      }));
      issues.push({
        region: "essential-priority-content",
        extensionIds: [...implicated],
        elements: hiddenEssential.map(element => element.id || element.className || element.tagName)
      });
    }
    if (region && region.scrollWidth > region.clientWidth + 1) {
      issues.push({ region: "main-content-overflow", extensionIds: registry.getExtensions().filter(extension => active.has(extension.id) && extension.cost?.region !== "footer" && extension.measureFrom !== "footer").map(extension => extension.id) });
    }
    if (footer && footer.scrollWidth > footer.clientWidth + 1) issues.push({ region: "footer-overflow", extensionIds: [] });
    for (const extension of registry.getExtensions()) {
      if (!active.has(extension.id) || !extension.target) continue;
      const container = extension.measureFrom === "footer" || extension.cost?.region === "footer" ? footer : region;
      if (!container) continue;
      for (const element of page.querySelectorAll(extension.target)) {
        if (element.hidden || windowRef.getComputedStyle(element).display === "none") continue;
        const bounds = element.getBoundingClientRect();
        const parentBounds = container.getBoundingClientRect();
        if (bounds.width && (bounds.left < parentBounds.left - 1 || bounds.right > parentBounds.right + 1)) {
          issues.push({ region: "extension-outside-container", extensionIds: [extension.id] });
        }
      }
    }
    const key = context.geometryKey || "unknown";
    if (!validationAttempts.has(key)) validationAttempts.set(key, 0);
    if (!issues.length) {
      page.dataset.centralizerValidation = "passed";
      lastValidationResult = { status: "passed", issues: [], geometryKey: key, retries: validationAttempts.get(key) || 0 };
      currentDiagnostics = { ...currentDiagnostics, validation: lastValidationResult };
      if (auditMode) windowRef.console?.log?.("Centralizer post-render validation", lastValidationResult);
      return;
    }
    page.dataset.centralizerValidation = "issues-found";
    currentDiagnostics = { ...currentDiagnostics, validation: { status: "issues-found", issues, geometryKey: key } };
    if (auditMode) windowRef.console?.warn?.("Centralizer composition validation", issues);
    const implicated = new Set(issues.flatMap(issue => issue.extensionIds || []));
    const candidates = registry.getExtensions()
      .filter(extension => active.has(extension.id) && implicated.has(extension.id))
      .sort((left, right) => finite(left.priority) - finite(right.priority));
    const attempts = validationAttempts.get(key) || 0;
    if (candidates.length && attempts < 2) {
      const suppressed = suppressedByGeometry.get(key) || new Set();
      if (attempts === 1) candidates.forEach(extension => suppressed.add(extension.id));
      else suppressed.add(candidates[0].id);
      suppressedByGeometry.set(key, suppressed);
      validationAttempts.set(key, attempts + 1);
      schedule();
      return;
    }
    page.dataset.centralizerValidation = "essential-fallback";
    currentDiagnostics = { ...currentDiagnostics, validation: { status: "essential-fallback", issues, geometryKey: key, retries: attempts } };
  }

  async function evaluate() {
    if (!running) return;
    const runId = ++generation;
    const context = readContext();
    const unavailable = new Set(disabled);
    const geometryKey = context.geometryKey;
    for (const key of [...suppressedByGeometry.keys()]) {
      if (key !== geometryKey) { suppressedByGeometry.delete(key); validationAttempts.delete(key); lastValidationResult = null; }
    }
    for (const id of suppressedByGeometry.get(geometryKey) || []) unavailable.add(id);

    for (const extension of registry.getExtensions()) {
      if (extension.stylesheetRequired !== false && extension.stylesheet && failedStylesheets.has(extension.stylesheet)) {
        unavailable.add(extension.id);
      }
    }

    const selection = selectExtensions(
      registry.getGroups(),
      registry.getExtensions(),
      context,
      currentSelection.groupSelections,
      unavailable
    );

    // A failed optional stylesheet is excluded on later passes. The Essential
    // directory remains visible without relying on an extension fallback.
    selection.diagnostics.runtime = {
      failedStylesheets: [...failedStylesheets],
      manuallyDisabledExtensions: [...disabled],
      validationSuppressedExtensions: [...(suppressedByGeometry.get(geometryKey) || [])]
    };
    const stylesheets = [...new Set(
      selection.activeIds
        .map(id => registry.getExtension(id)?.stylesheet)
        .filter(path => path && !failedStylesheets.has(path))
    )];

    const results = await Promise.all(stylesheets.map(loadStylesheet));
    if (!running || runId !== generation) return;
    if (results.some(loaded => !loaded)) {
      currentDiagnostics = selection.diagnostics;
      if (auditMode) windowRef.console?.error?.("Centralizer stylesheet load failure", selection.diagnostics.runtime);
      schedule();
      return;
    }

    applySelection(selection, context);
  }

  function restoreEssentialContent(error) {
    const preview = page.querySelector(".preview-wrap");
    const directory = page.querySelector(".home-products");
    if (preview) preview.hidden = true;
    if (directory) {
      directory.hidden = false;
      directory.dataset.contentMode = "compact";
      delete directory.dataset.extensionActive;
    }

    page.dataset.productShowcase = "directory";
    page.dataset.centralizerFallback = "evaluation-error";
    page.dataset.centralizerState = "fallback";
    page.dataset.centralizerReady = "true";
    page.dataset.adaptiveContentReady = "true";
    page.dataset.centralizerActive = "";
    page.style.setProperty("--home-desktop-expansion", "1");
    currentSelection = { activeIds: [], groupSelections: {}, diagnostics: {} };
    currentDiagnostics = {
      runtime: {
        state: "essential-fallback",
        reason: "evaluation-error",
        message: String(error?.message || error || "Unknown Centralizer error")
      }
    };

    if (auditMode) windowRef.console?.error?.("SOUTHSTABR Centralizer restored Essential content after an evaluation error.", error);
    try {
      page.dispatchEvent(new windowRef.CustomEvent("southstar:centralizerchange", {
        detail: { activeExtensions: [], groups: {}, scores: currentDiagnostics, context: currentContext }
      }));
    } catch {
      // The static Essential directory remains available even if event delivery fails.
    }
  }

  function schedule() {
    if (!running || scheduled) return;
    scheduled = true;
    page.dataset.centralizerState = "evaluating";
    const requestFrame = windowRef.requestAnimationFrame ||
      (callback => windowRef.setTimeout(callback, 16));
    animationFrame = requestFrame(() => {
      scheduled = false;
      void evaluate().catch(error => restoreEssentialContent(error));
    });
  }

  function handleInterfaceReady() {
    if (!running) return;
    schedule();
  }

  function registerGroup(id, options) {
    registry.registerGroup(id, options);
    if (running) schedule();
    return api;
  }

  function registerExtension(definition) {
    registry.registerExtension(definition);
    if (running) schedule();
    return api;
  }

  function start() {
    if (running) return api;
    running = true;
    page.dataset.centralizerState = "evaluating";
    auditMode = documentRef.documentElement.dataset.centralizerAudit === "true" || new URLSearchParams(windowRef.location?.search || "").get("centralizerAudit") === "1";
    if (auditMode) windowRef.__SOUTHSTABR_CENTRALIZER__ = api;
    windowRef.addEventListener("southstabr:interface-ready", handleInterfaceReady);
    observer.start();
    schedule();
    return api;
  }

  function setExtensionEnabled(id, enabled) {
    const extension = registry.getExtension(id);
    if (!extension) return false;

    if (enabled) disabled.delete(id);
    else disabled.add(id);
    schedule();
    return true;
  }

  // A failed stylesheet is isolated from content selection. This explicit
  // recovery hook permits a later retry after a temporary network outage.
  function retryFailedStylesheets() {
    if (!failedStylesheets.size) return 0;
    const paths = [...failedStylesheets];
    paths.forEach(path => {
      failedStylesheets.delete(path);
      stylesheetLoads.delete(path);
      stylesheetStates.set(path, { state: "retrying", requestedAt: Date.now() });
      documentRef.querySelectorAll("link[data-centralizer-stylesheet]").forEach(link => {
        if (link.dataset.centralizerStylesheet === path) link.remove();
      });
    });
    schedule();
    return paths.length;
  }

  function destroy() {
    running = false;
    generation++;
    if (animationFrame) {
      const cancelFrame = windowRef.cancelAnimationFrame || windowRef.clearTimeout;
      cancelFrame?.call(windowRef, animationFrame);
    }
    observer.destroy();
    windowRef.removeEventListener("southstabr:interface-ready", handleInterfaceReady);
    if (windowRef.__SOUTHSTABR_CENTRALIZER__ === api) delete windowRef.__SOUTHSTABR_CENTRALIZER__;
    scheduled = false;
    page.dataset.centralizerState = "stopped";
  }

  const api = {
    registerGroup,
    registerExtension,
    start,
    schedule,
    setExtensionEnabled,
    retryFailedStylesheets,
    getState: () => ({
      activeExtensions: [...currentSelection.activeIds],
      groups: currentSelection.groupSelections,
      context: currentContext,
      stylesheets: Object.fromEntries(stylesheetStates),
      failedStylesheets: [...failedStylesheets],
      fallback: page.dataset.centralizerFallback || null,
      diagnostics: currentDiagnostics
    }),
    getDiagnostics: () => currentDiagnostics,
    destroy
  };
  return api;
}
