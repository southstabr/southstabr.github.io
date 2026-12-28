import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calculateDesktopExpansion, selectExtensions, scoreExtension } from "../assets/js/system/centralizer.mjs";

const showcaseGroups = [{
  id: "product-showcase", exclusive: true, maxActive: 1, priority: 100,
  fallbackId: "directory", switchMargin: 0
}];
const showcaseExtensions = [
  {
    id: "preview", group: "product-showcase", priority: 96,
    min: { width: 280, height: 420 },
    cost: { width: 690, height: 610, spacing: { inline: 64, block: 44 } }
  },
  {
    id: "directory", group: "product-showcase", priority: 84,
    min: { width: 520, height: 260 },
    cost: { width: 680, height: 370, spacing: { inline: 56, block: 32 } }
  }
];

test("compact portrait space selects the interactive preview", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 358, height: 740 });
  assert.deepEqual(result.groupSelections["product-showcase"], ["preview"]);
  assert.equal(result.activeIds.includes("directory"), false);
});

test("the compact showcase remains viable at the requested phone widths", () => {
  for (const viewportWidth of [320, 360, 375, 390, 430]) {
    const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: viewportWidth - 32, height: 740 });
    assert.deepEqual(result.groupSelections["product-showcase"], ["preview"], `Phone width ${viewportWidth}px should select the preview`);
  }
});

test("tablet and desktop widths compare available height rather than assuming a device class", () => {
  const tablet = selectExtensions(showcaseGroups, showcaseExtensions, { width: 736, height: 740 });
  const desktop = selectExtensions(showcaseGroups, showcaseExtensions, { width: 1200, height: 680 });
  assert.deepEqual(tablet.groupSelections["product-showcase"], ["preview"]);
  assert.deepEqual(desktop.groupSelections["product-showcase"], ["preview"]);
});

test("wide but short space selects the cards presentation", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 960, height: 326 });
  assert.deepEqual(result.groupSelections["product-showcase"], ["directory"]);
  assert.equal(result.activeIds.includes("preview"), false);
});

test("a roomy viewport selects the higher-priority richer presentation", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 1200, height: 680 });
  assert.deepEqual(result.groupSelections["product-showcase"], ["preview"]);
});

test("exclusive groups never select two competing presentations", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 1200, height: 680 });
  assert.equal(result.groupSelections["product-showcase"].length, 1);
});

test("non-exclusive groups can select multiple compatible extensions", () => {
  const groups = [{ id: "visual-details", exclusive: false, maxActive: 2, priority: 10 }];
  const extensions = [
    { id: "ornament-a", group: "visual-details", priority: 10, min: { width: 100, height: 100 }, cost: { width: 100, height: 100 } },
    { id: "ornament-b", group: "visual-details", priority: 9, min: { width: 100, height: 100 }, cost: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 1000, height: 800 });
  assert.deepEqual(new Set(result.groupSelections["visual-details"]), new Set(["ornament-a", "ornament-b"]));
});

test("dependencies and conflicts are evaluated across groups", () => {
  const groups = [
    { id: "base", exclusive: true, priority: 20 },
    { id: "details", exclusive: false, maxActive: 2, priority: 10 }
  ];
  const extensions = [
    { id: "base-preview", group: "base", priority: 10, min: { width: 100, height: 100 } },
    { id: "dependent", group: "details", priority: 20, requires: ["base-preview"], min: { width: 100, height: 100 } },
    { id: "blocked", group: "details", priority: 30, conflictsWith: ["base-preview"], min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 900, height: 700 });
  assert.ok(result.activeIds.includes("dependent"));
  assert.equal(result.activeIds.includes("blocked"), false);
});

test("hysteresis preserves the current option when scores are close", () => {
  const groups = [{ id: "mode", exclusive: true, priority: 10, switchMargin: 6 }];
  const extensions = [
    { id: "steady", group: "mode", priority: 20, min: { width: 100, height: 100 } },
    { id: "challenger", group: "mode", priority: 23, min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 900, height: 700 }, { mode: "steady" });
  assert.deepEqual(result.groupSelections.mode, ["steady"]);
});

test("a group uses its essential fallback when no alternative fits", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 200, height: 180 });
  assert.deepEqual(result.groupSelections["product-showcase"], ["directory"]);
});

test("a failed rich extension is excluded while its essential alternative remains available", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 358, height: 740 }, {}, new Set(["preview"]));
  assert.deepEqual(result.groupSelections["product-showcase"], ["directory"]);
  assert.equal(result.activeIds.includes("preview"), false);
});

test("space cost includes surrounding spacing and minimum dimensions are enforced", () => {
  const descriptor = { priority: 10, min: { width: 500, height: 300 }, cost: { width: 400, height: 200, spacing: { inline: 40, block: 20 } } };
  assert.equal(Number.isFinite(scoreExtension(descriptor, { width: 499, height: 500 })), false);
  assert.equal(Number.isFinite(scoreExtension(descriptor, { width: 600, height: 500 })), true);
});

test("the homepage loads Essential CSS statically and Extensions CSS on demand", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("/assets/css/system/home-essential.css"));
  assert.ok(!html.includes("/assets/css/system/home.css"));
  assert.ok(html.includes('data-extension-target="product-preview" hidden'));
  assert.ok(html.includes('data-extension-target="product-directory"'));
  assert.ok(html.includes('id="product-showcase"'));
  assert.ok(html.includes('data-product-showcase="directory"'));
  assert.ok(html.includes("/assets/js/system/home-experience.js"));
});


test("preview and directory styles are split into focused, lazy-loaded modules", async () => {
  const previewStyles = await readFile(new URL("../assets/css/extensions/home-experience.css", import.meta.url), "utf8");
  const directoryStyles = await readFile(new URL("../assets/css/extensions/home-directory.css", import.meta.url), "utf8");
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
  const importsFrom = stylesheet => [...stylesheet.matchAll(/@import url\("\.\/([^"?]+)\?v=/g)].map(match => match[1]);
  assert.deepEqual(importsFrom(previewStyles), previewModules);
  assert.deepEqual(importsFrom(directoryStyles), ["home-atmosphere.css", "home-showcase-composition.css", "home-desktop-expansion.css"]);
});


test("desktop expansion is progressive, capped at 20%, and excluded from handheld/tablet profiles", () => {
  assert.equal(calculateDesktopExpansion(1280),1);
  assert.equal(calculateDesktopExpansion(1440),1.05);
  assert.equal(calculateDesktopExpansion(1600),1.1);
  assert.equal(calculateDesktopExpansion(1920),1.2);
  assert.equal(calculateDesktopExpansion(2560),1.2);
  assert.equal(calculateDesktopExpansion(1920,"tablet"),1);
  assert.equal(calculateDesktopExpansion(1920,"handheld"),1);
});

test("footer copyright is an optional Group B extension measured against footer space", () => {
  const groups = [{id:"footer-details",exclusive:false,maxActive:1,priority:20}];
  const extensions = [{
    id:"footer-copyright",group:"footer-details",measureFrom:"footer",priority:10,
    min:{width:560,height:24},
    cost:{width:520,height:24,spacing:{inline:32,block:0}}
  }];
  const compact = selectExtensions(groups,extensions,{width:390,height:700,footerWidth:394,footerHeight:76});
  const roomy = selectExtensions(groups,extensions,{width:390,height:700,footerWidth:688,footerHeight:76});
  assert.deepEqual(compact.groupSelections["footer-details"],[]);
  assert.deepEqual(roomy.groupSelections["footer-details"],["footer-copyright"]);
});

test("legal links stay in Essential HTML while copyright is initially hidden", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const essential = await readFile(new URL("../assets/css/system/home-essential.css",import.meta.url),"utf8");
  const catalogue = await readFile(new URL("../assets/js/system/home-presentation.mjs",import.meta.url),"utf8");
  assert.ok(html.includes('data-extension-target="footer-copyright" hidden'));
  assert.ok(html.includes('href="/privacy/">Privacy Notice</a>'));
  assert.ok(html.includes('href="/terms/">Terms of Service</a>'));
  assert.ok(essential.includes(".footer-copy[hidden]"));
  assert.ok(catalogue.includes('id: "footer-copyright"'));
  assert.ok(catalogue.includes('group: "footer-details"'));
  assert.ok(catalogue.includes('tier: "B"'));
  assert.ok((await readFile(new URL("../assets/js/system/centralizer.mjs",import.meta.url),"utf8")).includes('tier: options.tier === "B" ? "B" : "A"'));
  assert.ok(catalogue.includes('measureFrom: "footer"'));
});


test("footer copyright activation also accounts for translated legal-link width", async () => {
  const catalogue = await readFile(new URL("../assets/js/system/home-presentation.mjs",import.meta.url),"utf8");
  assert.ok(catalogue.includes("context.footerWidth >= context.footerLinksWidth + 182"));
});
