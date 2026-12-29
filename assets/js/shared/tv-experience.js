/* Language controls and navigation policy for the dedicated TV screen. */
(function () {
  "use strict";

  var root = document.documentElement;
  if (root.getAttribute("data-tv-mode") !== "true") return;

  var copy = {
    "pt-BR": {
      "brand-caption":"ESPAÇOS DIGITAIS, FEITOS COM CUIDADO",
      "status":"GUIA DE ACESSO PARA TV",
      "eyebrow":"UM AVISO SOBRE ESTA TELA",
      "heading-main":"Uma experiência melhor da Southstabr começa em uma",
      "heading-highlight":"tela diferente.",
      "description":"A Southstabr não oferece suporte a navegadores de televisão. As áreas interativas da plataforma foram desenvolvidas para celulares, tablets e computadores, onde a navegação, a entrada na conta e os controles funcionam de maneira mais confiável.",
      "device-heading":"Abra a Southstabr em um destes dispositivos",
      "phone":"Celular","tablet":"Tablet","laptop":"Notebook","desktop":"Computador",
      "account-title":"Esta tela serve apenas como orientação.",
      "account-description":"Não é possível entrar, criar uma conta ou alterar os dados da conta pela TV. Continue em um dispositivo compatível.",
      "qr-kicker":"CONTINUE EM OUTRO DISPOSITIVO",
      "qr-title":"Escaneie para abrir a Southstabr",
      "official":"SITE OFICIAL",
      "scan-instruction":"Abra a câmera do celular e aponte para o QR code. Depois, toque no link exibido.",
      "manual-note":"Não conseguiu escanear? Digite o endereço acima no celular, tablet ou computador.",
      "why-label":"POR QUE ESTA PÁGINA APARECE",
      "why-copy":"Os navegadores de TV variam bastante e não conseguem oferecer uma experiência confiável para todas as ferramentas da Southstabr.",
      "next-label":"O QUE FAZER AGORA",
      "next-copy":"Escaneie o código, abra a página inicial e continue pelo celular, tablet, notebook ou computador.",
      "privacy-label":"SUA PRIVACIDADE",
      "privacy-copy":"Este guia nunca solicita sua senha ou dados de pagamento. Use o endereço oficial exibido acima.",
      "footer-line":"UMA PLATAFORMA. A TELA CERTA PARA CADA TAREFA.",
      "footer-label":"Guia de acesso para TV",
      "language-label":"Idioma da tela",
      "home-label":"Página inicial da Southstabr",
      "qr-alt":"Código QR para abrir https://southstabr.github.io/",
      "page-title":"Southstabr | Acesso pela TV",
      "page-description":"A Southstabr não oferece suporte a navegadores de televisão. Abra o site em um celular, tablet ou computador."
    },
    "es-AR": {
      "brand-caption":"ESPACIOS DIGITALES, HECHOS CON CUIDADO",
      "status":"GUÍA DE ACCESO PARA TV",
      "eyebrow":"UN AVISO SOBRE ESTA PANTALLA",
      "heading-main":"Una mejor experiencia de Southstabr empieza en otra",
      "heading-highlight":"pantalla.",
      "description":"Southstabr no ofrece compatibilidad con navegadores de televisión. Las áreas interactivas de la plataforma están diseñadas para celulares, tabletas y computadoras, donde la navegación, el acceso a la cuenta y los controles funcionan de forma más confiable.",
      "device-heading":"Abrí Southstabr en uno de estos dispositivos",
      "phone":"Celular","tablet":"Tableta","laptop":"Portátil","desktop":"Computadora",
      "account-title":"Esta pantalla es solo una guía.",
      "account-description":"No podés iniciar sesión, crear una cuenta ni cambiar los datos de tu cuenta desde el televisor. Continuá en un dispositivo compatible.",
      "qr-kicker":"CONTINUÁ EN OTRO DISPOSITIVO",
      "qr-title":"Escaneá para abrir Southstabr",
      "official":"SITIO OFICIAL",
      "scan-instruction":"Abrí la cámara de tu celular y apuntá al código QR. Después, tocá el enlace que aparece.",
      "manual-note":"¿No podés escanearlo? Escribí la dirección de arriba en tu celular, tableta o computadora.",
      "why-label":"POR QUÉ APARECE ESTA PÁGINA",
      "why-copy":"Los navegadores de TV son muy diferentes entre sí y no pueden ofrecer una experiencia confiable para todas las herramientas de Southstabr.",
      "next-label":"QUÉ HACER AHORA",
      "next-copy":"Escaneá el código, abrí la página principal y continuá desde un celular, tableta, portátil o computadora.",
      "privacy-label":"TU PRIVACIDAD",
      "privacy-copy":"Esta guía nunca te pide la contraseña ni los datos de pago. Usá la dirección oficial que aparece arriba.",
      "footer-line":"UNA PLATAFORMA. LA PANTALLA ADECUADA PARA CADA TAREA.",
      "footer-label":"Guía de acceso para TV",
      "language-label":"Idioma de la pantalla",
      "home-label":"Página principal de Southstabr",
      "qr-alt":"Código QR para abrir https://southstabr.github.io/",
      "page-title":"Southstabr | Acceso desde TV",
      "page-description":"Southstabr no ofrece compatibilidad con navegadores de televisión. Abrí el sitio desde un celular, tableta o computadora."
    },
    "en-CA": {
      "brand-caption":"DIGITAL SPACES, THOUGHTFULLY MADE",
      "status":"TELEVISION ACCESS GUIDE",
      "eyebrow":"A NOTE ABOUT THIS SCREEN",
      "heading-main":"A better Southstabr experience starts on a",
      "heading-highlight":"different screen.",
      "description":"Southstabr does not support TV browsers. The platform's interactive areas are designed for phones, tablets and computers, where navigation, sign-in and account controls can work reliably.",
      "device-heading":"Open Southstabr on one of these devices",
      "phone":"Phone","tablet":"Tablet","laptop":"Laptop","desktop":"Desktop",
      "account-title":"This screen is only a guide.",
      "account-description":"You cannot sign in, create an account or change account details on this TV. Continue on a supported device instead.",
      "qr-kicker":"CONTINUE ON YOUR DEVICE",
      "qr-title":"Scan to open Southstabr",
      "official":"OFFICIAL SITE",
      "scan-instruction":"Open your phone's camera and point it at the QR code. Tap the link that appears.",
      "manual-note":"Can't scan? Type the address above on your phone, tablet or computer.",
      "why-label":"WHY THIS PAGE APPEARS",
      "why-copy":"TV browsers vary widely and cannot provide a dependable experience for every Southstabr tool.",
      "next-label":"WHAT TO DO NEXT",
      "next-copy":"Scan the code, open the homepage and continue from a phone, tablet, laptop or desktop computer.",
      "privacy-label":"YOUR PRIVACY",
      "privacy-copy":"This guide never asks for your password or payment details. Use the official address shown above.",
      "footer-line":"ONE PLATFORM. THE RIGHT SCREEN FOR EVERY TASK.",
      "footer-label":"TV access guide",
      "language-label":"Screen language",
      "home-label":"Southstabr homepage",
      "qr-alt":"QR code to open https://southstabr.github.io/",
      "page-title":"Southstabr | TV access",
      "page-description":"Southstabr does not support TV browsers. Open the site on a phone, tablet or computer."
    }
  };

  var names = {
    "pt-BR": "Português (Brasil)",
    "es-AR": "Español (Argentina)",
    "en-CA": "English (Canada)"
  };
  var allowed = Object.keys(copy);
  var locale = allowed.indexOf(root.dataset.tvLanguage) !== -1
    ? root.dataset.tvLanguage
    : "pt-BR";

  function readSavedPreferences() {
    try {
      var item = document.cookie.split(";").map(function (part) {
        return part.trim();
      }).find(function (part) {
        return part.indexOf("__Host-southstar.preferences.v2=") === 0;
      });
      if (!item) return null;
      var value = JSON.parse(decodeURIComponent(item.slice(item.indexOf("=") + 1)));
      return value && [1, 2].indexOf(value.v) !== -1 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function saveLocale(next) {
    var saved = readSavedPreferences();
    var theme = saved && ["light", "dark"].indexOf(saved.theme) !== -1 ? saved.theme : null;
    var payload = encodeURIComponent(JSON.stringify({ v: 2, language: next, theme: theme }));
    try {
      document.cookie = "__Host-southstar.preferences.v2=" + payload +
        "; Path=/; Max-Age=31536000; Secure; SameSite=Lax";
    } catch (error) {}
    try {
      if (typeof CustomEvent === "function") {
        window.dispatchEvent(new CustomEvent("southstar:preferenceschange"));
        window.dispatchEvent(new CustomEvent("southstar:languagechange", { detail: { locale: next } }));
      }
    } catch (error) {}
  }

  function renderLanguage(next, persist) {
    if (allowed.indexOf(next) === -1) return;
    locale = next;
    var strings = copy[locale];
    root.lang = locale;
    root.dataset.tvLanguage = locale;

    document.querySelectorAll("#tv-experience [data-tv-copy]").forEach(function (element) {
      var key = element.getAttribute("data-tv-copy");
      if (Object.prototype.hasOwnProperty.call(strings, key)) element.textContent = strings[key];
    });

    document.querySelectorAll("#tv-experience button[data-tv-language]").forEach(function (button) {
      var selected = button.getAttribute("data-tv-language") === locale;
      button.setAttribute("aria-pressed", String(selected));
      button.setAttribute("title", names[button.getAttribute("data-tv-language")] || "");
    });

    var switcher = document.querySelector("[data-tv-language-switcher]");
    if (switcher) switcher.setAttribute("aria-label", strings["language-label"]);

    var brand = document.querySelector("#tv-experience .tv-brand");
    if (brand) brand.setAttribute("aria-label", strings["home-label"]);

    var qr = document.querySelector("#tv-experience .tv-qr-frame img");
    if (qr) qr.setAttribute("alt", strings["qr-alt"]);

    document.title = strings["page-title"];
    var description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", strings["page-description"]);

    if (persist) saveLocale(locale);
  }

  document.addEventListener("click", function (event) {
    var button = event.target && event.target.closest
      ? event.target.closest("[data-tv-language]")
      : null;
    if (!button) return;
    event.preventDefault();
    renderLanguage(button.getAttribute("data-tv-language"), true);
  }, true);

  // The TV guide is a closed destination: page links and scripted pop-ups may
  // only remain on the canonical Southstabr homepage.
  function canonicalHome(value) {
    try {
      var target = new URL(value, window.location.href);
      return target.origin === "https://southstabr.github.io" &&
        (target.pathname === "/" || target.pathname === "/index.html");
    } catch (error) {
      return false;
    }
  }

  document.addEventListener("click", function (event) {
    var anchor = event.target && event.target.closest
      ? event.target.closest("a[href]")
      : null;
    if (!anchor || canonicalHome(anchor.href)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.location.replace("https://southstabr.github.io/");
  }, true);

  document.addEventListener("submit", function (event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  try {
    var originalOpen = window.open;
    window.open = function (url) {
      if (!url || canonicalHome(url)) return originalOpen.apply(window, arguments);
      return null;
    };
  } catch (error) {}

  renderLanguage(locale, false);
})();