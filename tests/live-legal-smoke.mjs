import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const origin = "https://southstabr.github.io";
const revision = "legal-20270101-r3";
const documents = [
  {
    name: "privacy",
    path: "/privacy/",
    sections: 5,
    orderedLists: 4,
    listItems: 22,
    ptFirstSection: "Informações e utilização",
    esFirstSection: "Información y uso",
    ptFirstSubheading: "A. Quem opera o serviço",
    esFirstSubheading: "A. Quién opera el servicio",
    ptHeading: "Aviso de Privacidade.",
    esHeading: "Aviso de Privacidad.",
    ptTitle: "Aviso de Privacidade | Southstabr",
    esTitle: "Aviso de Privacidad | Southstabr"
  },
  {
    name: "terms",
    path: "/terms/",
    sections: 5,
    orderedLists: 1,
    listItems: 5,
    ptFirstSection: "Contas e utilização dos serviços",
    esFirstSection: "Cuentas y uso de los servicios",
    ptFirstSubheading: "A. Acordo e contas",
    esFirstSubheading: "A. Acuerdo y cuentas",
    ptHeading: "Termos de Serviço.",
    esHeading: "Términos del Servicio.",
    ptTitle: "Termos de Serviço | Southstabr",
    esTitle: "Términos del Servicio | Southstabr"
  }
];

async function scrollToDocumentEnd(page) {
  await page.evaluate(() => {
    const footer = document.querySelector("footer, .site-footer");
    if (footer) {
      footer.scrollIntoView({ block: "end", inline: "nearest", behavior: "instant" });
      return;
    }
    const scroller = document.scrollingElement || document.documentElement;
    scroller.scrollTop = scroller.scrollHeight;
    window.scrollTo({ top: Number.MAX_SAFE_INTEGER, left: 0, behavior: "instant" });
  });
  await page.waitForFunction(() => {
    const footer = document.querySelector("footer, .site-footer");
    const viewport = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
    if (footer) {
      const bounds = footer.getBoundingClientRect();
      return bounds.height > 0 && bounds.bottom <= viewport + Math.max(24, Math.round(viewport * 0.035));
    }
    const scroller = document.scrollingElement || document.documentElement;
    const layoutHeight = Math.max(1, scroller.clientHeight || viewport);
    const top = Math.max(window.scrollY || 0, scroller.scrollTop || 0);
    return (scroller.scrollHeight || 0) - (top + layoutHeight) <= Math.max(32, Math.round(layoutHeight * 0.035));
  }, null, { timeout: 15000 });
}

await mkdir("artifacts/legal-pages", { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  // Verify that saved locales are applied before the first animation frame,
  // without relying on the deferred shared language runtime.
  for (const documentSpec of documents) {
    for (const locale of ["pt-BR", "es-AR"]) {
      const firstPaintContext = await browser.newContext({
        locale: "en-CA",
        timezoneId: "America/Toronto",
        viewport: { width: 390, height: 780 }
      });
      if (locale === "pt-BR") {
        await firstPaintContext.addCookies([{
          name: "__Host-southstar.preferences.v2",
          value: encodeURIComponent(JSON.stringify({ v: 2, language: "pt-BR", theme: "dark" })),
          url: origin + "/",

          expires: 1893456000,
          httpOnly: false,
          secure: true,
          sameSite: "Lax"
        }]);
      } else {
        await firstPaintContext.addInitScript(() => {
          localStorage.setItem("southstar.language.preference.v1", JSON.stringify({ locale: "es-AR", source: "manual" }));
          localStorage.setItem("southstar.theme.preference.v1", "dark");
        });
      }
      const firstPaintPage = await firstPaintContext.newPage();
      await firstPaintPage.addInitScript(() => {
        window.__legalFirstFrame = null;
        const sample = () => {
          const heading = document.querySelector("h1");
          if (heading) {
            window.__legalFirstFrame = {
              language: document.documentElement.lang,
              theme: document.documentElement.dataset.theme,
              heading: heading.textContent.trim(),
              title: document.title
            };
            return;
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      await firstPaintPage.route("**/assets/js/global-compatibility.js*", route => route.abort());
      const response = await firstPaintPage.goto(origin + documentSpec.path, { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200, documentSpec.path + " first-paint request must return HTTP 200");
      await firstPaintPage.waitForFunction(() => window.__legalFirstFrame !== null);
      const firstFrame = await firstPaintPage.evaluate(() => window.__legalFirstFrame);
      const expectedHeading = locale === "pt-BR" ? documentSpec.ptHeading : documentSpec.esHeading;
      const expectedTitle = locale === "pt-BR" ? documentSpec.ptTitle : documentSpec.esTitle;
      const expectedSection = locale === "pt-BR" ? documentSpec.ptFirstSection : documentSpec.esFirstSection;
      const expectedSubheading = locale === "pt-BR" ? documentSpec.ptFirstSubheading : documentSpec.esFirstSubheading;
      const expectedDescription = documentSpec.name === "terms"
        ? (locale === "pt-BR" ? "Termos de Serviço da Southstabr." : "Términos del Servicio de Southstabr.")
        : (locale === "pt-BR" ? "Aviso de Privacidade da Southstabr." : "Aviso de Privacidad de Southstabr.");
      assert.equal(firstFrame.language, locale, documentSpec.path + " first frame must use the saved locale");
      assert.equal(firstFrame.theme, "dark", documentSpec.path + " first frame must use the saved theme");
      assert.equal(firstFrame.heading, expectedHeading, documentSpec.path + " first frame must not expose the English heading");
      assert.equal(firstFrame.title, expectedTitle, documentSpec.path + " first frame must use the translated document title");
      assert.equal(await firstPaintPage.locator(".legal-content > section > h2").first().textContent(), expectedSection);
      assert.equal(await firstPaintPage.locator(".legal-subheading").first().textContent(), expectedSubheading);
      assert.equal(await firstPaintPage.locator('meta[name="description"]').getAttribute("content"), expectedDescription);
      assert.equal(await firstPaintPage.locator(".brand").getAttribute("aria-label"),
        locale === "pt-BR" ? "Início da Southstabr" : "Inicio de Southstabr");
      assert.equal(await firstPaintPage.locator("html").getAttribute("data-legal-first-paint"), "ready");
      if (locale === "es-AR") {
        const migration = await firstPaintPage.evaluate(() => ({
          cookie: document.cookie.includes("__Host-southstar.preferences.v2="),
          legacyLanguage: localStorage.getItem("southstar.language.preference.v1"),
          legacyTheme: localStorage.getItem("southstar.theme.preference.v1")
        }));
        assert.equal(migration.cookie, true, "Legacy browser preferences must migrate into the new cookie");
        assert.equal(migration.legacyLanguage, null, "Legacy language storage must be cleared after migration");
        assert.equal(migration.legacyTheme, null, "Legacy theme storage must be cleared after migration");
      }
      await firstPaintPage.waitForFunction(() => document.body.dataset.legalCentralizer === "ready");
      const essentialState = await firstPaintPage.evaluate(() => window.__SOUTHSTABR_LEGAL_CENTRALIZER__?.validate());
      const initialSelection = await firstPaintPage.evaluate(() => window.__SOUTHSTABR_LEGAL_CENTRALIZER__?.getDiagnostics());
      assert.equal(essentialState?.essentialIndependent, true, "Essential CSS must remain available without the shared runtime");
      assert.deepEqual(initialSelection?.selected, [], "An unrecognised device must retain the Essential-only presentation");
      await firstPaintContext.close();
    }
  }

  // A preference chosen on the homepage must be shared by both legal documents.
  const sharedContext = await browser.newContext({
    locale: "en-CA",
    timezoneId: "America/Toronto",
    viewport: { width: 390, height: 780 }
  });
  const sharedPage = await sharedContext.newPage();
  await sharedPage.goto(origin + "/", { waitUntil: "domcontentloaded" });
  await sharedPage.waitForFunction(() => Boolean(window.SouthstarLanguage?.ready));
  await sharedPage.evaluate(async () => {
    await window.SouthstarLanguage.ready;
    await window.SouthstarLanguage.setLanguage("pt-BR");
    await window.SouthstarLanguage.setTheme("dark");
  });
  const savedPreferences = await sharedPage.evaluate(() => {
    const prefix = "__Host-southstar.preferences.v2=";
    const item = document.cookie.split(";").map(value => value.trim()).find(value => value.startsWith(prefix));
    return item ? JSON.parse(decodeURIComponent(item.slice(prefix.length))) : null;
  });
  assert.equal(savedPreferences?.language, "pt-BR", "The homepage must persist the selected language in the shared cookie");
  assert.equal(savedPreferences?.theme, "dark", "The homepage must persist the selected theme in the shared cookie");
  for (const path of ["/terms/", "/privacy/"]) {
    const response = await sharedPage.goto(origin + path, { waitUntil: "domcontentloaded" });
    assert.equal(response?.status(), 200, path + " must load with homepage preferences");
    assert.equal(await sharedPage.locator("html").getAttribute("lang"), "pt-BR", path + " must read the homepage language cookie on first paint");
    assert.equal(await sharedPage.locator("html").getAttribute("data-theme"), "dark", path + " must read the homepage theme cookie on first paint");
  }
  await sharedContext.close();

  // Essential legal content must remain usable when every optional integration is unavailable.
  for (const documentSpec of documents) {
    const degradedContext = await browser.newContext({
      locale: "en-CA",
      timezoneId: "America/Toronto",
      viewport: { width: 390, height: 780 }
    });
    const degradedPage = await degradedContext.newPage();
    const externalRequests = [];
    degradedPage.on("request", request => {
      if (/neon\\.tech|stripe\\.com/i.test(request.url())) externalRequests.push(request.url());
    });
    await degradedPage.route("**/assets/js/global-compatibility.js*", route => route.abort());
    await degradedPage.route("**/assets/js/centralizer/legal-centralizer.mjs*", route => route.abort());
    await degradedPage.route("https://fonts.googleapis.com/**", route => route.abort());
    await degradedPage.route("https://fonts.gstatic.com/**", route => route.abort());
    const degradedResponse = await degradedPage.goto(origin + documentSpec.path, { waitUntil: "domcontentloaded" });
    assert.equal(degradedResponse?.status(), 200, documentSpec.path + " remains available when optional JavaScript fails");
    assert.equal(await degradedPage.locator("h1").textContent(), documentSpec.name === "terms" ? "Terms of Service." : "Privacy Notice.");
    assert.equal(await degradedPage.locator(".legal-content > section").count(), documentSpec.sections);
    assert.equal(await degradedPage.locator(".legal-content").isVisible(), true);
    assert.equal(await degradedPage.locator('link[href*="/assets/css/essential/legal.css"]').evaluate(link => Boolean(link.sheet)), true);
    assert.equal(await degradedPage.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
    assert.deepEqual(externalRequests, [], documentSpec.path + " must not require Neon or Stripe to render legal content");
    await degradedContext.close();
  }

  for (const documentSpec of documents) {
    const context = await browser.newContext({
      locale: "en-CA",
      timezoneId: "America/Toronto",
      viewport: { width: 1440, height: 960 }
    });
    const page = await context.newPage();
    const browserErrors = [];
    const failedFirstPartyResponses = [];

    page.on("pageerror", error => browserErrors.push("uncaught: " + error.message));
    page.on("console", message => {
      const url = message.location().url || "";
      if (message.type() === "error" && (!url || url.startsWith(origin))) {
        browserErrors.push("console: " + message.text());
      }
    });
    page.on("response", response => {
      if (response.url().startsWith(origin) && response.status() >= 400) {
        failedFirstPartyResponses.push(response.status() + " " + response.url());
      }
    });

    const response = await page.goto(origin + documentSpec.path, { waitUntil: "domcontentloaded" });
    assert.equal(response?.status(), 200, documentSpec.path + " must return HTTP 200");
    await page.waitForFunction(() => Boolean(window.SouthstarLanguage?.ready));
    await page.evaluate(() => window.SouthstarLanguage.ready);
    await page.waitForFunction(() => document.body.dataset.legalCentralizer === "ready");

    assert.equal(
      await page.locator("body").getAttribute("data-publication-revision"),
      revision,
      documentSpec.path + " must serve the current publication revision"
    );
    const selector = page.locator(".language-switcher-host");
    await selector.waitFor({ state: "visible" });
    assert.equal(await page.locator(".legal-content > section").count(), documentSpec.sections);
    assert.equal(await page.locator(".legal-index").count(), 0, "The redundant reading guide is removed");
    assert.equal(await page.locator(".legal-navigation a").count(), 0, "Redundant legal navigation is removed");
    assert.equal(await page.locator(".legal-header-actions .legal-navigation-cta").count(), 0, "The header create-account action is removed");
    assert.equal(await page.locator("footer a[href='/']").count(), 0, "The footer Home link is removed");
    assert.equal(await page.locator("#policy-content #contact").count(), 0, "The operator contact block is removed");
    assert.equal(await page.locator(".legal-header-actions .language-switcher-host").count(), 1);
    await page.waitForFunction(() => document.documentElement.dataset.pageJourneyReady === "true");
    assert.equal(await page.locator('script[src*="public-page-journey.mjs?v=southstabr-circular-journey-v8"]').count(), 1, "Legal pages load the gesture module");
    assert.equal(await page.locator('link[href*="public-page-journey.css?v=southstabr-circular-journey-v8"]').count(), 1, "Legal pages load the arrow stylesheet");
    await scrollToDocumentEnd(page);
    const arrow = page.locator(".journey-indicator");
    assert.equal(await arrow.count(), 1, "The journey indicator has one reusable, initially hidden element");
    const preGestureState = await arrow.evaluate(element => ({
      hidden: element.hidden,
      visibleClass: element.classList.contains("is-visible"),
      progress: element.dataset.progress ?? null,
      ariaValue: element.getAttribute("aria-valuenow")
    }));
    assert.equal(preGestureState.hidden, true, "The indicator stays hidden before deliberate user input");
    assert.equal(preGestureState.visibleClass, false, "The indicator has no visible state before deliberate user input");
    if (preGestureState.progress !== null) assert.equal(preGestureState.progress, "0.000", "A hidden indicator must not show progress before a gesture");
    if (preGestureState.ariaValue !== null) assert.equal(preGestureState.ariaValue, "0", "A hidden indicator must expose zero progress before a gesture");
    await page.evaluate(async () => {
      if (typeof Touch !== "function" || typeof TouchEvent !== "function") {
        throw new Error("The browser must support touch events for the legal journey gesture test.");
      }
      const target = document.body;
      const x = Math.max(16, Math.floor(window.innerWidth / 2));
      const startY = Math.max(16, window.innerHeight - 24);
      const makeTouch = clientY => new Touch({
        identifier: 17, target, clientX: x, clientY,
        pageX: x, pageY: clientY, screenX: x, screenY: clientY
      });
      const start = makeTouch(startY);
      document.dispatchEvent(new TouchEvent("touchstart", {
        bubbles: true, cancelable: true,
        touches: [start], targetTouches: [start], changedTouches: [start]
      }));
      await new Promise(resolve => setTimeout(resolve, 60));
      const move = makeTouch(startY - 12);
      document.dispatchEvent(new TouchEvent("touchmove", {
        bubbles: true, cancelable: true,
        touches: [move], targetTouches: [move], changedTouches: [move]
      }));
    });
    await arrow.waitFor({ state: "visible" });
    assert.equal(await arrow.count(), 1, "One journey indicator appears after an upward gesture at the document end");
    assert.equal((await arrow.locator(".journey-indicator__arrow").textContent()).trim(), "↑", "The indicator contains one upward arrow");
    assert.match(await arrow.getAttribute("aria-label") || "", /Pull up to continue/i, "The indicator exposes accessible gesture guidance");
    assert.equal(await page.locator(".journey-actions, .journey-next-link, [data-journey-continue]").count(), 0, "No button or clickable continuation control is created");
    assert.equal(await page.locator("footer a").count(), 2, "The ordinary legal footer links remain available");
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.equal(await page.locator(".legal-layout").evaluate(element => getComputedStyle(element).display), "block");
    const intro = page.locator(".legal-intro .lede");
    assert.equal(await intro.count(), 1, "Each legal document has exactly one introductory paragraph");
    assert.equal(await page.locator(".legal-intro .legal-note").count(), 0, "The introduction has no detached note");
    assert.equal(await page.locator(".legal-intro .legal-meta").count(), 0, "Revision details are part of the paragraph, not separate metadata");
    const englishIntro = await intro.textContent();
    assert.match(englishIntro, /second legal revision group/i, "The English introduction includes the revised publication number");
    assert.match(englishIntro, /29 December 2026/, "The English introduction includes its last-update date");
    const desktopTitleRhythm=await page.evaluate(()=>{
      const masthead=document.querySelector(".legal-page .sitebar").getBoundingClientRect();
      const title=document.querySelector(".legal-intro h1").getBoundingClientRect();
      const lede=document.querySelector(".legal-intro .lede").getBoundingClientRect();
      const sections=[...document.querySelectorAll(".legal-content>section")];
      return {
        headerToTitle:title.top-masthead.bottom,
        introToFirstChapter:sections[0].querySelector("h2").getBoundingClientRect().top-lede.bottom,
        nextChapter:sections[1].querySelector("h2").getBoundingClientRect().top-sections[0].getBoundingClientRect().bottom,
        titleBottomMargin:getComputedStyle(sections[0].querySelector("h2")).marginBottom
      };
    });
    assert.ok(desktopTitleRhythm.headerToTitle<=32,documentSpec.path+" main title is close to the header");
    assert.ok(desktopTitleRhythm.introToFirstChapter<=40,documentSpec.path+" first chapter does not have an oversized top gap");
    assert.ok(desktopTitleRhythm.nextChapter<=32,documentSpec.path+" later chapter titles use compact spacing");
    assert.equal(desktopTitleRhythm.titleBottomMargin,"15px",documentSpec.path+" keeps the original space below titles");
    const noteLayout=await page.locator(".legal-note").evaluateAll(nodes=>{
      const result=[];
      for(const node of nodes){
        const rect=node.getBoundingClientRect(),parent=node.parentElement.getBoundingClientRect(),style=getComputedStyle(node);
        result.push({ratio:rect.width/Math.max(1,parent.width),rightGap:Math.abs(parent.right-rect.right),leftRatio:(rect.left-parent.left)/Math.max(1,parent.width),background:style.backgroundColor,border:style.borderTopWidth,padding:style.padding});
      }
      return result;
    });
    assert.equal(noteLayout.length,1, "The document keeps one contextual note in the body, separate from the introduction");
    for(const note of noteLayout){
      assert.ok(note.ratio>=.5&&note.ratio<=1, "Desktop notes use the normal reading measure");
      assert.ok(note.leftRatio<=.02, "Desktop notes begin at the normal left text edge");
      assert.equal(note.background,"rgba(0, 0, 0, 0)", "Notes have no card background");
      assert.equal(note.border,"0px", "Notes have no box border");
      assert.equal(note.padding,"0px", "Notes have no inner card padding");
    }

    assert.equal(await page.locator(".brand span").count(), 0, "The header keeps only the star mark");
    assert.equal(await page.locator(".legal-content ul").count(), 0, "Legal lists use letters, not bullets");
    assert.equal(await page.locator('.legal-content ol[type="a"]').count(), documentSpec.orderedLists);
    assert.equal(await page.locator('.legal-content ol[type="a"] > li').count(), documentSpec.listItems);
    assert.equal(await page.locator('.legal-content ol[type="I"]').count(),1, "Official legal references use one Roman-numeral list");
    assert.equal(await page.locator('.legal-content ol[type="I"] > li').count(),3, "All official legal references remain linked");
    const hierarchy = await page.locator(".legal-content").evaluate(root => ({ main:parseFloat(getComputedStyle(root.querySelector(":scope > section > h2")).fontSize), sub:parseFloat(getComputedStyle(root.querySelector(".legal-subheading")).fontSize) }));
    assert.ok(hierarchy.sub < hierarchy.main, "Subheadings remain visually secondary");
    assert.equal(await page.locator(".legal-content p").first().evaluate(element => getComputedStyle(element).wordBreak), "normal");
    assert.equal(await page.locator(".legal-content p").first().evaluate(element => getComputedStyle(element).hyphens), "none");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);

    const centralizer = await page.evaluate(() => window.__SOUTHSTABR_LEGAL_CENTRALIZER__?.validate());
    assert.equal(centralizer?.essentialIndependent, true, "Essential legal content is available");
    assert.deepEqual(centralizer?.missingSelectedStylesheets, [], "Every selected extension stylesheet is loaded");

    await page.screenshot({
      path: "artifacts/legal-pages/" + documentSpec.name + "-desktop.png",
      fullPage: true
    });

    await selector.evaluate(element => element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await page.waitForFunction(() => document.documentElement.dataset.themeTransition === undefined);
    const darkText = await page.locator(".legal-content p").first().evaluate(element => getComputedStyle(element).color);
    const darkBackground = await page.locator("body").evaluate(element => getComputedStyle(element).backgroundColor);
    assert.notEqual(darkText, "rgba(0, 0, 0, 0)", documentSpec.path + " must retain visible dark-theme body text");
    const darkIntro = await page.locator(".legal-intro .lede").evaluate(element => ({
      background:getComputedStyle(element).backgroundColor,
      borderWidth:getComputedStyle(element).borderLeftWidth
    }));
    assert.equal(darkIntro.background, "rgba(0, 0, 0, 0)", documentSpec.path + " introduction remains plain text in dark mode");
    assert.equal(darkIntro.borderWidth, "0px", documentSpec.path + " introduction has no artificial side border in dark mode");
    assert.equal(darkBackground, "rgb(0, 0, 0)", documentSpec.path + " uses an absolute-black dark canvas");
    await page.screenshot({
      path: "artifacts/legal-pages/" + documentSpec.name + "-dark.png",
      fullPage: true
    });

    await selector.evaluate(element => element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
    await page.waitForFunction(() => document.documentElement.dataset.themeTransition === undefined);
    const lightBackground = await page.locator("body").evaluate(element => getComputedStyle(element).backgroundColor);
    assert.equal(lightBackground, "rgb(241, 242, 238)", documentSpec.path + " preserves the light theme");
    await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").click());
    await selector.evaluate(element => element.shadowRoot.querySelector('[data-language="pt-BR"]').click());
    await page.waitForFunction(() => document.documentElement.lang === "pt-BR");
    await page.waitForFunction(expected => document.querySelector("h1")?.textContent.trim() === expected, documentSpec.ptHeading);
    await page.waitForFunction(expected => document.title === expected, documentSpec.ptTitle);
    await page.waitForFunction(() => document.documentElement.dataset.languageTransition === undefined);
    await page.waitForFunction(() => /segundo grupo de revisão jurídica/i.test(document.querySelector(".legal-intro .lede")?.textContent || ""));
    await page.waitForFunction(() => /1º de janeiro de 2027/i.test(document.querySelector(".legal-intro .lede")?.textContent || ""));
    await page.waitForFunction(expected => document.querySelector(".legal-content > section > h2")?.textContent.trim() === expected, documentSpec.ptFirstSection);
    await page.waitForFunction(expected => document.querySelector(".legal-subheading")?.textContent.trim() === expected, documentSpec.ptFirstSubheading);

    await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").click());
    await selector.evaluate(element => element.shadowRoot.querySelector('[data-language="es-AR"]').click());
    await page.waitForFunction(() => document.documentElement.lang === "es-AR");
    await page.waitForFunction(expected => document.querySelector("h1")?.textContent.trim() === expected, documentSpec.esHeading);
    await page.waitForFunction(expected => document.title === expected, documentSpec.esTitle);
    await page.waitForFunction(() => document.documentElement.dataset.languageTransition === undefined);
    await page.waitForFunction(() => /segundo grupo de revisión legal/i.test(document.querySelector(".legal-intro .lede")?.textContent || ""));
    await page.waitForFunction(() => /1 de enero de 2027/i.test(document.querySelector(".legal-intro .lede")?.textContent || ""));
    await page.waitForFunction(expected => document.querySelector(".legal-content > section > h2")?.textContent.trim() === expected, documentSpec.esFirstSection);
    await page.waitForFunction(expected => document.querySelector(".legal-subheading")?.textContent.trim() === expected, documentSpec.esFirstSubheading);

    await page.setViewportSize({ width: 390, height: 780 });
    const mobileNotes=await page.locator(".legal-note").evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width/Math.max(1,node.parentElement.getBoundingClientRect().width)));
    assert.ok(mobileNotes.every(ratio=>ratio>=.9), "Mobile notes expand to a comfortable full-width panel");

    await page.waitForFunction(() => document.body.dataset.legalExtensions === "");
    assert.equal(await page.locator(".legal-index").count(), 0, "Mobile documents do not gain a substitute guide");
    assert.equal(await page.locator(".legal-header-actions .legal-navigation-cta").count(), 0);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
      true,
      documentSpec.path + " must not overflow horizontally on mobile"
    );
    await page.screenshot({
      path: "artifacts/legal-pages/" + documentSpec.name + "-mobile.png",
      fullPage: true
    });

    for (const [width,height] of [[320,720],[390,780],[430,900],[768,1024],[1024,768],[1440,960]]) {
      const previousRevision=Number(await page.locator("body").getAttribute("data-legal-centralizer-revision")||0);
      await page.setViewportSize({width,height});
      await page.waitForFunction(previous=>Number(document.body.dataset.legalCentralizerRevision||0)>previous,previousRevision);
      const metrics=await page.evaluate(()=>{
        const masthead=document.querySelector(".legal-page .sitebar").getBoundingClientRect();
        const mainTitle=document.querySelector(".legal-intro h1").getBoundingClientRect();
        const lede=document.querySelector(".legal-intro .lede").getBoundingClientRect();
        const sections=[...document.querySelectorAll(".legal-content>section")];
        return {
          viewport:document.documentElement.clientWidth,
          document:document.documentElement.scrollWidth,
          extensions:(document.body.dataset.legalExtensions||"").split(" ").filter(Boolean),
          heading:mainTitle.width,
          headerActions:document.querySelector(".legal-header-actions").getBoundingClientRect().width,
          headerToTitle:mainTitle.top-masthead.bottom,
          introToFirstChapter:sections[0].querySelector("h2").getBoundingClientRect().top-lede.bottom,
          nextChapter:sections[1].querySelector("h2").getBoundingClientRect().top-sections[0].getBoundingClientRect().bottom,
          titleBottomMargin:getComputedStyle(sections[0].querySelector("h2")).marginBottom
        };
      });
      assert.equal(metrics.document<=metrics.viewport+1,true,documentSpec.path+" overflows at "+width+"px");
      assert.ok(metrics.heading<=metrics.viewport,true,documentSpec.path+" heading exceeds the viewport at "+width+"px");
      assert.ok(metrics.headerActions>0,documentSpec.path+" header actions disappear at "+width+"px");
      if(width<=430){
        assert.ok(metrics.headerToTitle<=22,documentSpec.path+" main title sits close to the header at "+width+"px");
        assert.ok(metrics.introToFirstChapter<=34,documentSpec.path+" first chapter has compact spacing at "+width+"px");
        assert.ok(metrics.nextChapter<=24,documentSpec.path+" chapter titles have compact spacing at "+width+"px");
        assert.deepEqual(metrics.extensions,[],documentSpec.path+" should use Essential-only presentation at "+width+"px");
      }else{
        assert.ok(metrics.headerToTitle<=32,documentSpec.path+" main title stays close to the header at "+width+"px");
        assert.ok(metrics.introToFirstChapter<=40,documentSpec.path+" first chapter has compact spacing at "+width+"px");
        assert.ok(metrics.nextChapter<=32,documentSpec.path+" chapter titles use compact spacing at "+width+"px");
      }
      assert.equal(metrics.titleBottomMargin,"15px",documentSpec.path+" preserves the space below titles");
      if(width===768||width===1024)assert.equal(metrics.extensions.includes("A2"),true,documentSpec.path+" should select the medium extension at "+width+"px");
      if(width===1440)assert.equal(metrics.extensions.includes("A1"),true,documentSpec.path+" should select the wide extension at "+width+"px");
    }

    const fallbackContext=await browser.newContext({locale:"en-CA",viewport:{width:1440,height:960}});
    const fallbackPage=await fallbackContext.newPage();
    await fallbackPage.route("**/assets/css/extensions/**",route=>route.abort());
    const fallbackResponse=await fallbackPage.goto(origin+documentSpec.path,{waitUntil:"domcontentloaded"});
    assert.equal(fallbackResponse?.status(),200);
    await fallbackPage.waitForFunction(()=>document.body.dataset.legalCentralizerFallback==="essential");
    assert.equal(await fallbackPage.locator(".legal-content > section").count(),documentSpec.sections,"Essential markup remains available when every extension fails");
    assert.equal(await fallbackPage.locator(".legal-content").isVisible(),true,"Legal content remains readable without optional CSS");
    assert.equal(await fallbackPage.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,"Essential layout remains overflow-free without optional CSS");
    const fallbackValidation=await fallbackPage.evaluate(()=>window.__SOUTHSTABR_LEGAL_CENTRALIZER__?.validate());
    assert.equal(fallbackValidation?.essentialIndependent,true);
    await fallbackContext.close();

    // A failed extension in one group must not disable the independent group.
    const independentGroup = documentSpec.name === "terms" ? "B1" : "B2";
    const independentStylesheet = documentSpec.name === "terms" ? "terms-catalogue.css" : "privacy-data.css";
    for (const [failedStylesheet, retainedId, restoredId] of [
      ["legal-wide-reading.css", independentGroup, "A1"],
      [independentStylesheet, "A1", independentGroup]
    ]) {
      const partialContext = await browser.newContext({
        locale: "en-CA",
        viewport: { width: 1440, height: 960 }
      });
      const partialPage = await partialContext.newPage();
      const partialErrors = [];
      partialPage.on("pageerror", error => partialErrors.push(error.message));
      const routePattern = "**/assets/css/extensions/" + failedStylesheet + "*";
      await partialPage.route(routePattern, route => route.abort());
      const partialResponse = await partialPage.goto(origin + documentSpec.path, { waitUntil: "domcontentloaded" });
      assert.equal(partialResponse?.status(), 200);
      await partialPage.waitForFunction(() =>
        document.body.dataset.legalCentralizer === "ready" &&
        document.body.dataset.legalCentralizerFallback === "essential"
      );
      const partialActive = (await partialPage.locator("body").getAttribute("data-legal-extensions") || "").split(" ").filter(Boolean);
      assert.equal(partialActive.includes(retainedId), true, documentSpec.path + " must retain the independent " + retainedId + " extension");
      assert.equal(partialActive.includes(restoredId), false, documentSpec.path + " must not claim the failed " + restoredId + " extension is active");
      assert.equal(await partialPage.locator(".legal-content").isVisible(), true);
      await partialPage.unroute(routePattern);
      await partialPage.evaluate(() => window.__SOUTHSTABR_LEGAL_CENTRALIZER__?.retryFailedStylesheets());
      await partialPage.waitForFunction(expected => {
        const active = (document.body.dataset.legalExtensions || "").split(" ").filter(Boolean);
        return document.body.dataset.legalCentralizerFallback === "none" && active.includes("A1") && active.includes(expected);
      }, independentGroup);
      const recovered = await partialPage.evaluate(() => window.__SOUTHSTABR_LEGAL_CENTRALIZER__?.validate());
      assert.deepEqual(recovered?.missingSelectedStylesheets, [], documentSpec.path + " must recover the retried extension");
      assert.deepEqual(partialErrors, [], documentSpec.path + " extension isolation produced browser errors");
      await partialContext.close();
    }

    assert.deepEqual(browserErrors, [], documentSpec.path + " produced first-party browser errors: " + browserErrors.join(" | "));
    assert.deepEqual(failedFirstPartyResponses, [], documentSpec.path + " had failed first-party responses: " + failedFirstPartyResponses.join(" | "));
    console.log("Live legal page verified: " + documentSpec.path + " revision " + revision + ", editorial structure, Centralizer fallback, themes, locales, six viewport sizes, and no first-party browser errors.");
    await context.close();
  }
} finally {
  await browser.close();
}
