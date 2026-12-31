/**
 * Auth presentation catalogue.
 * Selects a layout from the physical device profile, not the browser's requested viewport.
 */

export function resolveAuthPresentationProfile(context = {}) {
  if (context.deviceClass === "handheld") return "handheld";
  if (context.deviceClass === "tablet") return "tablet";
  if (context.deviceClass === "computer") {
    return Number(context.width) >= 920 && Number(context.viewportRatio) >= 0.92 ? "wide" : "tablet";
  }
  return "tablet";
}

export function createAuthExtensionDefinitions() {
  const definitions = [
    ["A1", "handheld", 100, "/assets/css/extensions/auth-handheld.css?v=20261231-registration-polish-r1"],
    ["A2", "tablet", 82, "/assets/css/extensions/auth-tablet.css?v=20261230-auth-centralizer-r5"],
    ["A3", "wide", 76, "/assets/css/extensions/auth-wide.css?v=20261230-auth-centralizer-r5"]
  ];

  return definitions.map(([id, profile, priority, stylesheet]) => ({
    id,
    group: "A",
    priority,
    informationValue: 82,
    legibility: 98,
    min: { width: 1, height: 1 },
    cost: { width: 1, height: 1, region: "main" },
    when: context => resolveAuthPresentationProfile(context) === profile,
    stylesheet
  }));
}
