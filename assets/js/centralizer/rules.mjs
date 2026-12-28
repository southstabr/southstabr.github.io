/**
 * CENTRALIZER RULES
 * Pure, deterministic extension scoring. Group letters are identifiers only.
 */

export const finite = (value, fallback = 0) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

export const clamp = (value, min, max) =>
  Math.min(max, Math.max(min, finite(value, min)));

export const toList = value =>
  Array.isArray(value) ? value : value == null ? [] : [value];

const GROUP_ID = /^[A-Z]$/;
const EXTENSION_ID = /^([A-Z])([1-9][0-9]*)$/;

export const DEFAULT_SCORING_WEIGHTS = Object.freeze({
  space: 0.34,
  information: 0.20,
  legibility: 0.18,
  efficiency: 0.14,
  priority: 0.08,
  composition: 0.06
});

export function normaliseGroupDefinition(id, options = {}) {
  if (typeof id !== "string" || !GROUP_ID.test(id)) {
    throw new TypeError("A group identifier must be one uppercase letter from A to Z.");
  }
  const weights = Object.fromEntries(Object.entries(DEFAULT_SCORING_WEIGHTS).map(([key, fallback]) => [
    key, Math.max(0, finite(options.weights?.[key], fallback))
  ]));
  const weightTotal = Object.values(weights).reduce((sum, value) => sum + value, 0) || 1;
  for (const key of Object.keys(weights)) weights[key] = Math.max(0, finite(weights[key])) / weightTotal;
  return {
    id,
    exclusive: options.exclusive !== false,
    maxActive: Math.max(1, Math.floor(finite(options.maxActive, 1))),
    priority: finite(options.priority),
    minScore: clamp(options.minScore ?? 42, 0, 100),
    switchMargin: Math.max(0, finite(options.switchMargin, 5)),
    weights,
    apply: typeof options.apply === "function" ? options.apply : null
  };
}

export function normaliseExtensionDefinition(definition, registeredGroups) {
  if (!definition || typeof definition !== "object") {
    throw new TypeError("An extension requires a definition object.");
  }
  const id = definition.id;
  const group = definition.group;
  const match = typeof id === "string" ? id.match(EXTENSION_ID) : null;
  if (!match || match[1] !== group) {
    throw new TypeError("Extension identifiers must use their group letter, such as A1 or B2.");
  }
  if (!registeredGroups.has(group)) {
    throw new TypeError("Register group " + group + " before registering extension " + id + ".");
  }
  if (definition.target != null && typeof definition.target !== "string") {
    throw new TypeError("An extension target must be a CSS selector string.");
  }
  return {
    ...definition,
    id,
    group,
    priority: finite(definition.priority),
    informationValue: clamp(definition.informationValue ?? 50, 0, 100),
    legibility: clamp(definition.legibility ?? 100, 0, 100),
    min: {
      width: Math.max(0, finite(definition.min?.width)),
      height: Math.max(0, finite(definition.min?.height))
    },
    cost: {
      width: Math.max(0, finite(definition.cost?.width)),
      height: Math.max(0, finite(definition.cost?.height)),
      spacing: {
        inline: Math.max(0, finite(definition.cost?.spacing?.inline)),
        block: Math.max(0, finite(definition.cost?.spacing?.block))
      },
      region: definition.cost?.region || (definition.measureFrom === "footer" ? "footer" : "main"),
      parent: definition.cost?.parent || null,
      scoreWeight: clamp(definition.cost?.scoreWeight ?? (definition.cost?.parent ? 0 : 1), 0, 1)
    },
    requires: toList(definition.requires),
    requiresAny: toList(definition.requiresAny),
    conflictsWith: toList(definition.conflictsWith),
    replaces: toList(definition.replaces),
    compatibleWith: Array.isArray(definition.compatibleWith)
      ? [...definition.compatibleWith]
      : null
  };
}

/** Desktop-only proportional expansion, capped at 20% above 1280px. */
export function calculateDesktopExpansion(width, deviceClass = "computer") {
  if (!["computer", "desktop"].includes(deviceClass)) return 1;
  return clamp(1 + (Math.max(0, finite(width)) - 1280) / 640 * 0.2, 1, 1.2);
}

/**
 * Explains one candidate using observed available geometry and a measured cost
 * when available. Hidden alternatives use their validated catalogue estimate.
 */
export function explainExtension(extension, context = {}, weights = {}) {
  const footer = extension?.measureFrom === "footer" || extension?.cost?.region === "footer";
  const region = footer ? "footer" : (extension?.cost?.region || "main");
  const availableWidth = Math.max(0, finite(
    region === "footer" ? context.footerWidth : context.width
  ));
  const availableHeight = Math.max(0, finite(
    region === "footer" ? context.footerHeight : context.height
  ));
  const measurement = context.measurements?.[extension?.id];
  const estimate = extension?.cost || {};
  const spacing = estimate.spacing || {};
  const source = measurement && measurement.width > 0 && measurement.height > 0
    ? "observed"
    : "validated-estimate";
  const requiredWidth = Math.max(1, finite(source === "observed" ? measurement.width : estimate.width) + finite(spacing.inline));
  const requiredHeight = Math.max(1, finite(source === "observed" ? measurement.height : estimate.height) + finite(spacing.block));
  const requiredArea = requiredWidth * requiredHeight;
  const availableArea = availableWidth * availableHeight;
  const minWidth = Math.max(0, finite(extension?.min?.width));
  const minHeight = Math.max(0, finite(extension?.min?.height));
  const reasons = [];

  if (availableWidth + 0.5 < minWidth) reasons.push("available-width-below-minimum");
  if (availableHeight + 0.5 < minHeight) reasons.push("available-height-below-minimum");
  if (typeof extension?.when === "function") {
    try {
      if (!extension.when(context)) reasons.push("catalogue-condition-not-met");
    } catch {
      reasons.push("catalogue-condition-threw");
    }
  }

  const feasible = reasons.length === 0;
  const widthFit = clamp(availableWidth / requiredWidth, 0, 1);
  const heightFit = clamp(availableHeight / requiredHeight, 0, 1);
  const areaFit = clamp(availableArea / requiredArea, 0, 1);
  const space = 100 * (widthFit * 0.30 + heightFit * 0.40 + areaFit * 0.30);
  const efficiency = 100 * clamp(1 - requiredArea / Math.max(1, availableArea * 2.5), 0, 1);
  const widthDeficit = Math.max(0, 1 - widthFit);
  const heightDeficit = Math.max(0, 1 - heightFit);
  const areaDeficit = Math.max(0, 1 - areaFit);
  const composition = 100 * (1 - (
    widthDeficit * 0.30 + heightDeficit * 0.45 + areaDeficit * 0.25
  ));
  const configuredWeights = Object.fromEntries(Object.entries(DEFAULT_SCORING_WEIGHTS).map(([key, fallback]) => [
    key, Math.max(0, finite(extension?.weights?.[key], finite(weights?.[key], fallback)))
  ]));
  const totalWeight = Object.values(configuredWeights).reduce((sum, value) => sum + value, 0) || 1;
  const normalised = Object.fromEntries(Object.entries(configuredWeights).map(([key, value]) => [
    key, Math.max(0, finite(value)) / totalWeight
  ]));
  const metrics = {
    space,
    information: clamp(extension?.informationValue ?? 50, 0, 100),
    legibility: clamp(extension?.legibility ?? 100, 0, 100),
    efficiency,
    priority: clamp(extension?.priority, 0, 100),
    composition
  };
  const score = Object.entries(metrics).reduce((sum, [key, value]) =>
    sum + value * finite(normalised[key]), 0
  );

  return {
    id: extension?.id,
    feasible,
    reasons,
    score: feasible ? score : Number.NEGATIVE_INFINITY,
    metrics,
    cost: {
      region,
      source,
      width: requiredWidth,
      height: requiredHeight,
      area: requiredArea,
      availableWidth,
      availableHeight,
      availableArea
    }
  };
}

/** Numeric compatibility helper retained for callers and unit tests. */
export function scoreExtension(extension, context, weights) {
  return explainExtension(extension, context, weights).score;
}
