import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { normaliseProduct } from "../assets/js/shared/language-runtime.js";

const publicPages = ["index.html", "privacy/index.html", "terms/index.html"];
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

function extractEarlyBootstrap(html, path) {
  const marker = "// First-load gesture bridge for the public page sequence.";
  const markerIndex = html.indexOf(marker);
  assert.notEqual(markerIndex, -1, path + " contains the early gesture bootstrap");
  const start = html.lastIndexOf("<script>", markerIndex);
  const end = html.indexOf("</script>", markerIndex);
  assert.ok(start >= 0 && end > markerIndex, path + " has a complete inline bootstrap");
  return html.slice(start + "<script>".length, end).trim();
}

function createHarness(source, pathname = "/", { mainAtEnd = false } = {}) {
  const documentListeners = new Map();
  const windowListeners = new Map();
  const emitted = [];
  let now = 0;

  class FakeElement {
    closest() { return null; }
  }
  const addListener = (collection, type, listener) => {
    const listeners = collection.get(type) || [];
    listeners.push(listener);
    collection.set(type, listeners);
  };
  const scroller = { scrollHeight: 2400, scrollTop: 0, clientHeight: 800 };
  const main = mainAtEnd ? { scrollHeight: 1800, scrollTop: 1000, clientHeight: 800 } : null;
  const document = {
    scrollingElement: scroller,
    documentElement: { scrollHeight: 2400, scrollTop: 0 },
    body: { scrollHeight: 2400 },
    hidden: false,
    querySelector(selector) { return selector === "main" ? main : null; },
    addEventListener(type, listener) { addListener(documentListeners, type, listener); }
  };
  const window = {
    innerHeight: 800,
    scrollY: 0,
    getComputedStyle(element) { return { overflowY: element === main ? "auto" : "visible" }; },
    addEventListener(type, listener) { addListener(windowListeners, type, listener); },
    dispatchEvent(event) { emitted.push(event.type); return true; }
  };
  class FakeEvent {
    constructor(type) { this.type = type; }
  }

  vm.runInNewContext(source, {
    window,
    document,
    performance: { now: () => now },
    Event: FakeEvent,
    Element: FakeElement,
    location: { pathname },
    Math
  });

  const dispatch = (type, values = {}) => {
    const event = { touches: [], target: new FakeElement(), ...values };
    for (const listener of documentListeners.get(type) || []) listener(event);
  };
  const scrollToBottom = () => {
    window.scrollY = 1600;
    scroller.scrollTop = 1600;
    document.documentElement.scrollTop = 1600;
    for (const listener of windowListeners.get("scroll") || []) listener(new FakeEvent("scroll"));
  };
  const setTime = value => { now = value; };
  const swipeUp = () => {
    scrollToBottom();
    dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
    now = 50;
    dispatch("touchmove", { touches: [{ clientX: 100, clientY: 630 }] });
    now = 80;
    dispatch("touchmove", { touches: [{ clientX: 100, clientY: 540 }] });
    dispatch("touchend");
  };

  return { window, document, emitted, dispatch, scrollToBottom, setTime, swipeUp, FakeElement, main };
}

test("all public pages ship an identical early gesture bridge before the journey module", async () => {
  const blocks = [];
  for (const path of publicPages) {
    const html = await read(path);
    blocks.push(extractEarlyBootstrap(html, path));
    assert.ok(html.indexOf("First-load gesture bridge") < html.indexOf("public-page-journey.mjs"), path + " installs the bridge before the module");
  }
  assert.equal(blocks[1], blocks[0], "Privacy uses the same bridge as the homepage");
  assert.equal(blocks[2], blocks[0], "Terms uses the same bridge as the homepage");
});

test("an early upward pull can finish after the main module starts and is dispatched once", async () => {
  const html = await read("index.html");
  const harness = createHarness(extractEarlyBootstrap(html, "index.html"));
  harness.scrollToBottom();
  harness.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  harness.setTime(50);
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 665 }] });
  harness.window.__southstabrJourneyModuleReady = true;
  harness.setTime(80);
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 610 }] });
  assert.deepEqual(harness.emitted, [], "The early bridge must not navigate while the finger is still down");
  harness.dispatch("touchend");
  harness.setTime(6000);
  assert.equal(harness.window.__southstabrEarlyJourneyReady, true, "A completed pull remains available when the main module takes more than five seconds to load");
  harness.scrollToBottom();
  harness.setTime(6200);
  harness.scrollToBottom();

  assert.deepEqual(harness.emitted, ["southstabr:early-journey-ready"]);
  assert.equal(harness.window.__southstabrEarlyJourney.fired, true);
});

test("gestures after module startup are left to the main controller", async () => {
  const html = await read("index.html");
  const harness = createHarness(extractEarlyBootstrap(html, "index.html"));
  harness.window.__southstabrJourneyModuleReady = true;
  harness.swipeUp();
  assert.deepEqual(harness.emitted, []);
  assert.equal(harness.window.__southstabrEarlyJourney.ready, false);
});

test("cancellation, direction reversal, horizontal movement and multi-touch do not dispatch", async () => {
  const html = await read("index.html");
  const source = extractEarlyBootstrap(html, "index.html");

  const cancelled = createHarness(source);
  cancelled.scrollToBottom();
  cancelled.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  cancelled.setTime(20);
  cancelled.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 685 }] });
  cancelled.dispatch("touchcancel");
  assert.deepEqual(cancelled.emitted, []);

  const reversed = createHarness(source);
  reversed.scrollToBottom();
  reversed.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  reversed.setTime(50);
  reversed.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 670 }] });
  reversed.setTime(70);
  reversed.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 690 }] });
  assert.deepEqual(reversed.emitted, []);

  const horizontal = createHarness(source);
  horizontal.scrollToBottom();
  horizontal.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  horizontal.setTime(50);
  horizontal.dispatch("touchmove", { touches: [{ clientX: 600, clientY: 680 }] });
  assert.deepEqual(horizontal.emitted, []);

  const multiTouch = createHarness(source);
  multiTouch.scrollToBottom();
  multiTouch.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  multiTouch.setTime(50);
  multiTouch.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 680 }, { clientX: 200, clientY: 680 }] });
  assert.deepEqual(multiTouch.emitted, []);
});

test("a slow deliberate pull is accepted after release without velocity or retry checks", async () => {
  const html = await read("index.html");
  const harness = createHarness(extractEarlyBootstrap(html, "index.html"));
  harness.scrollToBottom();
  harness.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  harness.setTime(4000);
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  harness.dispatch("touchend");
  assert.deepEqual(harness.emitted, ["southstabr:early-journey-ready"]);
});

test("tiny movement and form-control interaction do not become page navigation", async () => {
  const html = await read("index.html");
  const source = extractEarlyBootstrap(html, "index.html");

  const tremors = createHarness(source);
  tremors.scrollToBottom();
  tremors.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  for (let index = 1; index <= 40; index += 1) {
    tremors.setTime(index * 20);
    tremors.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 700 - index }] });
  }
  tremors.dispatch("touchend");
  assert.deepEqual(tremors.emitted, []);

  const form = createHarness(source);
  form.scrollToBottom();
  const control = new form.FakeElement();
  control.closest = () => "input";
  form.dispatch("touchstart", { target: control, touches: [{ clientX: 100, clientY: 700 }] });
  form.setTime(80);
  form.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  assert.deepEqual(form.emitted, []);
});

test("the main controller detects the page boundary and uses deliberate page-specific pull distances", async () => {
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  assert.ok(journey.includes('const main = document.querySelector("main")'));
  assert.ok(journey.includes("element.scrollHeight - (element.scrollTop + element.clientHeight)"));
  assert.ok(journey.includes("function showBoundaryIndicator()"));
  assert.ok(journey.includes("function updateBoundaryIndicator()"));
  assert.ok(journey.includes("window.requestAnimationFrame(() =>"));
  assert.ok(journey.includes("HOME_PULL_MIN_DISTANCE_PX = 72"));
  assert.ok(journey.includes("LEGAL_PULL_MIN_DISTANCE_PX = 118"));
  assert.ok(journey.includes('document.querySelector(".site-footer")'));
  assert.ok(journey.includes('document.addEventListener("scroll", updateBoundaryIndicator'));
  assert.ok(journey.includes("if (gesture.upwardDistance >= gesture.threshold && isAtDocumentEnd())"));
  assert.match(journey, /gesture = null;\s+navigateForward\(\);/);
  assert.equal(journey.includes("pullDuration"), false, "Navigation does not wait for a timed hold or touch release");
  assert.equal(journey.includes("percentage"), false, "The gesture has no 0–100% progress state");
  assert.ok(!journey.includes("if (progress >= 1) navigateForward()"));
  assert.doesNotMatch(journey, /RAPID_ATTEMPT|INERTIA_MIN|inertiaCandidate|rapidAttempts/);
  assert.doesNotMatch(journey, /MIN_GESTURE_DURATION_MS|MIN_NORMALISED_VELOCITY|MAX_MOVEMENT_GAP_MS/);
  assert.equal(journey.includes("expiresAt"), false, "Early gesture handoff has no time-based expiry");
});

test("the homepage remains easier to advance than the legal documents", async () => {
  const html = await read("index.html");
  const source = extractEarlyBootstrap(html, "index.html");

  const home = createHarness(source, "/");
  home.scrollToBottom();
  home.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  home.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 600 }] });
  assert.deepEqual(home.emitted, []);
  home.dispatch("touchend");
  assert.deepEqual(home.emitted, ["southstabr:early-journey-ready"]);

  const legal = createHarness(source, "/terms/");
  legal.scrollToBottom();
  legal.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  legal.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 600 }] });
  legal.dispatch("touchend");
  assert.deepEqual(legal.emitted, [], "A short legal-page pull must not skip the document");

  legal.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  legal.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 560 }] });
  legal.dispatch("touchend");
  assert.deepEqual(legal.emitted, ["southstabr:early-journey-ready"]);
});

test("the early bridge recognizes a scrollable main region at its own bottom", async () => {
  const html = await read("index.html");
  const source = extractEarlyBootstrap(html, "index.html");
  const harness = createHarness(source, "/", { mainAtEnd: true });

  harness.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 600 }] });
  harness.dispatch("touchend");

  assert.deepEqual(harness.emitted, ["southstabr:early-journey-ready"]);
});

test("touchcancel cancels an unfinished pull but does not invoke navigation", async () => {
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  const cancelHandler = journey.match(/document\.addEventListener\("touchcancel", \(\) => \{([\s\S]*?)\}, \{ capture: true, passive: true \}\);/);
  assert.ok(cancelHandler, "A dedicated touchcancel handler exists");
  assert.match(cancelHandler[1], /cancelGesture\(\)/);
  assert.doesNotMatch(cancelHandler[1], /finishGesture/);
  assert.doesNotMatch(cancelHandler[1], /inertiaCandidate/);
  assert.match(journey, /window\.__southstabrJourneyModuleReady = true/);
  assert.match(journey, /window\.__southstabrEarlyJourney\?\.cancel\?\.\(\)/);
  assert.match(journey, /document\.addEventListener\("visibilitychange"/);
  assert.ok(journey.includes("await response.text()"), "The preflight consumes the destination response body");
  assert.ok(journey.includes("destinationMarkup.slice(0, 4096)"), "The preflight rejects non-document 200 responses");
});


test("the pull controller navigates immediately without a percentage indicator", async () => {
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  const styles = await read("assets/css/essential/public-page-journey.css");

  assert.equal(journey.includes("percentage"), false, "The gesture has no 0–100% progress state");
  assert.equal(journey.includes("renderProgress"), false, "No progress animation is required");
  assert.ok(journey.includes("if (gesture.upwardDistance >= gesture.threshold && isAtDocumentEnd())"),
    "A deliberate extra pull at the page end triggers navigation");
  assert.ok(journey.includes("function navigateForward()"),
    "The upward pull still owns forward navigation");
  assert.ok(styles.includes(".journey-indicator { display: none !important; }"),
    "The arrow, ring and instructional copy are visually suppressed");
  assert.ok(styles.includes("@keyframes southstabr-folio-arrival"),
    "The destination page entrance animation remains available");

  for (const path of publicPages) {
    const html = await read(path);
    assert.ok(html.includes("public-page-journey.css?v=southstabr-folio-journey-v12"),
      path + " loads the hidden-indicator stylesheet");
    assert.ok(html.includes("public-page-journey.mjs?v=southstabr-folio-journey-v8"),
      path + " retains the gesture controller");
  }
});

test("the star loader takes precedence over the destination page entrance", async () => {
  const boot = await read("assets/js/shared/public-page-motion-boot.js");
  const styles = await read("assets/css/essential/public-page-journey.css");

  assert.ok(boot.includes('root.dataset.southstabrBooting = "true"'),
    "The centered star creates a blocking startup state");
  assert.equal(boot.includes("southstabr.public-page-journey.v2"), false,
    "A forward page handoff no longer bypasses the star loader");
  assert.ok(styles.includes('html[data-southstabr-booting="true"][data-page-journey-arrival="true"]'),
    "Destination animation is gated while the star is active");
  assert.ok(styles.includes("animation-play-state: paused !important;"),
    "The page entrance resumes only after the star layer is released");
});

test("the shared language runtime preserves canonical independent product identities", () => {
  assert.equal(normaliseProduct("hub"), "hub");
  assert.equal(normaliseProduct("dictionary"), "dictionary");
  assert.equal(normaliseProduct("moneta"), "moneta");
  assert.equal(normaliseProduct("personal_dictionary"), "dictionary");
  assert.equal(normaliseProduct("finance"), "moneta");
  assert.equal(normaliseProduct("unknown-product"), "hub");
});

test("renewal return verifies signed payment status before offering a pending checkout", async () => {
  const source = await read("assets/js/renewal.js");
  const returnCheck = source.indexOf('if (params.get("payment") === "return")');
  const pendingCheckout = source.indexOf("if (profile.pendingCheckout?.checkout_url)");
  assert.ok(returnCheck >= 0 && pendingCheckout > returnCheck, "Payment return must query Core before rendering a resumable checkout.");
  assert.ok(source.includes('await refreshPayment();'));
  assert.ok(source.includes('const result = await api("/payments/current");'));
});
