/* Early device gate: keep unsupported television browsers out of every app route. */
(function () {
  "use strict";

  var root = document.documentElement;
  var ua = String(navigator.userAgent || "");
  var uaData = navigator.userAgentData || null;
  var factors = uaData && Array.isArray(uaData.formFactors) ? uaData.formFactors : [];
  var formFactorTV = factors.some(function (factor) {
    return String(factor).toLowerCase() === "tv";
  });

  var explicitTV = /\b(?:smart[ -]?tv|hbbtv|netcast|webos|web0s|bravia|viera|roku(?: tv)?|apple ?tv|google ?tv|android tv|fire ?tv|aft[a-z0-9]*|mi ?box|shield tv|vidaa|hisense.*tv|philips.*tv|panasonic.*tv)\b/i.test(ua);

  var screen = window.screen || {};
  var screenWidth = Number(screen.width || 0);
  var screenHeight = Number(screen.height || 0);
  var longEdge = Math.max(screenWidth, screenHeight);
  var shortEdge = Math.min(screenWidth, screenHeight);
  var largeLandscapeDisplay = longEdge >= 1280 &&
    shortEdge >= 650 &&
    longEdge / Math.max(1, shortEdge) >= 1.5;
  var touchPoints = Number(navigator.maxTouchPoints || 0);
  var androidTVDisplay = /Android/i.test(ua) &&
    !/(?:Mobile|iPhone|iPad|Tablet)/i.test(ua) &&
    largeLandscapeDisplay &&
    touchPoints <= 1;

  var isTelevision = formFactorTV || explicitTV || androidTVDisplay;
  if (!isTelevision) return;

  window.__SOUTHSTABR_TV_MODE__ = true;

  var path = String(window.location.pathname || "/")
    .replace(/\/index\.html?$/i, "")
    .replace(/\/+$/, "") || "/";

  if (path !== "/") {
    root.setAttribute("data-tv-redirecting", "true");

    if (document.head && typeof document.createElement === "function") {
      var redirectStyle = document.createElement("style");
      redirectStyle.textContent =
        'html[data-tv-redirecting="true"]{background:#080d19!important;color-scheme:dark}' +
        'html[data-tv-redirecting="true"] body{visibility:hidden!important;background:#080d19!important}' +
        'html[data-tv-redirecting="true"]::after{content:"Opening the Southstabr TV guide";position:fixed;z-index:2147483647;inset:0;display:grid;place-items:center;padding:32px;background:radial-gradient(ellipse at 75% 15%,rgba(75,105,219,.25),transparent 38%),linear-gradient(118deg,#080d19,#111a31 60%,#0b1428);color:#f7f8ff;font:600 clamp(18px,2vw,30px) Arial,sans-serif;letter-spacing:.02em;text-align:center}';
      document.head.appendChild(redirectStyle);
    }

    window.location.replace("https://southstabr.github.io/");
    return;
  }

  root.setAttribute("data-tv-mode", "true");
  root.style.colorScheme = "dark";
})();