/**
 * SOUTHSTABR homepage extension catalogue.
 * The letters are local identifiers, not universal content categories.
 */
export function registerHomePresentation(centralizer) {
  centralizer.registerGroup("A", {
    exclusive: true,
    maxActive: 1,
    priority: 100,
    switchMargin: 2,
    minScore: 42,
    weights: { space: 0.34, information: 0.22, legibility: 0.16, efficiency: 0.12, priority: 0.10, composition: 0.06 },
    apply: (selected, page) => {
      const directory = page.querySelector(".home-products");
      const previewSelected = selected.includes("A1");
      // The product directory is Essential content. A2 enhances its presentation,
      // but an empty Group A must not remove the four product destinations.
      if (!previewSelected && directory) directory.hidden = false;
      page.dataset.productShowcase = previewSelected ? "preview" : "directory";
    }
  });

  centralizer.registerExtension({
    id: "A1",
    group: "A",
    target: ".preview-wrap",
    priority: 96,
    informationValue: 100,
    legibility: 94,
    min: { width: 280, height: 420 },
    cost: { width: 690, height: 610, spacing: { inline: 64, block: 44 } },
    stylesheet: "/assets/css/extensions/home-experience.css?v=20261228-responsive-v1",
    // A real handheld keeps the same product directory in both browser modes.
    // A desktop-site User-Agent must not promote it to the preview layout.
    when: context => context.deviceClass !== "handheld",
    replaces: ["A2"]
  });

  centralizer.registerExtension({
    id: "A2",
    group: "A",
    target: ".home-products",
    priority: 84,
    informationValue: 88,
    legibility: 96,
    min: { width: 280, height: 260 },
    cost: { width: 680, height: 370, spacing: { inline: 56, block: 32 } },
    stylesheet: "/assets/css/extensions/home-directory.css?v=20261228-responsive-v1",
    stylesheetRequired: false,
    replaces: ["A1"]
  });

  centralizer.registerGroup("B", {
    exclusive: true,
    maxActive: 1,
    priority: 20
  });
  centralizer.registerExtension({
    id: "B1",
    group: "B",
    target: ".footer-copy",
    measureFrom: "footer",
    priority: 10,
    informationValue: 22,
    legibility: 100,
    min: { width: 1, height: 20 },
    cost: { width: 164, height: 24, spacing: { inline: 12, block: 0 } },
    when: context =>
      context.footerWidth >=
      context.footerLinksWidth + context.footerCopyWidth + context.footerInlineGap + 56
  });

  centralizer.registerGroup("C", {
    exclusive: true,
    maxActive: 1,
    priority: 60
  });
  centralizer.registerExtension({
    id: "C1",
    group: "C",
    target: ".preview-tab[data-content-priority='secondary']",
    priority: 52,
    informationValue: 64,
    legibility: 90,
    min: { width: 280, height: 390 },
    cost: { width: 360, height: 48, spacing: { inline: 16, block: 10 }, parent: "A1" },
    requires: ["A1"],
    stylesheet: "/assets/css/extensions/home-experience.css?v=20261228-responsive-v1",
    focusFallback: "#preview-tab-dictionary"
  });

  centralizer.registerGroup("D", {
    exclusive: true,
    maxActive: 1,
    priority: 40
  });
  centralizer.registerExtension({
    id: "D1",
    group: "D",
    target: ".preview-orbit, .preview-spark",
    priority: 24,
    informationValue: 8,
    legibility: 100,
    min: { width: 940, height: 620 },
    cost: { width: 520, height: 140, spacing: { inline: 64, block: 28 }, parent: "A1" },
    requires: ["A1"],
    stylesheet: "/assets/css/extensions/home-experience.css?v=20261228-responsive-v1"
  });

  return centralizer;
}
