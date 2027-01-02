(function () {
  "use strict";

  var root = document.documentElement;
  if (!root || root.dataset.tvMode === "true") return;
  // Record stylesheet completion before the parser reaches the page's CSS links.
  // "error" is a settled resource too; failed optional CSS must not masquerade
  // as a still-loading page.
  var stylesheetStates = window.__southstabrStylesheetStates instanceof Map
    ? window.__southstabrStylesheetStates
    : new Map();
  window.__southstabrStylesheetStates = stylesheetStates;
  function recordStylesheetState(event) {
    var link = event.target;
    if (!link || link.tagName !== "LINK" || String(link.rel || "").toLowerCase() !== "stylesheet") return;
    var href = link.href || link.getAttribute("href") || "";
    if (href) stylesheetStates.set(href, event.type === "load" ? "loaded" : "failed");
  }
  document.addEventListener("load", recordStylesheetState, true);
  document.addEventListener("error", recordStylesheetState, true);
  function restoreEssentialHomeAfterModuleFailure(event) {
    var target = event && event.target;
    var source = target && (target.src || target.getAttribute && target.getAttribute("src")) || "";
    if (target && target.tagName && String(target.tagName).toUpperCase() !== "SCRIPT") return;
    if (!/\/assets\/js\/system\/home-experience\.js(?:[?#]|$)/.test(String(source))) return;

    var body = document.body;
    if (!body || !body.classList.contains("home-page")) return;
    var preview = body.querySelector(".preview-wrap");
    var directory = body.querySelector(".home-products");
    if (preview) preview.hidden = true;
    if (directory) {
      directory.hidden = false;
      directory.dataset.contentMode = "compact";
      delete directory.dataset.extensionActive;
    }

    body.dataset.productShowcase = "directory";
    body.dataset.centralizerReady = "true";
    body.dataset.centralizerValidation = "essential-fallback";
    body.dataset.centralizerState = "fallback";
    body.dataset.centralizerFallback = "home-experience-module-failed";
    body.dataset.centralizerActive = "";

    // The optional experience module has failed to load. Publish a stable
    // fallback state so public-page-motion can release the star without
    // waiting forever for a Centralizer that cannot start.
    body.dispatchEvent(new CustomEvent("southstar:centralizerchange", {
      detail: { activeExtensions: [], groups: {}, fallback: true }
    }));
  }
  // Capture module load errors before they can strand the boot sequence.
  // This runs in the synchronous head bootstrap, before the deferred module.
  document.addEventListener("error", restoreEssentialHomeAfterModuleFailure, true);
  window.addEventListener("error", function (event) {
    if (String(event && event.filename || "").includes("/assets/js/system/home-experience.js")) {
      restoreEssentialHomeAfterModuleFailure({ target: { tagName: "SCRIPT", src: event.filename } });
    }
  }, true);

  var reducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // The star preloader also runs on page-journey arrivals. The destination
  // interface stays hidden until its own readiness checks release this layer.

  var navigationType = performance.getEntriesByType &&
    performance.getEntriesByType("navigation")[0] &&
    performance.getEntriesByType("navigation")[0].type;
  if (navigationType === "back_forward") return;

  root.dataset.southstabrBooting = "true";
  if (reducedMotion) root.dataset.southstabrReducedMotion = "true";

  var style = document.createElement("style");
  style.id = "southstabr-motion-bootstrap";
  style.textContent = [
    'html[data-southstabr-booting="true"]::before{content:"";position:fixed;inset:0;z-index:2147483647;background:#ffffff;opacity:1;pointer-events:auto;transition:opacity 520ms cubic-bezier(.22,1,.36,1)}',
    'html[data-theme="dark"][data-southstabr-booting="true"]::before{background:#000000}',
    'html[data-southstabr-booting="true"]::after{content:"";position:fixed;z-index:2147483647;left:50%;top:50%;width:clamp(40px,7vw,58px);height:clamp(40px,7vw,58px);display:grid;place-items:center;color:#fff;font:400 clamp(42px,7vw,58px)/1 Georgia,serif;background:url("/assets/brand/star.svg") center/contain no-repeat;transform:translate3d(-50%,-50%,0) scale(.94);filter:brightness(.22) drop-shadow(0 0 10px rgba(55,75,60,.14));opacity:.72;animation:southstabr-star-breathe 1.42s ease-in-out infinite;transition:opacity 360ms ease,transform 480ms cubic-bezier(.22,1,.36,1),filter 360ms ease}',
    'html[data-theme="dark"][data-southstabr-booting="true"]::after{filter:brightness(1.08) drop-shadow(0 0 17px rgba(255,255,255,.42))}',
    'html[data-southstabr-reduced-motion="true"][data-southstabr-booting="true"]::after{animation:none;opacity:1;transform:translate3d(-50%,-50%,0) scale(1)}',
    'html[data-southstabr-reduced-motion="true"][data-southstabr-fading="true"]::after{animation:southstabr-star-dismiss 180ms ease both}',
    'html[data-southstabr-reduced-motion="true"][data-southstabr-booting="true"]::before{transition:opacity 180ms ease}',
    'html[data-southstabr-booting="true"] body,html[data-southstabr-booting="true"] body *{visibility:hidden!important;pointer-events:none!important}',
    'html[data-southstabr-revealing="true"] body>:not(script):not(style):not(#southstabr-availability-gate){animation:southstabr-unified-reveal 700ms cubic-bezier(.22,1,.36,1) both}',
    '@keyframes southstabr-unified-reveal{from{opacity:0;transform:translate3d(0,16px,0) scale(.996);filter:blur(2px)}to{opacity:1;transform:translate3d(0,0,0) scale(1);filter:blur(0)}}',
    'html[data-southstabr-fading="true"]::before{opacity:0;pointer-events:none}',
    'html[data-southstabr-fading="true"]::after{animation:southstabr-star-dismiss 520ms cubic-bezier(.22,1,.36,1) both}',
    '@keyframes southstabr-star-breathe{0%,100%{opacity:.52;transform:translate3d(-50%,-50%,0) scale(.88)}50%{opacity:1;transform:translate3d(-50%,-50%,0) scale(1.06)}}',
    '@keyframes southstabr-star-dismiss{0%{opacity:.82;transform:translate3d(-50%,-50%,0) scale(1.02) rotate(0deg);filter:blur(0)}55%{opacity:.52;transform:translate3d(-50%,-50%,0) scale(.78) rotate(-12deg);filter:blur(1.5px)}100%{opacity:0;transform:translate3d(-50%,-50%,0) scale(.28) rotate(-28deg);filter:blur(8px)}'
  ].join("");
  (document.head || root).appendChild(style);

  var releaseStarted = false;
  var releasePromise = null;


  async function verifyServiceBeforeReveal() {
    var path = String(window.location && window.location.pathname || "/").replace(/\/+$/, "") || "/";
    if (path === "/terms" || path === "/terms/index.html" ||
        path === "/privacy" || path === "/privacy/index.html") return;
    if (window.SouthstabrAvailabilityGate && window.SouthstabrAvailabilityGate.isActive()) {
      await window.SouthstabrAvailabilityGate.waitForDecision?.();
      return;
    }

    var controller = new AbortController();
    var timeout = window.setTimeout(function () { controller.abort(); }, 7000);
    try {
      var response;
      var data = {};
      try {
        response = await fetch("https://southstabr-core-ingress.southstabr-api.workers.dev/health", {
          method: "GET",
          credentials: "omit",
          cache: "no-store",
          signal: controller.signal,
          headers: { "Accept": "application/json" }
        });
        data = await response.json().catch(function () { return {}; });
      } finally {
        window.clearTimeout(timeout);
      }
      if (!response.ok || data.ok !== true || data.coreReady === false) {
        await window.SouthstabrAvailabilityGate?.show({
          code: data.error || data.reason || "startup_health_unavailable",
          availability: data.availability || null,
          status: response.status
        });
      }
    } catch (error) {
      // A transport timeout or browser-level network error is inconclusive.
      // It must not become a false blocking outage or extend the star loader.
      if (window.navigator?.onLine === false) {
        await window.SouthstabrAvailabilityGate?.show({
          code: "startup_health_offline",
          status: 0
        });
      }
    }
    // A parallel Core request may have raised the gate while the startup
    // health probe was in flight. Reconcile that decision before proceeding.
    if (window.SouthstabrAvailabilityGate?.isActive?.()) {
      await window.SouthstabrAvailabilityGate.waitForDecision?.();
    }
  }

  function releasePreloader() {
    if (releasePromise) return releasePromise;
    if (!releaseStarted && (root.dataset.southstabrBooting !== "true" ||
        root.dataset.southstabrRevealing === "true" || root.dataset.southstabrFading === "true")) {
      return Promise.resolve(false);
    }
    releaseStarted = true;
    releasePromise = (async function () {
      root.dataset.southstabrResolving = "true";
      // Health verification runs alongside the star exit. A slow or
      // inconclusive probe must never extend the visual loading sequence.
      void verifyServiceBeforeReveal();
      delete root.dataset.southstabrResolving;
      root.dataset.southstabrFading = "true";
      // Keep the document hidden until the star's actual exit animation ends.
      var dismissDuration = reducedMotion ? 180 : 520;
      await new Promise(function (resolve) {
        var settled = false;
        // The initial guard must not beat a delayed animation start. Once the
        // browser confirms the real animation start, the fallback is anchored
        // to that event instead of the earlier preloader-release timestamp.
        var fallback = window.setTimeout(finish, reducedMotion ? dismissDuration + 120 : 1500);
        function finish() {
          if (settled) return;
          settled = true;
          root.removeEventListener("animationstart", onAnimationStart);
          root.removeEventListener("animationend", onAnimationEnd);
          window.clearTimeout(fallback);
          resolve();
        }
        function onAnimationStart(event) {
          if (event.target !== root ||
              event.animationName !== "southstabr-star-dismiss") return;
          window.clearTimeout(fallback);
          fallback = window.setTimeout(finish, dismissDuration + 250);
        }
        function onAnimationEnd(event) {
          if (event.target === root &&
              event.animationName === "southstabr-star-dismiss") finish();
        }
        root.addEventListener("animationstart", onAnimationStart);
        root.addEventListener("animationend", onAnimationEnd);
      });

      // The next interface remains concealed for 1.5 seconds after the star
      // has actually finished disappearing, not merely after a guessed timer.
      await new Promise(function (resolve) {
        // Add a small scheduling guard so the observable reveal boundary is
        // never measured before the full 1,500 ms post-animation cooldown.
        window.setTimeout(resolve, 1535);
      });

      // Final boundary honours an outage already committed by the gate,
      // without waiting for an unfinished transport probe.
      await window.SouthstabrAvailabilityGate?.waitForDecision?.();

      delete root.dataset.southstabrBooting;
      delete root.dataset.southstabrFading;
      delete root.dataset.southstabrReducedMotion;
      root.dataset.southstabrRevealing = "true";
      // A pending availability notice is revealed only after the same cooldown.
      window.SouthstabrAvailabilityGate?.revealPending?.();

      // Resolve only after the interface entrance animation has completed.
      await new Promise(function (resolve) {
        window.setTimeout(resolve, reducedMotion ? 180 : 1100);
      });
      delete root.dataset.southstabrRevealing;
      window.dispatchEvent(new CustomEvent("southstabr:preloader-released"));
      return true;
    })();
    return releasePromise;
  }

  window.__southstabrReleasePreloader = releasePreloader;
})();