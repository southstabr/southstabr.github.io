import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(process.cwd());
const origin = "http://127.0.0.1:4174";
const apiOrigin = "https://southstabr-core-ingress.southstabr-api.workers.dev";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json"
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, origin).pathname);
    const relative = pathname.endsWith("/") ? pathname + "index.html" : pathname;
    const file = resolve(root, "." + relative);
    if (file !== root && !file.startsWith(root + sep)) throw new Error("Invalid path");
    const info = await stat(file);
    if (!info.isFile()) throw new Error("Not a file");
    response.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

await new Promise(resolveListen => server.listen(4174, "127.0.0.1", resolveListen));
const browser = await chromium.launch({ headless: true });

async function openHome({
  viewport = { width: 1440, height: 900 },
  phone = false,
  desktopRequestedPhone = false,
  blockedAsset = null,
  audit = false
} = {}) {
  const page = await browser.newPage({
    viewport,
    hasTouch: phone || desktopRequestedPhone,
    deviceScaleFactor: phone || desktopRequestedPhone ? 3 : 1
  });

  await page.addInitScript(() => {
    window.__centralizerEvents = [];
    window.__southstabrInterfaceReady = false;
    window.__southstabrPreloaderReleased = false;
    window.addEventListener("southstabr:interface-ready", () => {
      window.__southstabrInterfaceReady = true;
    });
    window.addEventListener("southstabr:preloader-released", () => {
      window.__southstabrPreloaderReleased = true;
    });
    document.addEventListener("southstar:centralizerchange", event => {
      const target = event.target;
      window.__centralizerEvents.push({
        activeExtensions: event.detail?.activeExtensions || [],
        groups: event.detail?.groups || {},
        productShowcase: target?.dataset?.productShowcase || null,
        previewHidden: target?.querySelector?.(".preview-wrap")?.hidden ?? null,
        fallback: target?.dataset?.centralizerFallback || null
      });
    }, true);
  });

  if (phone || desktopRequestedPhone) {
    await page.addInitScript(({ desktopMode }) => {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        get: () => desktopMode
          ? "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36"
          : "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
      });
      Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, get: () => 5 });
      Object.defineProperty(screen, "width", { configurable: true, get: () => 390 });
      Object.defineProperty(screen, "height", { configurable: true, get: () => 844 });
    }, { desktopMode: desktopRequestedPhone });
  }

  await page.route(apiOrigin + "/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/health") {
      return route.fulfill({
        status: 200,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify({ ok: true, coreReady: true })
      });
    }
    return route.fulfill({
      status: 401,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify({ error: "unauthenticated", message: "No active customer session." })
    });
  });
  let assetBlocked = Boolean(blockedAsset);
  if (blockedAsset) {
    await page.route(blockedAsset, route => assetBlocked ? route.abort() : route.continue());
  }

  const pageErrors = [];
  const assetErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("response", response => {
    if (response.url().startsWith(origin + "/assets/") && response.status() >= 400) {
      assetErrors.push({ url: response.url(), status: response.status() });
    }
  });

  const suffix = audit ? "?centralizerAudit=1" : "";
  await page.goto(origin + "/" + suffix, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() =>
    document.querySelector(".site-footer .footer-links") &&
    document.querySelectorAll(".product-tile").length === 4
  );
  return {
    page,
    pageErrors,
    assetErrors,
    unblockAsset: () => { assetBlocked = false; }
  };
}

async function waitForCentralizer(page) {
  await page.waitForFunction(() =>
    document.querySelector(".home-page")?.dataset.centralizerReady === "true"
  , null, { timeout: 12000 });
  // The layout may be evaluated while the star still owns the viewport.
  // Assert only after the preloader has completed and Centralizer has
  // revalidated the same composition against the revealed DOM.
  await page.waitForFunction(() => {
    const page = document.querySelector(".home-page");
    const released = window.__southstabrInterfaceReady === true &&
      window.__southstabrPreloaderReleased === true;
    const validation = page?.dataset.centralizerValidation;
    const fallback = page?.dataset.centralizerState === "fallback";
    return released && (validation === "passed" || validation === "essential-fallback" || fallback);
  }, null, { timeout: 20000 });
}

async function waitForHomeAuth(page) {
  await page.waitForFunction(() => {
    const actions = document.querySelector(".hero-actions");
    return actions && actions.dataset.authState && actions.dataset.authState !== "pending";
  }, null, { timeout: 12000 });
}

async function snapshot(page) {
  return page.evaluate(() => {
    const bounds = selector => {
      const element = document.querySelector(selector);
      const rect = element?.getBoundingClientRect();
      return rect ? { top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height } : null;
    };
    const visible = selector => {
      const element = document.querySelector(selector);
      if (!element || element.hidden) return false;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    };
    const directory = document.querySelector(".home-products");
    const grid = directory?.querySelector(".product-grid");
    const footer = document.querySelector(".site-footer");
    const hero = document.querySelector(".home-hero");
    const header = document.querySelector(".site-header");
    const h1 = document.querySelector("#home-title");
    const actions = [...(document.querySelectorAll(".hero-actions a") || [])].filter(link => !link.hidden && getComputedStyle(link).display !== "none" && getComputedStyle(link).visibility !== "hidden");
    const directoryBounds = bounds(".home-products");
    const footerBounds = bounds(".site-footer");
    const optionalScope = element => {
      let ancestor = element.parentElement;
      while (ancestor && ancestor !== document.querySelector(".home-page")) {
        if (["supporting","decorative"].includes(ancestor.dataset.contentPriority)) return true;
        ancestor = ancestor.parentElement;
      }
      return false;
    };
    const essential = [...document.querySelectorAll('[data-content-priority="essential"]')]
      .filter(element => !optionalScope(element));
    const essentialVisible = essential.every(element => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return !element.closest("[hidden]") && style.display !== "none" &&
        style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    });
    const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
    const heroTop = hero?.getBoundingClientRect().top ?? 0;
    const h1Top = h1?.getBoundingClientRect().top ?? 0;
    return {
      device: document.documentElement.dataset.deviceClass || "unclassified",
      layoutFlow: document.documentElement.dataset.layoutFlow || "unclassified",
      presentation: document.querySelector(".home-page").dataset.productShowcase || "baseline",
      activeExtensions: (document.querySelector(".home-page").dataset.centralizerActive || "").split(" ").filter(Boolean),
      previewVisible: visible(".preview-wrap"),
      previewDiagnostics: (() => {
        const element = document.querySelector(".preview-wrap");
        const style = element ? getComputedStyle(element) : null;
        const page = document.querySelector(".home-page");
        return {
          hidden: element?.hidden ?? null,
          display: style?.display ?? null,
          visibility: style?.visibility ?? null,
          width: element?.getBoundingClientRect().width ?? 0,
          extensionActive: element?.dataset.extensionActive || null,
          presentation: page?.dataset.productShowcase || null,
          activeExtensions: page?.dataset.centralizerActive || "",
          fallback: page?.dataset.centralizerFallback || null,
          centralizerState: page?.dataset.centralizerState || null,
          centralizerValidation: page?.dataset.centralizerValidation || null,
          revision: page?.dataset.centralizerRevision || null,
          centralizerEvents: window.__centralizerEvents || []
        };
      })(),
      directoryVisible: visible(".home-products"),
      directoryColumns: grid ? getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length : 0,
      cardHeights: [...(directory?.querySelectorAll(".product-tile") || [])].map(item => item.getBoundingClientRect().height),
      essentialCount: essential.length,
      essentialVisible,
      heroHeaderGap: heroTop - headerBottom,
      headingHeaderGap: h1Top - headerBottom,
      layoutDiagnostics: {
        header: header ? {
          top: header.getBoundingClientRect().top,
          bottom: header.getBoundingClientRect().bottom,
          height: header.getBoundingClientRect().height,
          marginBottom: getComputedStyle(header).marginBottom
        } : null,
        hero: hero ? {
          top: hero.getBoundingClientRect().top,
          paddingTop: getComputedStyle(hero).paddingTop,
          marginTop: getComputedStyle(hero).marginTop,
          position: getComputedStyle(hero).position
        } : null,
        heading: h1 ? {
          top: h1.getBoundingClientRect().top,
          marginTop: getComputedStyle(h1).marginTop,
          lineHeight: getComputedStyle(h1).lineHeight
        } : null,
        mainPaddingTop: getComputedStyle(document.querySelector(".home-page main")).paddingTop,
        deviceClass: document.documentElement.dataset.deviceClass
      },
      actions: actions.map(link => ({
        text: link.textContent.trim().replace(/\s+/g," "),
        href: link.getAttribute("href"),
        height: link.getBoundingClientRect().height,
        width: link.getBoundingClientRect().width
      })),
      directoryBounds,
      footerBounds,
      footerGap: directoryBounds && footerBounds ? footerBounds.top - directoryBounds.bottom : null,
      footerLinks: [...(footer?.querySelectorAll("a.footer-link") || [])].map(link => link.textContent.trim()),
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
      documentHeight: document.documentElement.scrollHeight,
      hasExploreButton: [...document.querySelectorAll(".hero-actions a")].some(link => link.textContent.includes("Explore the spaces"))
    };
  });
}

try {
  // Desktop: the rich preview should be selected when its real dimensions fit.
  {
    const { page, pageErrors, assetErrors } = await openHome({ viewport: { width: 1440, height: 900 }, audit: true });
    await waitForCentralizer(page);
    await waitForHomeAuth(page);
    const view = await snapshot(page);
    assert.equal(view.device, "computer");
    assert.equal(view.activeExtensions.includes("A1"), true, "A1 should be selected on a spacious desktop");
    assert.equal(view.previewVisible, true, "A1 preview must be rendered when Centralizer selects it: " + JSON.stringify(view.previewDiagnostics));
    assert.equal(view.directoryVisible, true, "The product directory remains visible alongside the optional preview");
    assert.equal(view.cardHeights.length, 4);
    assert.equal(view.essentialVisible, true, "Every page-level Essential content region remains visible");
    assert.equal(view.actions.length, 2);
    assert.deepEqual(view.actions.map(item => item.href), ["/register/","/account/"]);
    assert.equal(view.hasExploreButton, false);
    assert.equal(view.documentWidth <= view.viewportWidth + 1, true, "Desktop layout must not overflow horizontally");
    assert.deepEqual(view.footerLinks, ["Privacy Notice", "Terms of Service"]);
    assert.equal(pageErrors.length, 0, "The desktop homepage must not emit uncaught JavaScript errors: " + pageErrors.join(" | "));
    assert.equal(assetErrors.length, 0, "All local homepage assets must load: " + JSON.stringify(assetErrors));

    const dictionaryTab = page.locator('[data-preview-tab="dictionary"]');
    await dictionaryTab.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(
      await page.locator('[data-preview-tab="moneta"]').getAttribute("aria-selected"),
      "true",
      "ArrowRight must advance the focused preview tab."
    );
    assert.equal(await page.locator('[data-preview-panel="moneta"]').isVisible(), true);

    const themeControls=page.locator(".language-switcher-host");
    await themeControls.waitFor({state:"visible"});
    await themeControls.evaluate(element=>element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="dark"&&!document.documentElement.dataset.themeTransition);
    const darkSurfaces=await page.evaluate(()=>({
      canvas:getComputedStyle(document.querySelector(".home-page")).backgroundColor,
      preview:getComputedStyle(document.querySelector(".preview-window")).backgroundColor
    }));
    assert.equal(darkSurfaces.canvas,"rgb(0, 0, 0)","The homepage dark canvas is absolute black");
    assert.notEqual(darkSurfaces.preview,darkSurfaces.canvas,"The preview retains a distinct dark surface");
    await themeControls.evaluate(element=>element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="light"&&!document.documentElement.dataset.themeTransition);
    const lightCanvas=await page.locator(".home-page").evaluate(element=>getComputedStyle(element).backgroundColor);
    assert.equal(lightCanvas,"rgb(246, 247, 243)","The existing light homepage palette remains intact");
    await page.close();
  }

  // Normal phone: a single-column directory, no hidden preview slot, compact cards.
  {
    const { page, pageErrors, assetErrors } = await openHome({
      viewport: { width: 390, height: 844 },
      phone: true
    });
    await waitForCentralizer(page);
    await waitForHomeAuth(page);
    const view = await snapshot(page);
    assert.equal(view.device, "handheld");
    assert.equal(view.layoutFlow, "vertical");
    assert.equal(view.presentation, "directory");
    assert.equal(view.activeExtensions.includes("A2"), false, "Handhelds use the Essential page styles without an optional desktop stylesheet");
    assert.equal(view.activeExtensions.includes("A1"), false);
    assert.equal(view.previewVisible, false);
    assert.equal(view.directoryVisible, true);
    assert.equal(view.directoryColumns, 1);
    assert.equal(view.cardHeights.length, 4);
    assert.equal(view.essentialVisible, true, "No Essential copy or actions may be hidden on a phone");
    assert.ok(view.headingHeaderGap >= 0 && view.headingHeaderGap < 30, "The hero title should sit close to the header: " + view.headingHeaderGap);
    assert.deepEqual(view.actions.map(item => item.href), ["/register/","/account/"]);
    assert.ok(view.actions.every(item => item.height >= 48), "Account actions need comfortable touch targets");
    assert.deepEqual(view.actions.map(item => item.text), ["Create account","Sign in"], "The homepage exposes only the two account actions");
    assert.equal(view.hasExploreButton, false);
    assert.ok(view.cardHeights.every(height => height < 420), "Handheld cards must not retain oversized desktop minimum heights: " + view.cardHeights.join(", "));
    assert.ok(view.footerGap >= 0 && view.footerGap < 180, "The legal footer must follow the visible directory without a blank reserved region: " + view.footerGap);
    assert.equal(view.documentWidth <= view.viewportWidth + 1, true, "The phone layout must not overflow horizontally");
    assert.deepEqual(view.footerLinks, ["Privacy Notice", "Terms of Service"]);
    assert.equal(pageErrors.length, 0, "The phone homepage must not emit uncaught JavaScript errors: " + pageErrors.join(" | "));
    assert.equal(assetErrors.length, 0, "All local phone assets must load: " + JSON.stringify(assetErrors));
    await page.close();
  }

  // Chrome's desktop-site mode: the physical phone must retain the same layout choice.
  {
    const { page, pageErrors } = await openHome({
      viewport: { width: 980, height: 844 },
      desktopRequestedPhone: true
    });
    await waitForCentralizer(page);
    await waitForHomeAuth(page);
    const view = await snapshot(page);
    assert.equal(view.device, "handheld");
    assert.equal(view.layoutFlow, "vertical");
    assert.equal(view.presentation, "directory");
    assert.equal(view.activeExtensions.includes("A2"), false);
    assert.equal(view.activeExtensions.includes("A1"), false);
    assert.equal(view.previewVisible, false);
    assert.equal(view.directoryVisible, true);
    assert.equal(view.directoryColumns, 1);
    assert.equal(view.essentialVisible, true);
    assert.ok(view.headingHeaderGap >= 0 && view.headingHeaderGap < 30, "Desktop-site mode must keep the hero title close to the header: " + JSON.stringify({gap:view.headingHeaderGap,layout:view.layoutDiagnostics}));
    assert.equal(view.layoutDiagnostics.hero.paddingTop, "10px", "Desktop-site phone mode must use the compact handheld hero inset");
    assert.ok(view.footerGap >= 0 && view.footerGap < 180, "Desktop-site mode must not retain a blank region: " + view.footerGap);
    assert.equal(view.documentWidth <= view.viewportWidth + 1, true);
    assert.equal(pageErrors.length, 0, "Desktop-site phone mode must not emit uncaught JavaScript errors: " + pageErrors.join(" | "));
    await page.close();
  }

  // If the rich extension stylesheet is unavailable, the compact directory takes over.
  {
    const { page, pageErrors } = await openHome({
      viewport: { width: 1440, height: 900 },
      blockedAsset: /home-experience\.css/
    });
    await waitForCentralizer(page);
    await waitForHomeAuth(page);
    const view = await snapshot(page);
    assert.equal(view.activeExtensions.includes("A1"), false);
    assert.equal(view.activeExtensions.includes("A2"), true);
    assert.equal(view.previewVisible, false);
    assert.equal(view.directoryVisible, true);
    assert.equal(view.cardHeights.length, 4);
    assert.equal(view.documentWidth <= view.viewportWidth + 1, true);
    assert.equal(pageErrors.length, 0, "A failed optional presentation must not break the page: " + pageErrors.join(" | "));
    await page.close();
  }

  // A failed optional directory enhancement must not remove Essential copy; an explicit retry can recover.
  {
    const { page, pageErrors, unblockAsset } = await openHome({
      viewport: { width: 1100, height: 820 },
      audit: true,
      blockedAsset: /home-directory\.css/
    });
    await waitForCentralizer(page);
    await page.evaluate(() => window.__SOUTHSTABR_CENTRALIZER__?.setExtensionEnabled("A1", false));
    await page.waitForFunction(() =>
      window.__SOUTHSTABR_CENTRALIZER__?.getState().failedStylesheets.some(path => path.includes("home-directory.css"))
    , null, { timeout: 8000 });
    const view = await snapshot(page);
    assert.equal(view.directoryVisible, true, "Essential markup must remain visible when the directory CSS fails");
    assert.equal(view.cardHeights.length, 4);
    assert.equal(view.documentWidth <= view.viewportWidth + 1, true);
    // Release the simulated outage before asking the engine to retry the failed asset.
    unblockAsset();
    const retries = await page.evaluate(() => window.__SOUTHSTABR_CENTRALIZER__.retryFailedStylesheets());
    assert.equal(retries, 1);
    await page.waitForFunction(() => {
      const state = window.__SOUTHSTABR_CENTRALIZER__?.getState();
      return state && state.failedStylesheets.length === 0 &&
        Object.values(state.stylesheets).some(item => item.state === "loaded");
    }, null, { timeout: 10000 });
    assert.equal((await snapshot(page)).directoryVisible, true);
    assert.equal(pageErrors.length, 0, "A failed and recovered stylesheet must not break the page: " + pageErrors.join(" | "));
    await page.close();
  }

  // If the page-level Centralizer module is missing, the static Essential page still works.
  {
    const { page, pageErrors } = await openHome({
      viewport: { width: 390, height: 844 },
      phone: true,
      blockedAsset: /home-experience\.js/
    });
    await page.waitForFunction(() =>
      document.body.dataset.centralizerState === "fallback" &&
      document.body.dataset.centralizerValidation === "essential-fallback" &&
      window.__southstabrInterfaceReady === true &&
      window.__southstabrPreloaderReleased === true
    , null, { timeout: 10000 });
    const view = await snapshot(page);
    assert.equal(view.previewVisible, false);
    assert.equal(view.directoryVisible, true);
    assert.equal(view.cardHeights.length, 4);
    assert.equal(view.documentWidth <= view.viewportWidth + 1, true);
    assert.deepEqual(view.footerLinks, ["Privacy Notice", "Terms of Service"]);
    assert.equal(await page.locator('[data-home-auth-action="register"]').getAttribute("href"), "/register/");
    assert.equal(await page.locator('[data-home-auth-action="signin"]').getAttribute("href"), "/account/");
    assert.equal(view.essentialVisible, true);
    assert.equal(view.hasExploreButton, false);
    assert.equal(pageErrors.length, 0);
    await page.close();
  }

  console.log("Homepage visual smoke tests passed: dark/light canvas, desktop preview, handheld parity, desktop-site mode, CSS failure fallback, stylesheet retry, and module-independent Essential content.");
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

