/**
 * CENTRALIZER
 * Generic coordinator for optional presentation extensions.
 * Essential markup and styles are deliberately outside this module.
 */
const toList = value => Array.isArray(value) ? value : value == null ? [] : [value];
const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Desktop-only proportional expansion, capped at 20% above the 1280px baseline. */
export function calculateDesktopExpansion(width, deviceClass = "desktop") {
  if (deviceClass === "handheld" || deviceClass === "tablet") return 1;
  return clamp(1 + (Math.max(0, finite(width)) - 1280) / 640 * 0.2, 1, 1.2);
}

export function scoreExtension(extension, context) {
  const width = Math.max(0, finite(extension?.measureFrom === "footer" ? context?.footerWidth : context?.width));
  const height = Math.max(0, finite(extension?.measureFrom === "footer" ? context?.footerHeight : context?.height));
  const minWidth = Math.max(0, finite(extension?.min?.width));
  const minHeight = Math.max(0, finite(extension?.min?.height));
  if (width + 0.5 < minWidth || height + 0.5 < minHeight) return Number.NEGATIVE_INFINITY;

  if (typeof extension?.when === "function") {
    try {
      if (!extension.when(context)) return Number.NEGATIVE_INFINITY;
    } catch {
      return Number.NEGATIVE_INFINITY;
    }
  }

  const cost = extension?.cost || {};
  const spacing = cost.spacing || {};
  const requiredWidth = Math.max(1, finite(cost.width) + finite(spacing.inline));
  const requiredHeight = Math.max(1, finite(cost.height) + finite(spacing.block));
  const widthFit = clamp(width / requiredWidth, 0, 1.25);
  const heightFit = clamp(height / requiredHeight, 0, 1.25);
  const areaFit = clamp((width * height) / (requiredWidth * requiredHeight), 0, 1.25);
  const widthDeficit = Math.max(0, (requiredWidth - width) / requiredWidth);
  const heightDeficit = Math.max(0, (requiredHeight - height) / requiredHeight);
  const areaDeficit = Math.max(0, (requiredWidth * requiredHeight - width * height) / (requiredWidth * requiredHeight));

  return finite(extension.priority) +
    widthFit * 14 +
    heightFit * 14 +
    areaFit * 10 -
    widthDeficit * 18 -
    heightDeficit * 24 -
    areaDeficit * 14;
}

function dependenciesSatisfied(extension, selected) {
  const required = toList(extension.requires);
  const requiredAny = toList(extension.requiresAny);
  if (!required.every(id => selected.has(id))) return false;
  return requiredAny.length === 0 || requiredAny.some(id => selected.has(id));
}

function compatibleWithSelection(extension, selected, definitions) {
  const declared = Array.isArray(extension.compatibleWith) ? new Set(extension.compatibleWith) : null;
  for (const selectedId of selected) {
    const other = definitions.get(selectedId);
    if (!other) continue;
    if (toList(extension.conflictsWith).includes(selectedId)) return false;
    if (toList(other.conflictsWith).includes(extension.id)) return false;
    if (toList(extension.replaces).includes(selectedId) || toList(other.replaces).includes(extension.id)) return false;
    if (declared && !declared.has(selectedId)) return false;
    if (Array.isArray(other.compatibleWith) && !other.compatibleWith.includes(extension.id)) return false;
  }
  return true;
}

/**
 * Pure selection function, exported for unit tests and future page catalogues.
 * Dependencies should point to groups with equal or higher group priority.
 */
export function selectExtensions(groups, extensions, context, previousSelections = {}, disabled = new Set()) {
  const definitions = new Map(extensions.map(extension => [extension.id, extension]));
  const selected = new Set();
  const groupSelections = {};
  const diagnostics = {};
  const groupList = [...groups].sort((a, b) => finite(b.priority) - finite(a.priority));

  for (const group of groupList) {
    const candidates = extensions
      .filter(extension => extension.group === group.id && extension.enabled !== false && !disabled.has(extension.id))
      .map(extension => ({ extension, score: scoreExtension(extension, context) }))
      .filter(item => Number.isFinite(item.score))
      .filter(item => dependenciesSatisfied(item.extension, selected))
      .filter(item => compatibleWithSelection(item.extension, selected, definitions))
      .sort((a, b) => b.score - a.score || finite(b.extension.priority) - finite(a.extension.priority));

    diagnostics[group.id] = candidates.map(item => ({ id: item.extension.id, score: item.score }));
    const chosen = [];
    const previousValue = previousSelections[group.id];
    const previousId = Array.isArray(previousValue) ? previousValue[0] : previousValue;
    const previousCandidate = candidates.find(item => item.extension.id === previousId);

    if (group.exclusive !== false) {
      let winner = candidates[0] || null;
      const margin = Math.max(0, finite(group.switchMargin, 4));
      if (previousCandidate && winner && winner.extension.id !== previousCandidate.extension.id &&
          previousCandidate.score >= winner.score - margin) {
        winner = previousCandidate;
      }
      if (winner) chosen.push(winner.extension);
    } else {
      const maxActive = Math.max(1, Math.floor(finite(group.maxActive, candidates.length || 1)));
      for (const item of candidates) {
        if (chosen.length >= maxActive) break;
        const alreadySelected = new Set([...selected, ...chosen.map(extension => extension.id)]);
        if (compatibleWithSelection(item.extension, alreadySelected, definitions)) chosen.push(item.extension);
      }
    }

    if (!chosen.length && group.fallbackId) {
      const fallback = definitions.get(group.fallbackId);
      chosen.push(fallback || { id: group.fallbackId, group: group.id, essentialFallback: true });
    }

    groupSelections[group.id] = chosen.map(extension => extension.id);
    chosen.forEach(extension => selected.add(extension.id));
  }

  return { activeIds: [...selected], groupSelections, diagnostics };
}

export function createCentralizer({ page, region, windowRef = globalThis.window, documentRef = globalThis.document } = {}) {
  if (!page || !region || !windowRef || !documentRef) {
    throw new TypeError("CENTRALIZER requires a page, a measurement region, window and document.");
  }

  const groups = new Map();
  const extensions = new Map();
  const disabled = new Set();
  const failedStylesheets = new Set();
  const stylesheetLoads = new Map();
  const listeners = [];
  let resizeObserver = null;
  let mutationObserver = null;
  let running = false;
  let scheduled = false;
  let generation = 0;
  let animationFrame = 0;
  let currentSelection = { activeIds: [], groupSelections: {}, diagnostics: {} };
  let currentContext = null;

  function registerGroup(id, options = {}) {
    if (!id || typeof id !== "string") throw new TypeError("A presentation group requires an identifier.");
    groups.set(id, {
      id,
      exclusive: options.exclusive !== false,
      maxActive: options.maxActive ?? 1,
      priority: finite(options.priority),
      fallbackId: options.fallbackId || null,
      switchMargin: options.switchMargin ?? 4,
      tier: options.tier === "B" ? "B" : "A"
    });
    if (running) schedule();
    return api;
  }

  function registerExtension(definition) {
    if (!definition?.id || typeof definition.id !== "string") {
      throw new TypeError("Every presentation extension requires a unique identifier.");
    }
    if (extensions.has(definition.id)) throw new Error("Duplicate extension identifier: " + definition.id);
    const groupId = definition.group || "supplementary-content";
    if (!groups.has(groupId)) registerGroup(groupId, { priority: 0, exclusive: false, maxActive: 1 });
    extensions.set(definition.id, {
      ...definition,
      group: groupId,
      priority: finite(definition.priority),
      min: { width: finite(definition.min?.width), height: finite(definition.min?.height) },
      cost: {
        width: finite(definition.cost?.width),
        height: finite(definition.cost?.height),
        spacing: {
          inline: finite(definition.cost?.spacing?.inline),
          block: finite(definition.cost?.spacing?.block)
        }
      },
      requires: toList(definition.requires),
      requiresAny: toList(definition.requiresAny),
      conflictsWith: toList(definition.conflictsWith),
      replaces: toList(definition.replaces)
    });
    if (running) schedule();
    return api;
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
    const availableViewportHeight = deviceClass === "handheld" && Number.isFinite(physicalHeight) && physicalHeight > 0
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
    const footerLinksWidth = Math.max(0, finite(page.querySelector(".footer-links")?.getBoundingClientRect().width));
    const desktopExpansion = calculateDesktopExpansion(finite(root.clientWidth, finite(windowRef.innerWidth)), deviceClass);

    return {
      width,
      height,
      footerWidth,
      footerHeight,
      footerLinksWidth,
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
      link.dataset.centralizerStylesheet === path && link.dataset.loadState === "loaded"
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
    for (const extension of extensions.values()) {
      if (!extension.target) continue;
      let targets = [];
      try {
        targets = [...page.querySelectorAll(extension.target)];
      } catch {
        continue;
      }
      for (const element of targets) changes.push({ element, extension, enabled: active.has(extension.id) });
    }

    const activeElement = documentRef.activeElement;
    const focusLoss = changes.find(change => !change.enabled && activeElement && change.element.contains(activeElement));
    if (focusLoss) {
      const fallback = focusLoss.extension.focusFallback
        ? page.querySelector(focusLoss.extension.focusFallback)
        : page.querySelector("[data-extension-focus-fallback]");
      if (fallback && typeof fallback.focus === "function") fallback.focus({ preventScroll: true });
    }

    for (const change of changes) {
      change.element.hidden = !change.enabled;
      if (change.enabled) change.element.dataset.extensionActive = change.extension.id;
      else delete change.element.dataset.extensionActive;
    }

    const showcase = selection.groupSelections["product-showcase"] || [];
    page.dataset.productShowcase = showcase.includes("product-preview") ? "preview" : "directory";
    page.dataset.centralizerActive = selection.activeIds.join(" ");
    page.dataset.centralizerReady = "true";
    page.dataset.centralizerState = "ready";
    page.dataset.adaptiveContentReady = "true";
    page.style.setProperty("--home-desktop-expansion", String(context.desktopExpansion || 1));
    page.dataset.centralizerRevision = String(finite(page.dataset.centralizerRevision) + 1);
    currentSelection = selection;
    currentContext = context;

    page.dispatchEvent(new windowRef.CustomEvent("southstar:centralizerchange", {
      detail: {
        activeExtensions: [...selection.activeIds],
        groups: selection.groupSelections,
        scores: selection.diagnostics,
        context
      }
    }));
  }

  async function evaluate() {
    if (!running) return;
    const runId = ++generation;
    const context = readContext();
    const unavailable = new Set(disabled);
    for (const extension of extensions.values()) {
      if (extension.stylesheet && failedStylesheets.has(extension.stylesheet)) unavailable.add(extension.id);
    }

    const selection = selectExtensions(
      [...groups.values()],
      [...extensions.values()],
      context,
      currentSelection.groupSelections,
      unavailable
    );
    const stylesheets = [...new Set(selection.activeIds.map(id => extensions.get(id)?.stylesheet).filter(Boolean))];
    const results = await Promise.all(stylesheets.map(loadStylesheet));
    if (!running || runId !== generation) return;
    if (results.some(loaded => !loaded)) {
      schedule();
      return;
    }
    applySelection(selection, context);
  }

  function schedule() {
    if (!running || scheduled) return;
    scheduled = true;
    page.dataset.centralizerState = "evaluating";
    const requestFrame = windowRef.requestAnimationFrame || (callback => windowRef.setTimeout(callback, 16));
    animationFrame = requestFrame(() => {
      scheduled = false;
      void evaluate();
    });
  }

  function listen(target, eventName, handler, options) {
    target?.addEventListener?.(eventName, handler, options);
    listeners.push(() => target?.removeEventListener?.(eventName, handler, options));
  }

  function start() {
    if (running) return api;
    running = true;
    page.dataset.centralizerState = "evaluating";
    if ("ResizeObserver" in windowRef) {
      resizeObserver = new windowRef.ResizeObserver(schedule);
      resizeObserver.observe(region);
      const footer = page.querySelector(".site-footer");
      if (footer && footer !== region) resizeObserver.observe(footer);
    }
    if ("MutationObserver" in windowRef) {
      mutationObserver = new windowRef.MutationObserver(schedule);
      mutationObserver.observe(documentRef.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme", "lang"]
      });
    }
    listen(windowRef, "resize", schedule, { passive: true });
    listen(windowRef, "orientationchange", schedule, { passive: true });
    listen(windowRef.visualViewport, "resize", schedule, { passive: true });
    listen(windowRef, "southstar:viewportcompatibilitychange", schedule);
    listen(windowRef, "southstar:languagechange", schedule);
    listen(windowRef, "pageshow", schedule);
    schedule();
    return api;
  }

  function setExtensionEnabled(id, enabled) {
    const extension = extensions.get(id);
    if (!extension) return false;
    const protectedFallback = [...groups.values()].some(group => group.fallbackId === id) || extension.essentialFallback === true;
    if (protectedFallback && !enabled) return false;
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
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();
    listeners.splice(0).forEach(remove => remove());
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
      context: currentContext
    }),
    destroy
  };
  return api;
}
