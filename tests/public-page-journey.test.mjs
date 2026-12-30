import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const publicPages = ["index.html", "privacy/index.html", "terms/index.html"];
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

function extractEarlyBootstrap(html, path) {
  const marker = "// Capture a gesture that began before the journey module finished loading.";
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
  const scroller = { scrollHeight: 2400, scrollTop: 0 };
  const documentElement = { scrollHeight: 2400, scrollTop: 0 };
  const document = {
    scrollingElement: scroller,
    documentElement,
    body: { scrollHeight: 2400 },
    hidden: false,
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
    dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
    now = 50;
    dispatch("touchmove", { touches: [{ clientX: 100, clientY: 450 }] });
    now = 80;
    dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  };

  return { window, document, emitted, dispatch, scrollToBottom, setTime, swipeUp, FakeElement };
}

test("all public pages ship the same first-load bootstrap before the deferred journey module", async () => {
  const blocks = [];
  for (const path of publicPages) {
    const html = await read(path);
    blocks.push(extractEarlyBootstrap(html, path));
    assert.ok(html.indexOf("Capture a gesture that began") < html.indexOf("public-page-journey.mjs"), path + " installs the bootstrap before the module");
  }
  assert.equal(blocks[1], blocks[0], "Privacy uses the same bootstrap as the homepage");
  assert.equal(blocks[2], blocks[0], "Terms uses the same bootstrap as the homepage");
});

test("an in-progress first-load gesture survives module startup and fires only once at the document end", async () => {
  const html = await read("index.html");
  const harness = createHarness(extractEarlyBootstrap(html, "index.html"));

  harness.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  harness.setTime(50);
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 450 }] });
  harness.window.__southstabrJourneyModuleReady = true;
  harness.setTime(80);
  harness.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  harness.setTime(90);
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
  harness.setTime(90);
  harness.dispatch("touchend");
  harness.scrollToBottom();

  assert.deepEqual(harness.emitted, []);
  assert.equal(harness.window.__southstabrEarlyJourney.ready, false);
});

test("touch cancellation, direction reversal, horizontal movement and multi-touch never create a navigation intent", async () => {
  const html = await read("index.html");
  const source = extractEarlyBootstrap(html, "index.html");

  const cancelled = createHarness(source);
  cancelled.swipeUp();
  cancelled.setTime(90);
  cancelled.dispatch("touchcancel");
  cancelled.scrollToBottom();
  assert.deepEqual(cancelled.emitted, []);

  const reversed = createHarness(source);
  reversed.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  reversed.setTime(50);
  reversed.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 450 }] });
  reversed.setTime(70);
  reversed.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 470 }] });
  reversed.scrollToBottom();
  assert.deepEqual(reversed.emitted, []);

  const horizontal = createHarness(source);
  horizontal.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  horizontal.setTime(50);
  horizontal.dispatch("touchmove", { touches: [{ clientX: 600, clientY: 450 }] });
  horizontal.scrollToBottom();
  assert.deepEqual(horizontal.emitted, []);

  const multiTouch = createHarness(source);
  multiTouch.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  multiTouch.setTime(50);
  multiTouch.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 450 }, { clientX: 200, clientY: 450 }] });
  multiTouch.scrollToBottom();
  assert.deepEqual(multiTouch.emitted, []);
});

test("slow movement, tiny tremors, expired intent and form-control interaction do not trigger the bootstrap", async () => {
  const html = await read("index.html");
  const source = extractEarlyBootstrap(html, "index.html");

  const slow = createHarness(source);
  slow.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  slow.setTime(1100);
  slow.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  slow.setTime(1200);
  slow.dispatch("touchend");
  slow.scrollToBottom();
  assert.deepEqual(slow.emitted, []);

  const tremors = createHarness(source);
  tremors.dispatch("touchstart", { touches: [{ clientX: 100, clientY: 700 }] });
  for (let index = 1; index <= 40; index += 1) {
    tremors.setTime(index * 20);
    tremors.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 700 - index }] });
  }
  tremors.setTime(850);
  tremors.dispatch("touchend");
  tremors.scrollToBottom();
  assert.deepEqual(tremors.emitted, []);

  const expired = createHarness(source);
  expired.swipeUp();
  expired.setTime(90);
  expired.dispatch("touchend");
  expired.setTime(2000);
  expired.scrollToBottom();
  assert.deepEqual(expired.emitted, []);

  const form = createHarness(source);
  const control = new form.FakeElement();
  control.closest = () => "input";
  form.dispatch("touchstart", { target: control, touches: [{ clientX: 100, clientY: 700 }] });
  form.setTime(80);
  form.dispatch("touchmove", { touches: [{ clientX: 100, clientY: 300 }] });
  form.scrollToBottom();
  assert.deepEqual(form.emitted, []);
});

test("the main controller recognises the main scroll container as the page boundary", async () => {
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
