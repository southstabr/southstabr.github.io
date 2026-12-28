/**
 * CENTRALIZER
 * Browser adapter for the generic registry and pure evaluator.
 * Essential markup and styles are deliberately outside this module.
 */
import { createRegistry } from "./registry.mjs?v=20261228-centralizer-v13";
import { selectExtensions } from "./evaluator.mjs?v=20261228-centralizer-v13";
import { calculateDesktopExpansion, finite } from "./rules.mjs?v=20261228-centralizer-v13";
import { createPresentationObserver } from "./observer.mjs?v=20261228-centralizer-v13";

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

  const observer = createPresentationObserver({
    region,
    footer: page.querySelector(".site-footer"),
    windowRef,
    documentRef,
    onChange: schedule
  });

  function measureSingleLine(element, footer) {
    if (!element || !footer) return 0;

    const clone = element.cloneNode(true);
    clone.hidden = false;
    clone.removeAttribute("hidden");
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach(child => child.removeAttribute("id"));
    clone.setAttribute("aria-hidden", "true");
    Object.assign(clone.style, {
      position: "fixed",
      left: "-10000px",
      top: "0",
      display: "inline-flex",
      width: "max-content",
      maxWidth: "none",
      flex: "none",
      flexWrap: "nowrap",
      margin: "0",
      visibility: "hidden",
      pointerEvents: "none"
    });
    clone.style.setProperty("display", "inline-flex", "important");
    clone.style.setProperty("width", "max-content", "important");
    clone.style.setProperty("max-width", "none", "important");
    clone.style.setProperty("flex-wrap", "nowrap", "important");
    footer.append(clone);
    const width = Math.max(0, finite(clone.getBoundingClientRect().width));
    clone.remove();
    return width;
  }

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
    const footerLinks = page.querySelector(".footer-links");
    const footerLinksWidth = measureSingleLine(footerLinks, footer);
    const footerCopyWidth = measureSingleLine(page.querySelector(".footer-copy"), footer);
    const footerInlineGap = Math.max(0, finite(parseFloat(footerStyle?.columnGap)));
    const viewportWidth = finite(root.clientWidth, finite(windowRef.innerWidth));
    const desktopExpansion = calculateDesktopExpansion(viewportWidth, deviceClass);
    const geometryKey = [width, height, footerWidth].map(value => Math.round(value * 10) / 10).join(":");

    return {
      width,
      height,
      footerWidth,
      footerHeight,
      footerLinksWidth,
      footerCopyWidth,
      footerInlineGap,
      measurements: { B1: { width: footerLinksWidth + footerCopyWidth + footerInlineGap, height: 24, source: "observed-footer-content" } },
      geometryKey,
      desktopExpansion,
      layoutWidth,
      viewportHeight: availableViewportHeight,
      deviceClass,
      viewportProfile: root.dataset.viewportProfile || "unknown",
      layoutFlow: root.dataset.layoutFlow || "unknown",
      theme: root.dataset.theme || "light",
      language: root.lang || "en-CA",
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
      return ready;
    }

    const promise = new Promise(resolve => {
      const link = documentRef.createElement("link");
      link.rel = "stylesheet";
      link.href = path;
      link.dataset.centralizerStylesheet = path;
      link.dataset.loadState = "loading";
      link.onload = () => {
        link.dataset.loadState = "loaded";
        resolve(true);
      };
      link.onerror = () => {
        link.dataset.loadState = "failed";
        link.remove();
        failedStylesheets.add(path);
        resolve(false);
      };
      documentRef.head.append(link);
    });

    stylesheetLoads.set(path, promise);
    return promise;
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
      change.element.hidden = !change.enabled;
      if (change.enabled) change.element.dataset.extensionActive = change.extension.id;
      else delete change.element.dataset.extensionActive;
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

    const footer = page.querySelector(".site-footer");
    if (footer) footer.dataset.copyrightState = active.has("B1") ? "visible" : "hidden";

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
    if (region && region.scrollWidth > region.clientWidth + 1) {
      issues.push({ region: "main-content-overflow", extensionIds: registry.getExtensions().filter(extension => active.has(extension.id) && extension.cost?.region !== "footer" && extension.measureFrom !== "footer").map(extension => extension.id) });
    }
    if (footer && footer.scrollWidth > footer.clientWidth + 1) issues.push({ region: "footer-overflow", extensionIds: active.has("B1") ? ["B1"] : [] });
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

  function schedule() {
    if (!running || scheduled) return;
    scheduled = true;
    page.dataset.centralizerState = "evaluating";
    const requestFrame = windowRef.requestAnimationFrame ||
      (callback => windowRef.setTimeout(callback, 16));
    animationFrame = requestFrame(() => {
      scheduled = false;
      void evaluate();
    });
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

  function destroy() {
    running = false;
    generation++;
    if (animationFrame) {
      const cancelFrame = windowRef.cancelAnimationFrame || windowRef.clearTimeout;
      cancelFrame?.call(windowRef, animationFrame);
    }
    observer.destroy();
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
    getState: () => ({
      activeExtensions: [...currentSelection.activeIds],
      groups: currentSelection.groupSelections,
      context: currentContext,
      diagnostics: currentDiagnostics
    }),
    getDiagnostics: () => currentDiagnostics,
    destroy
  };
  return api;
}
