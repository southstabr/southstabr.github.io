/* TV-only routing, locale bootstrap and display-scale measurement. */
(function () {
  "use strict";

  var root = document.documentElement;
  var ua = String(navigator.userAgent || "");
  var uaData = navigator.userAgentData || null;
  var factors = uaData && Array.isArray(uaData.formFactors) ? uaData.formFactors : [];
  var formFactorTV = factors.some(function (factor) {
    return String(factor).toLowerCase() === "tv";
  });

  var screen = window.screen || {};
  var screenWidth = Number(screen.width || screen.availWidth || 0);
  var screenHeight = Number(screen.height || screen.availHeight || 0);
  var longEdge = Math.max(screenWidth, screenHeight);
  var shortEdge = Math.min(screenWidth, screenHeight);
  var largeLandscapeDisplay = longEdge >= 1280 &&
    shortEdge >= 650 &&
    longEdge / Math.max(1, shortEdge) >= 1.5;

  var explicitTV = /(?:smart[ -]?tv|hbbtv|netcast|tizen|webos|web0s|bravia|viera|roku|appletv|apple ?tv|google ?tv|android tv|fire ?tv|\baft[a-z0-9]*\b|mi ?box|shield tv|vidaa)/i.test(ua);
  var touchPoints = Number(navigator.maxTouchPoints || 0);
  var androidDevice = /Android/i.test(ua);
  var vendorTV = largeLandscapeDisplay &&
    /(?:SamsungBrowser|SMART-TV|SmartTV|TV Safari)/i.test(ua) &&
    !(androidDevice && touchPoints > 1);
  var androidTV = androidDevice &&
    !/(?:Mobile|iPhone|iPad|Tablet)/i.test(ua) &&
    largeLandscapeDisplay &&
    touchPoints <= 1;

  var isTV = formFactorTV || explicitTV || vendorTV || androidTV;
  if (!isTV) return;

  window.__SOUTHSTABR_TV_MODE__ = true;
  root.setAttribute("data-tv-mode", "true");
  root.style.colorScheme = "dark";

  var supportedLocales = ["pt-BR", "es-AR", "en-CA"];
  function readPreferences() {
    try {
      var entries = document.cookie.split(";").map(function (part) {
        return part.trim();
      });
      var item = entries.find(function (part) {
        return part.indexOf("__Host-southstar.preferences.v2=") === 0;
      });
      if (!item) {
        item = entries.find(function (part) {
          return part.indexOf("southstar.preferences.v1=") === 0;
        });
      }
      if (!item) {
        try {
          var languageValue = localStorage.getItem("southstar.language.preference.v1");
          var languageRecord = languageValue ? JSON.parse(languageValue) : null;
          var legacyLanguage = languageRecord && languageRecord.locale
            ? languageRecord.locale
            : localStorage.getItem("spantial.interface-language.v1");
          var legacyTheme = localStorage.getItem("southstar.theme.preference.v1");
          if (supportedLocales.indexOf(legacyLanguage) !== -1) {
            return { v: 2, language: legacyLanguage, theme: legacyTheme };
          }
        } catch (storageError) {}
        return null;
      }
      var value = JSON.parse(decodeURIComponent(item.slice(item.indexOf("=") + 1)));
      return value && [1, 2].indexOf(value.v) !== -1 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function detectLocale(saved) {
    if (supportedLocales.indexOf(saved) !== -1) return saved;

    var browserLanguages = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || ""];
    var browserLocale = String(browserLanguages[0] || "").replace("_", "-").toLowerCase();
    var timeZone = "";
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (error) {}

    if (browserLocale.indexOf("pt") === 0) return "pt-BR";
    if (/^America\/(?:Argentina|Buenos_Aires)/.test(timeZone)) return "es-AR";
    if (/^America\/(?:Araguaina|Bahia|Belem|Boa_Vista|Campo_Grande|Cuiaba|Eirunepe|Fortaleza|Maceio|Manaus|Noronha|Porto_Velho|Recife|Rio_Branco|Santarem|Sao_Paulo)$/.test(timeZone)) return "pt-BR";
    if (browserLocale.indexOf("es") === 0) return "es-AR";
    if (browserLocale === "en-ca") return "en-CA";
    return "pt-BR";
  }

  var preferences = readPreferences();
  var locale = detectLocale(preferences && preferences.language);
  root.lang = locale;
  root.dataset.tvLanguage = locale;

  function persistLocale(next) {
    var theme = preferences && ["light", "dark"].indexOf(preferences.theme) !== -1
      ? preferences.theme
      : null;
    var payload = encodeURIComponent(JSON.stringify({ v: 2, language: next, theme: theme }));
    try {
      document.cookie = "__Host-southstar.preferences.v2=" + payload +
        "; Path=/; Max-Age=31536000; Secure; SameSite=Lax";
    } catch (error) {}
    preferences = { v: 2, language: next, theme: theme };
  }
  persistLocale(locale);

  function updateScale() {
    var visual = window.visualViewport || null;
    var width = Math.max(1, Number(visual && visual.width || root.clientWidth || window.innerWidth || screen.availWidth || screen.width || 1920));
    var height = Math.max(1, Number(visual && visual.height || window.innerHeight || root.clientHeight || screen.availHeight || screen.height || 1080));
    var left = Math.max(0, Number(visual && visual.offsetLeft || 0));
    var top = Math.max(0, Number(visual && visual.offsetTop || 0));
    var scale = Math.max(0.12, Math.min(2.5, width / 1920, height / 1080));

    root.style.setProperty("--tv-scale", scale.toFixed(4));
    root.style.setProperty("--tv-viewport-width", width.toFixed(2) + "px");
    root.style.setProperty("--tv-viewport-height", height.toFixed(2) + "px");
    root.style.setProperty("--tv-viewport-left", left.toFixed(2) + "px");
    root.style.setProperty("--tv-viewport-top", top.toFixed(2) + "px");
    root.dataset.tvScale = scale.toFixed(4);
    root.dataset.tvViewport = Math.round(width) + "x" + Math.round(height);
    root.dataset.tvPixelRatio = String(Number(window.devicePixelRatio || 1).toFixed(2));
  }

  updateScale();
  window.addEventListener("resize", updateScale, { passive: true });
  window.addEventListener("orientationchange", updateScale, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", updateScale, { passive: true });
    window.visualViewport.addEventListener("scroll", updateScale, { passive: true });
  }

  var path = String(window.location.pathname || "/")
    .replace(/\/index\.html?$/i, "")
    .replace(/\/+$/, "") || "/";

  if (path !== "/") {
    root.setAttribute("data-tv-redirecting", "true");
    if (document.head && typeof document.createElement === "function") {
      var redirectStyle = document.createElement("style");
      var redirectMessage = locale === "es-AR"
        ? "Abriendo la guía de acceso de Southstabr"
        : locale === "en-CA"
          ? "Opening the Southstabr TV guide"
          : "Abrindo o guia de acesso da Southstabr";
      redirectStyle.textContent =
        'html[data-tv-redirecting="true"]{background:#080d19!important;color-scheme:dark}' +
        'html[data-tv-redirecting="true"] body{visibility:hidden!important;background:#080d19!important}' +
        'html[data-tv-redirecting="true"]::after{content:"' + redirectMessage + '";position:fixed;z-index:2147483647;inset:0;display:grid;place-items:center;padding:32px;background:radial-gradient(ellipse at 75% 15%,rgba(75,105,219,.25),transparent 38%),linear-gradient(118deg,#080d19,#111a31 60%,#0b1428);color:#f7f8ff;font:600 clamp(18px,2vw,30px) Arial,sans-serif;letter-spacing:.02em;text-align:center}';
      document.head.appendChild(redirectStyle);
    }
    window.location.replace("https://southstabr.github.io/");
  }
})();