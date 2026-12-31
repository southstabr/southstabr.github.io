import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  calculateDesktopExpansion,
  explainExtension,
  scoreExtension
} from "../assets/js/centralizer/rules.mjs";
import { selectExtensions } from "../assets/js/centralizer/evaluator.mjs";
import { createRegistry } from "../assets/js/centralizer/registry.mjs";
import { registerHomePresentation } from "../assets/js/system/home-presentation.mjs";

const showcaseGroups = [{
  id: "A", exclusive: true, maxActive: 1, priority: 100,
  minScore: 42, switchMargin: 5
}];
const showcaseExtensions = [
  {
    id: "A1", group: "A", priority: 96, informationValue: 100, legibility: 94,
    min: { width: 280, height: 420 },
    cost: { width: 690, height: 610, spacing: { inline: 64, block: 44 } },
    replaces: ["A2"]
  },
  {
    id: "A2", group: "A", priority: 84, informationValue: 88, legibility: 96,
    min: { width: 280, height: 260 },
    cost: { width: 680, height: 370, spacing: { inline: 56, block: 32 } },
    replaces: ["A1"]
  }
];

test("A2 can beat A1 when its compact composition scores better", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 288, height: 636 });
  assert.deepEqual(result.groupSelections.A, ["A2"]);
  assert.ok(result.diagnostics.A.candidates.find(item => item.id === "A1").eligible);
  assert.ok(result.diagnostics.A.candidates.find(item => item.id === "A2").eligible);
  assert.equal(result.diagnostics.composition.selectedCombination[0], "A2");
});

test("A1 wins on a large region when its additional information is affordable", () => {
  for (const [width, height] of [[992, 700], [1200, 648], [1600, 760]]) {
    const result = selectExtensions(showcaseGroups, showcaseExtensions, { width, height });
    assert.deepEqual(result.groupSelections.A, ["A1"], `Expected A1 at ${width}x${height}`);
  }
});

test("the group may remain empty when neither presentation meets minimum dimensions", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 240, height: 200 });
  assert.deepEqual(result.groupSelections.A, []);
  assert.deepEqual(result.activeIds, []);
  assert.ok(result.diagnostics.A.candidates.every(item => !item.eligible));
});

test("nested C1 and D1 enhancements do not inflate A1's parent-presentation score", () => {
  const groups = [
    { id: "A", priority: 100, minScore: 0 },
    { id: "C", priority: 60, minScore: 0 },
    { id: "D", priority: 40, minScore: 0 }
  ];
  const extensions = [
    ...showcaseExtensions,
    { id: "C1", group: "C", priority: 100, informationValue: 100, legibility: 100,
      requires: ["A1"], min: { width: 100, height: 100 },
      cost: { width: 100, height: 40, parent: "A1" } },
    { id: "D1", group: "D", priority: 100, informationValue: 100, legibility: 100,
      requires: ["A1"], min: { width: 100, height: 100 },
      cost: { width: 100, height: 40, parent: "A1" } }
  ];
  const result = selectExtensions(groups, extensions, { width: 320, height: 800 });
  assert.deepEqual(result.groupSelections.A, ["A2"]);
  assert.deepEqual(result.groupSelections.C, []);
  assert.deepEqual(result.groupSelections.D, []);
});

test("a tall but short region rejects A1 and can select A2", () => {
  const result = selectExtensions(showcaseGroups, showcaseExtensions, { width: 900, height: 300 });
  assert.deepEqual(result.groupSelections.A, ["A2"]);
});

test("exclusive groups choose at most one extension, but different groups coexist", () => {
  const groups = [
    { id: "A", exclusive: true, priority: 100, minScore: 0 },
    { id: "B", exclusive: true, priority: 20, minScore: 0 }
  ];
  const extensions = [
    { id: "A1", group: "A", priority: 90, min: { width: 100, height: 100 } },
    { id: "A2", group: "A", priority: 80, min: { width: 100, height: 100 } },
    { id: "B1", group: "B", priority: 20, min: { width: 100, height: 20 }, measureFrom: "footer" }
  ];
  const result = selectExtensions(groups, extensions, {
    width: 900, height: 700, footerWidth: 500, footerHeight: 80
  });
  assert.equal(result.groupSelections.A.length, 1);
  assert.deepEqual(result.groupSelections.B, ["B1"]);
});

test("the evaluator compares complete A1/A2 and B1 present/absent combinations", () => {
  const groups = [
    { id: "A", exclusive: true, priority: 100, minScore: 0 },
    { id: "B", exclusive: true, priority: 20, minScore: 0 }
  ];
  const extensions = [
    { ...showcaseExtensions[0], min: { width: 100, height: 100 } },
    { ...showcaseExtensions[1], min: { width: 100, height: 100 } },
    { id: "B1", group: "B", priority: 10, min: { width: 1, height: 1 }, measureFrom: "footer" }
  ];
  const result = selectExtensions(groups, extensions, {
    width: 1200, height: 800, footerWidth: 500, footerHeight: 80
  });
  const alternatives = result.diagnostics.composition.alternatives.map(item => item.extensions.join("+"));
  for (const expected of ["A1+B1", "A1", "A2+B1", "A2", "B1", ""]) {
    assert.ok(alternatives.includes(expected), `Missing evaluated composition: ${expected || "no extensions"}`);
  }
});

test("B1 can be absent independently and reappear when measured footer room returns", () => {
  const groups = [{ id: "B", exclusive: true, priority: 20, minScore: 0 }];
  const extensions = [{
    id: "B1", group: "B", measureFrom: "footer", priority: 10,
    informationValue: 22, legibility: 100,
    min: { width: 1, height: 20 },
    cost: { width: 164, height: 24, spacing: { inline: 12, block: 0 } },
    when: context => context.footerWidth >= context.footerLinksWidth + context.footerCopyWidth + context.footerInlineGap + 56
  }];
  const noRoom = selectExtensions(groups, extensions, {
    footerWidth: 340, footerHeight: 76, footerLinksWidth: 215, footerCopyWidth: 110, footerInlineGap: 18
  });
  const room = selectExtensions(groups, extensions, {
    footerWidth: 420, footerHeight: 76, footerLinksWidth: 215, footerCopyWidth: 110, footerInlineGap: 18
  });
  const translatedLinksNeedMoreRoom = selectExtensions(groups, extensions, {
    footerWidth: 420, footerHeight: 76, footerLinksWidth: 250, footerCopyWidth: 110, footerInlineGap: 18
  });
  assert.deepEqual(noRoom.groupSelections.B, []);
  assert.deepEqual(room.groupSelections.B, ["B1"]);
  assert.deepEqual(translatedLinksNeedMoreRoom.groupSelections.B, []);
});

test("dependencies are evaluated across the complete composition, not by registration order", () => {
  const groups = [
    { id: "A", priority: 10, minScore: 0 },
    { id: "C", priority: 90, minScore: 0 }
  ];
  const extensions = [
    { id: "A1", group: "A", priority: 80, min: { width: 100, height: 100 } },
    { id: "C1", group: "C", priority: 100, requires: ["A1"], min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 900, height: 700 });
  assert.ok(result.activeIds.includes("A1"));
  assert.ok(result.activeIds.includes("C1"));
});

test("a feasible nested enhancement is retained without adding a parent-selection vote", () => {
  const groups = [
    { id: "A", priority: 100, minScore: 0 },
    { id: "C", priority: 60, minScore: 0 }
  ];
  const extensions = [
    { id: "A1", group: "A", priority: 90, min: { width: 100, height: 100 }, cost: { width: 400, height: 300 } },
    { id: "C1", group: "C", priority: 40, requires: ["A1"], min: { width: 100, height: 100 },
      cost: { width: 100, height: 40, parent: "A1" } }
  ];
  const result = selectExtensions(groups, extensions, { width: 1000, height: 700 });
  assert.ok(result.activeIds.includes("A1"));
  assert.ok(result.activeIds.includes("C1"));
  assert.equal(result.diagnostics.C.candidates[0].scoreContributionWeight, 0);
  assert.equal(result.diagnostics.composition.enhancementCount, 1);
});

test("a dependent group remains empty when its required presentation is not selected", () => {
  const groups = [
    { id: "A", priority: 100, minScore: 0 },
    { id: "C", priority: 60, minScore: 0 }
  ];
  const extensions = [
    { id: "A1", group: "A", priority: 90, min: { width: 500, height: 500 } },
    { id: "A2", group: "A", priority: 80, min: { width: 100, height: 100 } },
    { id: "C1", group: "C", priority: 100, requires: ["A1"], min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 300, height: 300 });
  assert.deepEqual(result.groupSelections.A, ["A2"]);
  assert.deepEqual(result.groupSelections.C, []);
});

test("conflicts and replacement contracts are enforced across groups", () => {
  const groups = [
    { id: "A", priority: 20, minScore: 0 },
    { id: "B", priority: 10, minScore: 0 }
  ];
  const extensions = [
    { id: "A1", group: "A", priority: 90, min: { width: 100, height: 100 } },
    { id: "B1", group: "B", priority: 100, conflictsWith: ["A1"], min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 900, height: 700 });
  assert.equal(result.activeIds.includes("A1") && result.activeIds.includes("B1"), false);
});

test("a disabled or failed rich extension does not block its alternative", () => {
  const result = selectExtensions(
    showcaseGroups, showcaseExtensions, { width: 900, height: 700 }, {}, new Set(["A1"])
  );
  assert.deepEqual(result.groupSelections.A, ["A2"]);
  assert.equal(result.diagnostics.A.candidates.find(item => item.id === "A1").reason, "disabled-by-runtime");
});

test("hysteresis retains a still-viable current composition near a decision boundary", () => {
  const groups = [{ id: "A", exclusive: true, priority: 10, minScore: 0, switchMargin: 8 }];
  const extensions = [
    { id: "A1", group: "A", priority: 80, min: { width: 100, height: 100 } },
    { id: "A2", group: "A", priority: 81, min: { width: 100, height: 100 } }
  ];
  const first = selectExtensions(groups, extensions, { width: 800, height: 600 });
  const previous = first.groupSelections;
  const next = selectExtensions(groups, extensions, { width: 800, height: 600 }, previous);
  assert.deepEqual(next.activeIds, first.activeIds);
});

test("an unrelated group's larger hysteresis margin cannot hold Group A on its old choice", () => {
  const groups = [
    { id: "A", exclusive: true, priority: 100, minScore: 42, switchMargin: 2,
      weights: { space: 0.34, information: 0.22, legibility: 0.16, efficiency: 0.12, priority: 0.10, composition: 0.06 } },
    { id: "B", exclusive: true, priority: 20, minScore: 0, switchMargin: 12 }
  ];
  const extensions = [
    ...showcaseExtensions,
    { id: "B1", group: "B", priority: 10, min: { width: 1, height: 1 }, measureFrom: "footer" }
  ];
  const result = selectExtensions(groups, extensions, {
    width: 1203, height: 790, footerWidth: 1100, footerHeight: 80
  }, { A: ["A2"], B: ["B1"] });
  assert.deepEqual(result.groupSelections.A, ["A1"]);
  assert.deepEqual(result.groupSelections.B, ["B1"]);
});

test("hysteresis never preserves an option after it becomes spatially invalid", () => {
  const groups = [{ id: "A", exclusive: true, priority: 10, minScore: 0, switchMargin: 100 }];
  const extensions = [
    { id: "A1", group: "A", priority: 100, min: { width: 500, height: 500 } },
    { id: "A2", group: "A", priority: 50, min: { width: 100, height: 100 } }
  ];
  const result = selectExtensions(groups, extensions, { width: 300, height: 300 }, { A: ["A1"] });
  assert.deepEqual(result.groupSelections.A, ["A2"]);
});

test("the same inputs produce the same selection and diagnostic score", () => {
  const first = selectExtensions(showcaseGroups, showcaseExtensions, { width: 420, height: 720 });
  const second = selectExtensions(showcaseGroups, showcaseExtensions, { width: 420, height: 720 });
  assert.deepEqual(first, second);
});

test("measured extension dimensions take precedence over catalogue estimates", () => {
  const extension = {
    id: "B1", group: "B", measureFrom: "footer",
    min: { width: 1, height: 1 }, cost: { width: 900, height: 900 }
  };
  const result = explainExtension(extension, {
    footerWidth: 500, footerHeight: 80,
    measurements: { B1: { width: 120, height: 20, source: "observed-footer-content" } }
  });
  assert.equal(result.cost.source, "observed");
  assert.equal(result.cost.width, 120);
  assert.equal(result.cost.height, 20);
});

test("configured weights are normalized and affect the documented score", () => {
  const descriptor = {
    id: "A1", group: "A", priority: 10, informationValue: 100, legibility: 50,
    min: { width: 100, height: 100 }, cost: { width: 100, height: 100 }
  };
  const context = { width: 500, height: 500 };
  const informationHeavy = scoreExtension(descriptor, context, {
    information: 0.8, legibility: 0.1, space: 0.05, efficiency: 0.02, priority: 0.02, composition: 0.01
  });
  const legibilityHeavy = scoreExtension(descriptor, context, {
    information: 0.05, legibility: 0.8, space: 0.05, efficiency: 0.02, priority: 0.07, composition: 0.01
  });
  assert.ok(informationHeavy > legibilityHeavy);
});

test("desktop expansion remains progressive and capped at twenty percent", () => {
  assert.equal(calculateDesktopExpansion(1280), 1);
  assert.equal(calculateDesktopExpansion(1440), 1.05);
  assert.equal(calculateDesktopExpansion(1600), 1.1);
  assert.equal(calculateDesktopExpansion(1920), 1.2);
  assert.equal(calculateDesktopExpansion(2560), 1.2);
  assert.equal(calculateDesktopExpansion(1920, "tablet"), 1);
  assert.equal(calculateDesktopExpansion(1920, "handheld"), 1);
});

test("the registry validates group and extension identifiers without requiring fallbacks", () => {
  const registry = createRegistry();
  assert.throws(() => registry.registerGroup("product-showcase"), /uppercase letter/);
  registry.registerGroup("A", { exclusive: true });
  assert.equal(registry.getGroups().length, 1);
  assert.throws(() => registry.registerExtension({ id: "B1", group: "B" }), /Register group B/);
  registry.registerExtension({ id: "A1", group: "A" });
  assert.deepEqual(registry.getExtensions().map(item => item.id), ["A1"]);
  assert.throws(() => registry.registerExtension({ id: "A1", group: "A" }), /Duplicate extension/);
});

test("homepage product directory stays Essential while optional presentations remain enhancements", async () => {
  const catalogue = await readFile(new URL("../assets/js/system/home-presentation.mjs", import.meta.url), "utf8");
  const engine = await readFile(new URL("../assets/js/centralizer/centralizer.mjs", import.meta.url), "utf8");
  assert.ok(catalogue.includes('page.dataset.productShowcase = previewSelected ? "preview" : "directory"'));
  assert.ok(catalogue.includes("if (directory) directory.hidden = false"));
  assert.ok(catalogue.includes('target: ".preview-spark"'));
  assert.ok(!catalogue.includes('target: ".preview-tab[data-content-priority='));
  assert.ok(engine.includes('priority === "supporting" || priority === "decorative"'));
  assert.ok(engine.includes(".filter(isEssentialInPageScope)"));
  assert.equal(catalogue.includes('target: ".home-products"'), false, "A2 must not own the Essential directory");
  assert.ok(catalogue.includes('target: ".preview-spark"'), "C1 may reveal only decorative preview detail");
  assert.ok(!catalogue.includes('fallbackId: "A2"'));
  assert.ok(!catalogue.includes("essentialFallback: true"));
  assert.ok(catalogue.includes("stylesheetRequired: false"));
  assert.ok(engine.includes("isEssentialInPageScope"));
  assert.ok(engine.includes("hasEssentialContent(element)"));
  assert.ok(engine.includes("contentInventory"));
});

test("the four product directory entries remain Essential content", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const tiles = [...html.matchAll(/<article class="product-tile[^"]*"[^>]*data-content-priority="essential"/g)];
  assert.equal(tiles.length, 4);
  for (const product of ["Dictionary", "Finance", "Learning", "Games"]) assert.ok(html.includes(product));
  for (const phrase of [
    "Keep the words you don't want to lose.",
    "See your money with a clearer view.",
    "Give good ideas somewhere to grow.",
    "Bring people together around a game.",
    "Keep confirmed balances separate from plans and upcoming commitments.",
    "private tables, team challenges and shared experiences"
  ]) assert.ok(html.includes(phrase), `Missing product explanation: ${phrase}`);
  assert.equal((html.match(/<p data-content-priority="supporting">/g) || []).length, 4, "Product descriptions are Supporting content inside Essential product tiles");
  assert.equal((html.match(/class="tile-details"/g) || []).length, 0, "Retired secondary feature chips must not return to the product cards");
  assert.equal(html.includes("Explore the spaces"), false);
});

test("all four preview tabs stay available inside the optional desktop preview", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const product of ["dictionary", "moneta", "learning", "games"]) {
    const tab = html.match(new RegExp(`<button[^>]*data-preview-tab="${product}"[^>]*>[^<]*</button>`));
    assert.ok(tab, `Missing preview tab ${product}`);
    assert.match(tab[0], /data-content-priority="essential"/);
    assert.doesNotMatch(tab[0], /\shidden(?:\s|>)/, `Preview tab ${product} should be available whenever its optional preview is shown`);
  }
  assert.match(html, /class="preview-wrap"[^>]*data-content-priority="supporting"/);
});

test("the product directory uses independent, restrained surfaces rather than one artificial card grid", async () => {
  const css = await readFile(new URL("../assets/css/extensions/home-atmosphere.css", import.meta.url), "utf8");
  assert.ok(css.includes(".home-page main::before"));
  assert.ok(css.includes("inset:-1% 0 0"));
  assert.ok(!css.includes("home-current-flow"), "Background decoration should not animate continuously");
  assert.ok(css.includes("border-radius:19px"));
  assert.ok(!css.includes("linear-gradient(118deg"), "The cards should not read as one joined gradient rectangle");
  const preview = await readFile(new URL("../assets/css/extensions/home-preview-frame.css", import.meta.url), "utf8");
  assert.ok(preview.includes("right:0;width:min(680px,100%)"));
  assert.ok(!preview.includes("right:-18%"));
  assert.equal(preview.includes("min-height:670px"), false, "Optional preview styling must not reserve a fixed-height hero when content is absent");
  const essential = await readFile(new URL("../assets/css/essential/home.css", import.meta.url), "utf8");
  assert.ok(essential.includes("min-height:0"), "The Essential hero must follow its rendered content");
  assert.ok(essential.includes("grid-template-columns:repeat(12,minmax(0,1fr))"));
  assert.ok(essential.includes('html[data-device-class="handheld"] .home-page .home-products'));
});

test("the Centralizer exposes diagnostics only in an explicit audit mode", async () => {
  const engine = await readFile(new URL("../assets/js/centralizer/centralizer.mjs", import.meta.url), "utf8");
  assert.ok(engine.includes('dataset.centralizerAudit === "true"'));
  assert.ok(engine.includes("__SOUTHSTABR_CENTRALIZER__"));
  assert.ok(engine.includes("getDiagnostics"));
  assert.ok(engine.includes("validateRenderedComposition"));
  assert.ok(engine.includes("restoreEssentialContent"));
  assert.ok(engine.includes("evaluate().catch(error => restoreEssentialContent(error))"));
  assert.ok(engine.includes("retryFailedStylesheets"));
});

test("the homepage has no copyright group and keeps legal links centred", async () => {
  const essential = await readFile(new URL("../assets/css/essential/home.css", import.meta.url), "utf8");
  const engine = await readFile(new URL("../assets/js/centralizer/centralizer.mjs", import.meta.url), "utf8");
  const catalogue = await readFile(new URL("../assets/js/system/home-presentation.mjs", import.meta.url), "utf8");
  const markup = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(essential.includes(".site-footer"));
  assert.ok(essential.includes("justify-content:center"));
  assert.equal(essential.includes("copyright-state"), false);
  assert.equal(engine.includes("B1"), false);
  assert.equal(catalogue.includes('registerGroup("B"'), false);
  assert.equal(markup.includes("footer-copy"), false);
});

test("homepage content does not use scroll-triggered reveal effects", async () => {
  const essential = await readFile(new URL("../assets/css/essential/home.css", import.meta.url), "utf8");
  const experience = await readFile(new URL("../assets/js/system/home-experience.js", import.meta.url), "utf8");
  const markup = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(essential.includes("data-motion-ready"), false);
  assert.equal(essential.includes("[data-reveal]"), false);
  assert.equal(experience.includes("IntersectionObserver"), false);
  assert.equal(experience.includes("is-visible"), false);
  assert.equal(markup.includes("data-reveal"), false);
});


test("a physical handheld always receives the directory presentation in either browser mode", () => {
  const groups=[];
  const extensions=[];
  registerHomePresentation({
    registerGroup:(id,options)=>groups.push({id,...options}),
    registerExtension:definition=>extensions.push(definition)
  });
  const handheld=selectExtensions(groups,extensions,{
    deviceClass:"handheld",width:980,height:844,footerWidth:0,footerHeight:70
  });
  const computer=selectExtensions(groups,extensions,{
    deviceClass:"computer",width:1440,height:900,footerWidth:900,footerHeight:70
  });
  assert.deepEqual(handheld.groupSelections.A,[], "A physical phone uses the Essential directory without loading optional desktop presentation CSS");
  assert.equal(handheld.activeIds.includes("A1"),false);
  assert.equal(handheld.activeIds.includes("A2"),false);
  assert.deepEqual(computer.groupSelections.A,["A1"]);
});

test("preview and directory variants share one page-wide CSS foundation", async () => {
  const shared=await readFile(new URL("../assets/css/extensions/home-shared.css",import.meta.url),"utf8");
  const preview=await readFile(new URL("../assets/css/extensions/home-experience.css",import.meta.url),"utf8");
  const directory=await readFile(new URL("../assets/css/extensions/home-directory.css",import.meta.url),"utf8");
  assert.ok(shared.includes("home-preview-frame.css"));
  assert.ok(shared.includes("home-layout.css"));
  assert.ok(shared.includes("home-adaptive-states.css"));
  assert.ok(shared.includes("home-device-composition.css"));
  assert.ok(preview.includes("home-shared.css"));
  assert.ok(preview.includes("home-product-samples.css"));
  assert.ok(directory.includes("home-shared.css"));
  assert.ok(directory.includes("home-showcase-composition.css"));
  assert.equal(preview.includes("home-showcase-composition.css"),false);
});

test("the homepage has only the account actions and no Explore button", async () => {
  const essential=await readFile(new URL("../assets/css/essential/home.css",import.meta.url),"utf8");
  const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
  const experience=await readFile(new URL("../assets/js/system/home-experience.js",import.meta.url),"utf8");
  assert.ok(essential.includes(".home-page .hero-actions .button-primary {"));
  assert.ok(essential.includes("white-space:nowrap"));
  assert.ok(essential.includes(".home-page .hero-actions .button-primary > svg"));
  assert.ok(html.includes('href="/register/" data-home-auth-action="register"'));
  assert.ok(html.includes('href="/account/" data-home-auth-action="signin"'));
  assert.equal(html.includes("Explore the spaces"),false);
  assert.equal(html.includes("data-scroll-to="),false);
  assert.equal(experience.includes("[data-scroll-to]"),false);
});


test("homepage product cards keep useful supporting details while only decoration is discardable", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const compact = await readFile(new URL("../assets/css/extensions/home-content-theme.css", import.meta.url), "utf8");
  const productCards = [...html.matchAll(/<article class="product-tile[^"]*"[^>]*data-content-priority="essential">([\s\S]*?)<\/article>/g)];
  assert.equal(productCards.length, 4);
  for (const card of productCards) {
    assert.match(card[1], /<p data-content-priority="supporting">/);
    assert.doesNotMatch(card[1], /class="tile-details"/, "Retired feature-chip wrappers stay removed; the concise supporting paragraph is the only supporting copy");
    assert.match(card[1], /class="tile-ornament[^"]*"[^>]*data-content-priority="(?:decorative|supporting)"/, "Card ornaments are decorative or supporting, never essential copy");
  }
  assert.ok(compact.includes('data-content-priority="essential"'));
  assert.ok(compact.includes('data-content-priority="supporting"'));
  assert.ok(compact.includes('data-content-priority="decorative"'));
  assert.ok(!compact.includes('.home-products[data-content-mode="compact"] [data-content-priority="supporting"] {\n  display:none'));
});
