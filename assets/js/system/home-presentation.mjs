/**
 * Home-specific extension catalogue.
 * The Centralizer remains generic; this file owns page priorities and costs.
 */
export function registerHomePresentation(centralizer) {
  centralizer.registerGroup("product-showcase", {
    exclusive: true, maxActive: 1, priority: 100,
    fallbackId: "product-directory", switchMargin: 5
  });

  centralizer.registerExtension({
    id: "product-preview",
    group: "product-showcase",
    target: ".preview-wrap",
    priority: 96,
    min: { width: 280, height: 420 },
    cost: { width: 690, height: 610, spacing: { inline: 64, block: 44 } },
    stylesheet: "/assets/css/extensions/home-experience.css?v=20261227-centralizer-v2",
    replaces: ["product-directory"]
  });

  centralizer.registerExtension({
    id: "product-directory",
    group: "product-showcase",
    target: ".home-products",
    priority: 84,
    min: { width: 520, height: 260 },
    cost: { width: 680, height: 370, spacing: { inline: 56, block: 32 } },
    stylesheet: "/assets/css/extensions/home-directory.css?v=20261227-centralizer-v1",
    essentialFallback: true,
    replaces: ["product-preview"]
  });

  // Group B is reserved for optional footer details. Legal links remain Essential.
  centralizer.registerGroup("footer-details", {
    exclusive: false, maxActive: 1, priority: 20, tier: "B"
  });
  centralizer.registerExtension({
    id: "footer-copyright",
    group: "footer-details",
    target: ".footer-copy",
    measureFrom: "footer",
    priority: 10,
    min: { width: 560, height: 24 },
    cost: { width: 520, height: 24, spacing: { inline: 32, block: 0 } },
    when: context => context.footerWidth >= context.footerLinksWidth + 182
  });

  centralizer.registerGroup("preview-content", { exclusive: false, maxActive: 1, priority: 60 });
  centralizer.registerExtension({
    id: "preview-secondary-tabs",
    group: "preview-content",
    target: ".preview-tab[data-content-priority='secondary']",
    priority: 52,
    min: { width: 540, height: 390 },
    cost: { width: 360, height: 48, spacing: { inline: 16, block: 10 } },
    requires: ["product-preview"],
    stylesheet: "/assets/css/extensions/home-experience.css?v=20261227-centralizer-v2",
    focusFallback: "#preview-tab-dictionary"
  });

  centralizer.registerGroup("visual-details", { exclusive: false, maxActive: 1, priority: 40 });
  centralizer.registerExtension({
    id: "preview-atmosphere",
    group: "visual-details",
    target: ".preview-orbit, .preview-spark",
    priority: 24,
    min: { width: 940, height: 620 },
    cost: { width: 520, height: 140, spacing: { inline: 64, block: 28 } },
    requires: ["product-preview"],
    stylesheet: "/assets/css/extensions/home-experience.css?v=20261227-centralizer-v2"
  });

  return centralizer;
}
