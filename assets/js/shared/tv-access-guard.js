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
  var largeLandscapeDisplay = Math.max(screenWidth, screenHeight) >= 1600 &&
    Math.min(screenWidth, screenHeight) >= 700 &&
    Math.max(screenWidth, screenHeight) / Math.max(1, Math.min(screenWidth, screenHeight)) >= 1.5;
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
    window.location.replace("https://southstabr.github.io/");
    return;
  }

  root.setAttribute("data-tv-mode", "true");
  root.style.colorScheme = "dark";
})();