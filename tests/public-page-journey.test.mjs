import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const publicPages = ["index.html", "privacy/index.html", "terms/index.html"];
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

function extractEarlyBootstrap(html, path) {
  const marker = "const state = { ready: false, expiresAt: 0, fired: false };
  const markerIndex = html.indexOf(marker);
  assert.notEqual(markerIndex, -1, path + " contains the early gesture bootstrap");
  const start = html.lastIndexOf("<script>", markerIndex);
  const end = html.indexOf("</script>", markerIndex);
  assert.ok(start >= 0 && end > markerIndex, path + " has a complete inline bootstrap");
  return html.slice(start + "<script>".length, end).trim();
}

function createHarness(source) {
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
  const documentElement = { scrollHeight: 2400, scrollTop: 0 };
  const document = {
    scrollingElement: scroller,
    documentElement,
    body: { scrollHeight: 2400 },
    hidden: false,
    querySelector() { return null; },
    addEventListener(type, listener) { addListener(documentListeners, type, listener); }
  };
  const window = {
    innerHeight: 800,
    scrollY: 0,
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
    Math
  });

  const dispatch = (type, values = {}) => {
    const event = { touches: [], target: new FakeElement(), ...values };
    for (const listener of documentListeners.get(type) || []) listener(event);
  };
  const scrollToBottom = () => {
    window.scrollY = 1600;
    scroller.scrollTop = 1600;
    documentElement.scrollTop = 1600;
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

  return { window, document, emitted, dispatch, scrollToBottom, setTime, swipeUp, FakeElement };
}

test("all public pages ship the same first-load bootstrap before the deferred journey module", async () => {
  const blocks = [];
  for (const path of publicPages) {
    const html = await read(path);
    blocks.push(extractEarlyBootstrap(html, path));
    assert.ok(html.indexOf("First-load gesture bridge") < html.indexOf("public-page-journey.mjs"), path + " installs the bootstrap before the module");
  }
  assert.equal(blocks[1], blocks[0], "Privacy uses the same bootstrap as the homepage");
  assert.equal(blocks[2], blocks[0], "Terms uses the same bootstrap as the homepage");
});

test("an in-progress first-load upward pull survives module startup and fires once at the page boundary", async () => {
  const html = await read("index.html");
  const harness = createHarness(extractEarlyBootstrap(html, "index.html"));
  harness.scrollToBottom();
  harness.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  harness.setTime(50);
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 665 }] });
  harness.window.__southstabrJourneyModuleReady = true;
  harness.setTime(80);
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 610 }] });
  harness.dispatch("touchend");
  harness.scrollToBottom();
  harness.setTime(120);
  harness.scrollToBottom();

  assert.deepEqual(harness.emitted, ["southstabr:early-journey-ready"]);
  assert.equal(harness.window.__southstabrEarlyJourney.fired, true);
});

test("a new gesture after module startup is left to the main controller", async () => {
  const html = await read("index.html");
  const harness = createHarness(extractEarlyBootstrap(html, "index.html"));
  harness.window.__southstabrJourneyModuleReady = true;

  harness.swipeUp();
  assert.deepEqual(harness.emitted, []);
  assert.equal(harness.window.__southstabrEarlyJourney.ready, false);
});

test("touch cancellation, direction reversal, horizontal movement and multi-touch never create an early navigation intent", async () => {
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

test("one deliberate pull advances without speed checks, while tiny movements and form controls do not", async () => {
  const html = await read("index.html");
  const source = extractEarlyBootstrap(html, "index.html");

  const deliberate = createHarness(source);
  deliberate.scrollToBottom();
  deliberate.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  deliberate.setTime(1100);
  deliberate.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  deliberate.dispatch("touchend");
  assert.deepEqual(deliberate.emitted, ["southstabr:early-journey-ready"]);

  const tremors = createHarness(source);
  tremors.scrollToBottom();
  tremors.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  for (let index = 1; index <= 40; index += 1) {
    tremors.setTime(index * 20);
    tremors.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 700 - index }] });
  }
  tremors.dispatch("touchend");
  assert.deepEqual(tremors.emitted, []);

  const expired = createHarness(source);
  expired.swipeUp();
  expired.setTime(5000);
  expired.scrollToBottom();
  assert.deepEqual(expired.emitted, ["southstabr:early-journey-ready"]);

  const form = createHarness(source);
  form.scrollToBottom();
  const control = new form.FakeElement();
  control.closest = () => "input";
  form.dispatch("touchstart", { target: control, touches: [{ clientX: 100, clientY: 700 }] });
  form.setTime(80);
  form.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  form.scrollToBottom();
  assert.deepEqual(form.emitted, []);
});



test("the main controller shows its cue at the boundary and uses a short direct pull", async () => {
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  assert.match(journey, /const main = typeof document\.querySelector === "function" \? document\.querySelector\("main"\) : null/);
  assert.match(journey, /main\.scrollHeight - \(main\.scrollTop \+ main\.clientHeight\)/);
  assert.match(journey, /function showBoundaryIndicator\(\)/);
  assert.match(journey, /function updateBoundaryIndicator\(\)/);
  assert.match(journey, /window\.requestAnimationFrame\(updateBoundaryIndicator\)/);
  assert.match(journey, /MIN_PULL_DISTANCE_PX = 42/);
  assert.doesNotMatch(journey, /RAPID_ATTEMPT|INERTIA_MIN|inertiaCandidate|rapidAttempts/);
});

test("the main controller treats touchcancel as cancellation, not as a completed pull", async () => {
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



, async () => {
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  assert.match(journey, /const main = typeof document\.querySelector === "function" \? document\.querySelector\("main"\) : null/);
  assert.match(journey, /main\.scrollHeight - \(main\.scrollTop \+ main\.clientHeight\)/);
  assert.match(journey, /document\.querySelector\("main"\)\?\.scrollTop/);
});

test("the main controller treats touchcancel as cancellation, not as a completed flick", async () => {
  const journey = await read("assets/js/shared/public-page-journey.mjs");
  const cancelHandler = journey.match(/document\.addEventListener\("touchcancel", \(\) => \{([\s\S]*?)\}, \{ capture: true, passive: true \}\);/);
  assert.ok(cancelHandler, "A dedicated touchcancel handler exists");
  assert.match(cancelHandler[1], /inertiaCandidate = null/);
  assert.match(cancelHandler[1], /cancelGesture\(\)/);
  assert.doesNotMatch(cancelHandler[1], /finishGesture/);
  assert.match(journey, /window\.__southstabrJourneyModuleReady = true/);
  assert.match(journey, /window\.__southstabrEarlyJourney\?\.cancel\?\.\(\)/);
  assert.match(journey, /document\.addEventListener\("visibilitychange"/);
  assert.ok(journey.includes("await response.text()"), "The preflight consumes the destination response body");
  assert.ok(journey.includes("destinationMarkup.slice(0, 4096)"), "The preflight rejects non-document 200 responses");
});
