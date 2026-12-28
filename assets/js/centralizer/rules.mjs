/**
 * CENTRALIZER RULES
 * Validates registration metadata and scores viable presentation extensions.
 * Group letters are identifiers only; this module assigns them no meaning.
 */
export const finite = (value, fallback = 0) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

export const clamp = (value, min, max) =>
  Math.min(max, Math.max(min, finite(value, min)));

export const toList = value =>
  Array.isArray(value) ? value : value == null ? [] : [value];

const GROUP_ID = /^[A-Z]$/;
const EXTENSION_ID = /^([A-Z])([1-9][0-9]*)$/;

export function normaliseGroupDefinition(id, options = {}) {
  if (typeof id !== "string" || !GROUP_ID.test(id)) {
    throw new TypeError("A group identifier must be one uppercase letter from A to Z.");
  }
  const fallbackId = options.fallbackId || null;
  if (fallbackId && (!EXTENSION_ID.test(fallbackId) || fallbackId[0] !== id)) {
    throw new TypeError("A group's fallback must belong to the same letter group.");
  }
  return {
    id,
    exclusive: options.exclusive !== false,
    maxActive: Math.max(1, Math.floor(finite(options.maxActive, 1))),
    priority: finite(options.priority),
    fallbackId,
    switchMargin: Math.max(0, finite(options.switchMargin, 4)),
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
      }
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

/** Scores the actual dimensions, minimums, information value and legibility. */
export function scoreExtension(extension, context) {
  const footer = extension?.measureFrom === "footer";
  const width = Math.max(0, finite(footer ? context?.footerWidth : context?.width));
  const height = Math.max(0, finite(footer ? context?.footerHeight : context?.height));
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
  const requiredArea = requiredWidth * requiredHeight;
  const availableArea = width * height;
  const widthFit = clamp(width / requiredWidth, 0, 1.25);
  const heightFit = clamp(height / requiredHeight, 0, 1.25);
  const areaFit = clamp(availableArea / requiredArea, 0, 1.25);
  const widthDeficit = Math.max(0, (requiredWidth - width) / requiredWidth);
  const heightDeficit = Math.max(0, (requiredHeight - height) / requiredHeight);
  const areaDeficit = Math.max(0, (requiredArea - availableArea) / requiredArea);
  const information = clamp(extension.informationValue ?? 50, 0, 100);
  const legibility = clamp(extension.legibility ?? 100, 0, 100);
  const informationDensity = (information + legibility) /
    Math.max(1, Math.sqrt(requiredArea / 10000));

  return finite(extension.priority) +
    information * 0.08 +
    legibility * 0.06 +
    informationDensity * 0.02 +
    widthFit * 14 +
    heightFit * 14 +
    areaFit * 10 -
    widthDeficit * 18 -
    heightDeficit * 24 -
    areaDeficit * 14;
}
