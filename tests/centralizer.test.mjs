import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  calculateDesktopExpansion,
  scoreExtension
} from "../assets/js/centralizer/rules.mjs";
import { selectExtensions } from "../assets/js/centralizer/evaluator.mjs";
import { createRegistry } from "../assets/js/centralizer/registry.mjs";

const showcaseGroups = [{
  id: "A",
  exclusive: true,
  maxActive: 1,
  priority: 100,
  fallbackId: "A2",
  switchMargin: 0
}];

const showcaseExtensions = [
  {
    id: "A1",
    group: "A",
    priority: 96,
    informationValue: 100,
    legibility: 94,
    min: { width: 280, height: 420 },
    cost: { width: 690, height: 610, spacing: { inline: 64, block: 44 } },
    replaces: ["A2"]
  },
  {
    id: "A2",
    group: "A",
    priority: 84,
    informationValue: 88,
    legibility: 96,
    min: { width: 280, height: 260 },
    cost: { width: 680, height: 370, spacing: { inline: 56, block: 32 } },
    essentialFallback: true,
    replaces: ["A1"]
  }
];

test("the interactive preview is selected at all requested handset widths", () => {
  for (const viewportWidth of [320, 360, 375, 390, 430]) {
    const result = selectExtensions(
      showcaseGroups,
      showcaseExtensions,
      { width: viewportWidth - 32, height: 740 }
    );
    assert.deepEqual(
      result.groupSelections.A,
      ["A1"],
      `Expected the preview at ${viewportWidth}px viewport width`
    );
  }
});

test("tablet and desktop decisions use available space, not a device label", () => {
  for (const [viewportWidth, contentWidth, height] of [
    [768, 736, 740],
    [1024, 992, 740],
    [1280, 1200, 680]
  ]) {
    const result = selectExtensions(
      showcaseGroups,
      showcaseExtensions,
      { width: contentWidth, height }
    );
    assert.deepEqual(result.groupSelections.A, ["A1"], `Unexpected selection at ${viewportWidth}px`);
  }
});

test("a wide but short region selects the cards presentation", () => {
  const result = selectExtensions(
    showcaseGroups,
    showcaseExtensions,
    { width: 960, height: 326 }
  );
  assert.deepEqual(result.groupSelections.A, ["A2"]);
  assert.equal(result.activeIds.includes("A1"), false);
});

test("exclusive groups never select both competing presentations", () => {
  const result = selectExtensions(
    showcaseGroups,
    showcaseExtensions,
    { width: 1200, height: 680 }
  );
  assert.equal(result.groupSelections.A.length, 1);
  assert.equal(new Set(result.groupSelections.A).size, 1);
});

test("non-exclusive groups respect their maximum simultaneous extension count", () => {
  const groups = [{ id: "C", exclusive: false, maxActive: 2, priority: 10 }];
  const extensions = [
    { id: "C1", group: "C", priority: 10, min: { width: 100, height: 100 } },
    { id: "C2", group: "C", priority: 9, min: { width: 100, height: 100 } },
    { id: "C3", group: "C", priority: 8, min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 1000, height: 800 });
  assert.deepEqual(result.groupSelections.C, ["C1", "C2"]);
});

test("dependencies and conflicts are evaluated across groups", () => {
  const groups = [
    { id: "A", exclusive: true, priority: 20 },
    { id: "B", exclusive: false, maxActive: 2, priority: 10 }
  ];
  const extensions = [
    { id: "A1", group: "A", priority: 10, min: { width: 100, height: 100 } },
    { id: "B1", group: "B", priority: 20, requires: ["A1"], min: { width: 100, height: 100 } },
    { id: "B2", group: "B", priority: 30, conflictsWith: ["A1"], min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 900, height: 700 });
  assert.ok(result.activeIds.includes("B1"));
  assert.equal(result.activeIds.includes("B2"), false);
});

test("a stability margin preserves the previous viable selection", () => {
  const groups = [{ id: "A", exclusive: true, priority: 10, switchMargin: 6 }];
  const extensions = [
    { id: "A1", group: "A", priority: 20, min: { width: 100, height: 100 } },
    { id: "A2", group: "A", priority: 23, min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(
    groups,
    extensions,
    { width: 900, height: 700 },
    { A: "A1" }
  );
  assert.deepEqual(result.groupSelections.A, ["A1"]);
});

test("the registered Essential fallback is selected when no candidate fits", () => {
  const result = selectExtensions(
    showcaseGroups,
    showcaseExtensions,
    { width: 200, height: 180 }
  );
  assert.deepEqual(result.groupSelections.A, ["A2"]);
});

test("a failed rich extension is excluded while the Essential cards remain", () => {
  const result = selectExtensions(
    showcaseGroups,
    showcaseExtensions,
    { width: 358, height: 740 },
    {},
    new Set(["A1"])
  );
  assert.deepEqual(result.groupSelections.A, ["A2"]);
  assert.equal(result.activeIds.includes("A1"), false);
});

test("minimum dimensions, estimated spacing and information value affect scoring", () => {
  const descriptor = {
    priority: 10,
    informationValue: 100,
    legibility: 100,
    min: { width: 500, height: 300 },
    cost: { width: 400, height: 200, spacing: { inline: 40, block: 20 } }
  };
  assert.equal(Number.isFinite(scoreExtension(descriptor, { width: 499, height: 500 })), false);
  assert.equal(Number.isFinite(scoreExtension(descriptor, { width: 600, height: 500 })), true);

  const informative = scoreExtension(descriptor, { width: 600, height: 500 });
  const lowValue = scoreExtension({
    ...descriptor,
    informationValue: 0,
    legibility: 20
  }, { width: 600, height: 500 });
  assert.ok(informative > lowValue);
});

test("desktop expansion is progressive, desktop-only and capped at 20%", () => {
  assert.equal(calculateDesktopExpansion(1280), 1);
  assert.equal(calculateDesktopExpansion(1440), 1.05);
  assert.equal(calculateDesktopExpansion(1600), 1.1);
  assert.equal(calculateDesktopExpansion(1920), 1.2);
  assert.equal(calculateDesktopExpansion(2560), 1.2);
  assert.equal(calculateDesktopExpansion(1920, "tablet"), 1);
  assert.equal(calculateDesktopExpansion(1920, "handheld"), 1);
  assert.equal(calculateDesktopExpansion(1920, "unknown"), 1);
});

test("the registry accepts only explicitly declared A-Z groups and matching extension IDs", () => {
  const registry = createRegistry();
  assert.throws(() => registry.registerGroup("product-showcase"), /uppercase letter/);
  registry.registerGroup("A", { exclusive: true, fallbackId: "A2" });
  assert.equal(registry.getGroups().length, 1);
  assert.equal(registry.getGroup("A").extensionCount, 0);
  assert.equal(registry.getExtensionCount("B"), null);
  assert.throws(
    () => registry.registerExtension({ id: "B1", group: "B" }),
    /Register group B/
  );
  registry.registerExtension({ id: "A2", group: "A", essentialFallback: true });
  assert.deepEqual(registry.getExtensions().map(item => item.id), ["A2"]);
  assert.equal(registry.getGroup("A").extensionCount, 1);
  assert.equal(registry.getExtensionCount("A"), 1);
  assert.throws(
    () => registry.registerExtension({ id: "A2", group: "A" }),
    /Duplicate extension/
  );
  assert.throws(
    () => registry.registerExtension({ id: "A3", group: "B" }),
    /group letter/
  );
});

test("the footer copyright is selected from measured content, translated links and available width", () => {
  const groups = [{ id: "B", exclusive: true, maxActive: 1, priority: 20 }];
  const extensions = [{
    id: "B1",
    group: "B",
    measureFrom: "footer",
    priority: 10,
    min: { width: 1, height: 20 },
    cost: { width: 164, height: 24, spacing: { inline: 12, block: 0 } },
    when: context =>
      context.footerWidth >=
      context.footerLinksWidth + context.footerCopyWidth + context.footerInlineGap + 56
  }];
  const noRoom = selectExtensions(groups, extensions, {
    footerWidth: 340, footerHeight: 76,
    footerLinksWidth: 215, footerCopyWidth: 110, footerInlineGap: 18
  });
  const enoughRoom = selectExtensions(groups, extensions, {
    footerWidth: 420, footerHeight: 76,
    footerLinksWidth: 215, footerCopyWidth: 110, footerInlineGap: 18
  });
  const translatedLinksNeedMoreRoom = selectExtensions(groups, extensions, {
    footerWidth: 420, footerHeight: 76,
    footerLinksWidth: 250, footerCopyWidth: 110, footerInlineGap: 18
  });
  assert.deepEqual(noRoom.groupSelections.B, []);
  assert.deepEqual(enoughRoom.groupSelections.B, ["B1"]);
  assert.deepEqual(translatedLinksNeedMoreRoom.groupSelections.B, []);
});

test("the homepage loads Essential CSS statically and extension styles on demand", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("/assets/css/essential/home.css"));
  assert.ok(!html.includes("/assets/css/system/home-essential.css"));
  assert.ok(html.includes('data-extension-target="A1" hidden'));
  assert.ok(html.includes('data-extension-target="A2"'));
  assert.ok(html.includes('data-extension-target="B1" hidden'));
  assert.ok(html.includes('href="/privacy/">Privacy Notice</a>'));
  assert.ok(html.includes('href="/terms/">Terms of Service</a>'));
  assert.ok(html.includes("/assets/js/system/home-experience.js"));
});

test("the homepage catalogue registers only the real groups A through D", async () => {
  const catalogue = await readFile(
    new URL("../assets/js/system/home-presentation.mjs", import.meta.url),
    "utf8"
  );
  for (const id of ["A", "B", "C", "D"]) {
    assert.ok(catalogue.includes(`registerGroup("${id}"`));
  }
  for (const id of ["E", "F", "Z"]) {
    assert.ok(!catalogue.includes(`registerGroup("${id}"`));
  }
  for (const id of ["A1", "A2", "B1", "C1", "D1"]) {
    assert.ok(catalogue.includes(`id: "${id}"`));
  }
  assert.ok(catalogue.includes('fallbackId: "A2"'));
  assert.ok(catalogue.includes('requires: ["A1"]'));
});

test("preview and directory styles remain split into focused, lazy-loaded modules", async () => {
  const previewStyles = await readFile(
    new URL("../assets/css/extensions/home-experience.css", import.meta.url),
    "utf8"
  );
  const directoryStyles = await readFile(
    new URL("../assets/css/extensions/home-directory.css", import.meta.url),
    "utf8"
  );
  const previewModules = [
    "home-preview-frame.css",
    "home-atmosphere.css",
    "home-layout.css",
    "home-adaptive-states.css",
    "home-content-theme.css",
    "home-product-samples.css",
    "home-device-composition.css",
    "home-showcase-composition.css",
    "home-desktop-expansion.css"
  ];
  const importsFrom = stylesheet =>
    [...stylesheet.matchAll(/@import url\("\.\/([^\"?]+)\?v=/g)].map(match => match[1]);
  assert.deepEqual(importsFrom(previewStyles), previewModules);
  assert.deepEqual(importsFrom(directoryStyles), [
    "home-atmosphere.css",
    "home-showcase-composition.css",
    "home-desktop-expansion.css"
  ]);
});

test("Essential footer keeps its links in a flexible row and sacrifices copyright first", async () => {
  const essential = await readFile(
    new URL("../assets/css/essential/home.css", import.meta.url),
    "utf8"
  );
  assert.ok(essential.includes(".footer-copy[hidden]"));
  const footerRules = essential.slice(essential.indexOf("/* Essential legal footer:"));
  const mobileFooter = footerRules.slice(footerRules.indexOf("@media(max-width:700px)"));
  assert.ok(footerRules.includes("flex-direction:row"));
  assert.ok(!mobileFooter.includes("flex-direction:column"));
  assert.ok(footerRules.includes("white-space:nowrap"));
});

test("the footer is measured from its own rendered content without a persistent off-screen helper", async () => {
  const engine = await readFile(
    new URL("../assets/js/centralizer/centralizer.mjs", import.meta.url),
    "utf8"
  );
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(engine.includes('measureSingleLine(page.querySelector(".footer-copy"), footer)'));
  assert.ok(!html.includes("footer-copy-measure"));
});

test("handheld preview captions retain an 11px minimum after sample styles load", async () => {
  const css = await readFile(
    new URL("../assets/css/extensions/home-device-composition.css", import.meta.url),
    "utf8"
  );
  assert.ok(css.includes('html[data-device-class="handheld"] .home-page .sample-caption'));
  assert.ok(css.includes("font-size:max(11px,.82em)"));
  assert.ok(css.includes('html[data-device-class="handheld"] .home-page .product-grid'));
  assert.ok(css.includes("grid-template-columns:minmax(0,1fr)"));
  const directory = await readFile(
    new URL("../assets/css/extensions/home-showcase-composition.css", import.meta.url),
    "utf8"
  );
  assert.ok(directory.includes('html[data-device-class="handheld"] .home-page[data-product-showcase="directory"]'));
  assert.ok(directory.includes("grid-template-columns:minmax(0,1fr)"));
});

test("the preview header overrides both compact and physical-handheld styles at 360px and below", async () => {
  const css = await readFile(
    new URL("../assets/css/extensions/home-layout.css", import.meta.url),
    "utf8"
  );
  assert.ok(css.includes("@media(max-width:360px)"));
  assert.ok(css.includes("padding-inline:6px"));
  assert.ok(css.includes('html[data-device-class="handheld"] .home-page .site-header'));
});

test("the public homepage product introduction uses Finance and Finanças rather than the retired name", async () => {
  const catalogue = await readFile(
    new URL("../assets/js/shared/language-catalogs.js", import.meta.url),
    "utf8"
  );
  const homeIntroduction = catalogue
    .split("\n")
    .find(line => line.includes("SOUTHSTABR brings together separate products"));
  assert.ok(homeIntroduction);
  assert.ok(homeIntroduction.includes("Finance, Learning and Games"));
  assert.ok(homeIntroduction.includes("Finanças, Learning e Games"));
  assert.ok(!homeIntroduction.includes("MONETA"));
});

test("the homepage experience imports the separated Centralizer engine", async () => {
  const js = await readFile(
    new URL("../assets/js/system/home-experience.js", import.meta.url),
    "utf8"
  );
  assert.ok(js.includes("../centralizer/centralizer.mjs"));
  assert.ok(js.includes('active.has("C1")'));
});



test("Essential footer centres both legal links when the optional copyright is absent", async () => {
  const essential = await readFile(new URL("../assets/css/essential/home.css", import.meta.url), "utf8");
  const extensionPaths = ["home-content-theme.css", "home-layout.css", "home-preview-frame.css", "home-atmosphere.css", "home-directory.css"];
  const extensions = await Promise.all(extensionPaths.map(name => readFile(new URL("../assets/css/extensions/" + name, import.meta.url), "utf8")));
  const engine = await readFile(new URL("../assets/js/centralizer/centralizer.mjs", import.meta.url), "utf8");
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(essential.includes('.site-footer[data-copyright-state="hidden"] .footer-links'));
  assert.ok(essential.includes("justify-content:center"));
  assert.ok(engine.includes('footer.dataset.copyrightState = active.has("B1") ? "visible" : "hidden"'));
  assert.ok(html.includes('class="site-footer" data-copyright-state="hidden"'));
  assert.ok(extensions.every(css => !/\.site-footer|\.footer-links|\.footer-copy|\.footer-link/.test(css)));
});

test("the four product directory entries remain Essential content", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const tiles = [...html.matchAll(/<article class="product-tile[^"]*"[^>]*data-content-priority="essential"/g)];
  assert.equal(tiles.length, 4);
  for (const product of ["Dictionary", "Finance", "Learning", "Games"]) assert.ok(html.includes(product));
});


test("compact directory styling never removes any of the four product cards", async () => {
  const css = await readFile(new URL("../assets/css/extensions/home-content-theme.css", import.meta.url), "utf8");
  assert.ok(!css.includes(".product-tile[data-content-priority=\"secondary\"]"));
  const productTileRules = [...css.matchAll(/([^{}]*\.product-tile[^{}]*)\{([^{}]*)\}/g)];
  assert.ok(productTileRules.every(([, , declarations]) => !/display\s*:\s*none/i.test(declarations)));
});


test("compact interactive previews keep all four product tabs available", async () => {
  const catalogue = await readFile(new URL("../assets/js/system/home-presentation.mjs", import.meta.url), "utf8");
  const css = await readFile(new URL("../assets/css/extensions/home-content-theme.css", import.meta.url), "utf8");
  assert.ok(catalogue.includes('id: "C1"'));
  assert.ok(catalogue.includes("min: { width: 280, height: 390 }"));
  assert.ok(css.includes('[data-content-priority="secondary"]:not(.preview-tab)'));
  assert.ok(!css.includes('.preview-tab[data-content-priority="secondary"],'));
});


test("the Centralizer retains Learning and Games tabs in a narrow interactive preview", () => {
  const groups = [
    { id: "A", exclusive: true, priority: 100 },
    { id: "C", exclusive: true, priority: 60 }
  ];
  const extensions = [
    { id: "A1", group: "A", priority: 96, min: { width: 280, height: 420 } },
    { id: "C1", group: "C", priority: 52, requires: ["A1"], min: { width: 280, height: 390 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 288, height: 636 });
  assert.ok(result.activeIds.includes("A1"));
  assert.ok(result.activeIds.includes("C1"));
});
