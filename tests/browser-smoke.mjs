import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(process.cwd());
const origin = "http://127.0.0.1:4173";
const apiOrigin = "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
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
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

await new Promise(resolveListen => server.listen(4173, "127.0.0.1", resolveListen));
const browser = await chromium.launch({ headless: true });

function profile(accessStatus = "active") {
  return {
    user: { id: "browser-smoke-user", username: "browser-smoke", lastLoginAt: "2026-12-26T12:00:00.000Z" },
    access: { status: accessStatus, validUntil: "2027-12-26T12:00:00.000Z" },
    subscription: null,
    systems: [],
    recentActivity: []
  };
}

async function openPage({ authenticated = false, logoutStatus = 200, accessStatus = "active", viewport = { width: 1280, height: 900 } } = {}) {
  let session = authenticated;
  const page = await browser.newPage({ viewport });
  await page.route(apiOrigin + "/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = {
      "access-control-allow-origin": origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
      "content-type": "application/json"
    };
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers, body: "" });
      return;
    }
    let status = 200;
    let body = {};
    if (url.pathname === "/auth/me") {
      status = session ? 200 : 401;
      body = session ? profile(accessStatus) : { error: "unauthorized", message: "Session expired." };
    } else if (url.pathname === "/preferences/language") {
      status = session ? 200 : 401;
      body = session ? { language: "en-CA", supportedLanguages: ["pt-BR", "es-AR", "en-CA"] } : { error: "unauthorized" };
    } else if (url.pathname === "/plans") {
      body = {
        plans: [{
          id: "browser-smoke-plan",
          code: "essential-monthly",
          name: "Essential",
          tier_code: "essential",
          price_cents: 1500,
          currency: "BRL",
          billing_interval: "monthly",
          family_seats: 0,
          is_active: true,
          description: "A browser-test membership.",
          features: { "areas.total_limit": 4, "areas.family_exclusive_limit": 0 }
        }]
      };
    } else if (url.pathname === "/auth/logout") {
      status = logoutStatus;
      if (status === 200) {
        session = false;
        body = { ok: true };
      } else {
        body = { error: "logout_unavailable", message: "Test logout failure." };
      }
    } else if (url.pathname === "/payments/current") {
      body = { status: "expired", retryUrl: "/register/", message: "Test checkout expired." };
    } else if (url.pathname === "/activity/access") {
      body = { ok: true };
    }
    await route.fulfill({ status, headers, body: JSON.stringify(body) });
  });
  page.setMockSession = value => { session = Boolean(value); };
  return page;
}

async function waitForLanguage(page) {
  await page.waitForFunction(() => Boolean(window.SouthstarLanguage?.ready));
  await page.evaluate(() => window.SouthstarLanguage.ready);
}

try {
  // Anonymous entry pages remain available, while the selector is mounted on authorised routes.
  {
    const page = await openPage();
    await page.goto(origin + "/");
    await page.waitForFunction(() => document.documentElement.dataset.authRouteStatus === "unauthenticated");
    await waitForLanguage(page);
    assert.equal(await page.locator(".language-switcher-host").count(), 1);
    await page.goto(origin + "/account/");
    await waitForLanguage(page);
    assert.equal(await page.locator(".language-switcher-host").count(), 1);
    await page.goto(origin + "/register/");
    await waitForLanguage(page);
    assert.equal(await page.locator(".language-switcher-host").count(), 1);
    await page.locator("#register-form").waitFor();
    await page.locator(".plan-card").first().waitFor();
    await page.close();
  }

  // A valid session redirects all incompatible public entry points, including a fragment URL.
  for (const path of ["/#projects", "/account/", "/register/"]) {
    const page = await openPage({ authenticated: true });
    await page.goto(origin + path);
    await page.waitForURL("**/dashboard/");
    await page.locator("#account-state").waitFor();
    assert.equal(new URL(page.url()).pathname, "/dashboard/");
    await page.close();
  }

  // Browser back/forward and fragment navigation must re-check the authoritative session.
  {
    const page = await openPage();
    await page.goto(origin + "/");
    await page.waitForFunction(() => document.documentElement.dataset.authRouteStatus === "unauthenticated");
    await page.goto(origin + "/terms/");
    page.setMockSession(true);
    await page.goBack();
    await page.waitForURL("**/dashboard/");
    await page.goForward();
    await page.waitForURL("**/terms/");
    await page.goBack();
    await page.waitForURL("**/dashboard/");
    await page.close();
  }
  {
    const page = await openPage();
    await page.goto(origin + "/");
    await page.waitForFunction(() => document.documentElement.dataset.authRouteStatus === "unauthenticated");
    page.setMockSession(true);
    await page.evaluate(() => { window.location.hash = "projects"; });
    await page.waitForURL("**/dashboard/");
    await page.close();
  }

  // Payment callbacks are technical exceptions and must not be redirected by the public-route guard.
  {
    const page = await openPage();
    await page.goto(origin + "/account/?payment=pending");
    await waitForLanguage(page);
    await page.locator("#payment-pending").waitFor();
    assert.equal(new URL(page.url()).pathname, "/account/");
    assert.equal(new URL(page.url()).searchParams.get("payment"), "pending");
    assert.equal(await page.locator(".language-switcher-host").count(), 0, "Payment callback is not the sign-in environment");
    await page.close();
  }

  // Legal documents expose the central language preference in their own navigation.
  for (const path of ["/terms/", "/privacy/"]) {
    const page = await openPage();
    await page.goto(origin + path);
    await waitForLanguage(page);
    const selector = page.locator(".language-switcher-host");
    assert.equal(await selector.count(), 1, path);
    assert.equal(await selector.evaluate(element => element.classList.contains("is-legal")), true);
    assert.equal(await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").textContent.includes("Language")), true);
    const before = await page.locator("h1").textContent();
    const currentLocale = await page.locator("html").getAttribute("lang");
    const targetLocale = currentLocale === "pt-BR" ? "es-AR" : "pt-BR";
    await selector.locator(".trigger").click();
    await selector.locator('[data-language="' + targetLocale + '"]').click();
    await page.waitForFunction(target => document.documentElement.lang === target,targetLocale);
    assert.notEqual(await page.locator("h1").textContent(),before,"Legal document content must follow the selected locale: " + path);
    await page.close();
  }
  {
    const page = await openPage();
    await page.goto(origin + "/renewal/");
    await waitForLanguage(page);
    assert.equal(await page.locator(".language-switcher-host").count(),0,"Renewal is not an authorised language-switcher route");
    await page.close();
  }

  // Sign-out only navigates away after the server confirms that the session was ended.
  {
    const page = await openPage({ authenticated: true });
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({ hasText: "ACCOUNT CONNECTED" }).waitFor();
    await page.locator("#signout-button").click();
    await page.waitForURL("**/");
    await page.waitForFunction(() => document.documentElement.dataset.authRouteStatus === "unauthenticated");
    assert.equal(new URL(page.url()).pathname, "/");
    await page.close();
  }
  {
    const page = await openPage({ authenticated: true, logoutStatus: 503 });
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({ hasText: "ACCOUNT CONNECTED" }).waitFor();
    await page.locator("#signout-button").click();
    await page.locator("#account-state").filter({ hasText: "SIGN OUT FAILED" }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/dashboard/");
    assert.equal(await page.locator("#signout-button").isEnabled(), true);
    await page.close();
  }

  // The existing landing and authenticated dashboard headers remain within compact viewports.
  {
    const page = await openPage();
    await page.goto(origin + "/");
    await waitForLanguage(page);
    for (const width of [1440, 1152, 1024, 960, 768, 390, 320, 280, 195]) {
      await page.setViewportSize({ width, height: width < 500 ? 740 : 900 });
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth
      }));
      assert.equal(dimensions.scrollWidth <= dimensions.viewportWidth + 1, true, "Landing horizontal overflow at " + width + "px");
    }
    await page.close();
  }
  {
    const page = await openPage({ authenticated: true });
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({ hasText: "ACCOUNT CONNECTED" }).waitFor();
    for (const width of [1440, 1152, 1024, 960, 768, 390, 320, 280, 195]) {
      await page.setViewportSize({ width, height: width < 500 ? 740 : 900 });
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth
      }));
      assert.equal(dimensions.scrollWidth <= dimensions.viewportWidth + 1, true, "Dashboard horizontal overflow at " + width + "px");
      assert.equal(await page.locator(".language-switcher-host").count(), 1);
    }
    await page.close();
  }

  // A phone requesting the desktop site retains the compact physical-device composition.
  {
    const page=await openPage({viewport:{width:980,height:900}});
    await page.addInitScript(()=>{
      Object.defineProperty(window.screen,"width",{configurable:true,value:390});
      Object.defineProperty(window.screen,"height",{configurable:true,value:844});
      Object.defineProperty(navigator,"userAgent",{configurable:true,value:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36"});
      Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,value:5});
    });
    await page.goto(origin+"/");
    await waitForLanguage(page);
    const profile=await page.locator("html").evaluate(element=>({
      width:element.dataset.viewportProfile,mode:element.dataset.mobileBrowserMode,input:element.dataset.inputMode
    }));
    assert.equal(profile.width,"compact");
    assert.equal(profile.mode,"desktop-requested");
    assert.equal(profile.input,"touch");
    assert.equal(await page.locator(".hero").evaluate(element=>getComputedStyle(element).minHeight),"0px");
    await page.close();
  }

// Portrait and landscape profiles are tested independently for phones and tablets.
  {
    const page=await openPage({viewport:{width:844,height:390}});
    await page.addInitScript(()=>{
      Object.defineProperty(window.screen,"width",{configurable:true,value:844});
      Object.defineProperty(window.screen,"height",{configurable:true,value:390});
      Object.defineProperty(navigator,"userAgent",{configurable:true,value:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36"});
      Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,value:5});
    });
    await page.goto(origin+"/");
    await waitForLanguage(page);
    let profile=await page.locator("html").evaluate(element=>({
      viewport:element.dataset.viewportProfile,
      orientation:element.dataset.viewportOrientation,
      device:element.dataset.deviceClass
    }));
    assert.equal(profile.viewport,"compact");
    assert.equal(profile.orientation,"landscape");
    assert.equal(profile.device,"handheld");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"Mobile landscape has no horizontal overflow");
    await page.close();
  }
  {
    const page=await openPage({viewport:{width:1024,height:768}});
    await page.addInitScript(()=>{
      Object.defineProperty(window.screen,"width",{configurable:true,value:1024});
      Object.defineProperty(window.screen,"height",{configurable:true,value:768});
      Object.defineProperty(navigator,"userAgent",{configurable:true,value:"Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"});
      Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,value:5});
    });
    await page.goto(origin+"/");
    await waitForLanguage(page);
    let profile=await page.locator("html").evaluate(element=>({
      viewport:element.dataset.viewportProfile,
      orientation:element.dataset.viewportOrientation,
      device:element.dataset.deviceClass
    }));
    assert.equal(profile.viewport,"tablet");
    assert.equal(profile.orientation,"landscape");
    assert.equal(profile.device,"tablet");
    await page.setViewportSize({width:768,height:1024});
    await page.evaluate(()=>{
      Object.defineProperty(window.screen,"width",{configurable:true,value:768});
      Object.defineProperty(window.screen,"height",{configurable:true,value:1024});
      window.dispatchEvent(new Event("orientationchange"));
    });
    await page.waitForFunction(()=>document.documentElement.dataset.viewportOrientation==="portrait");
    profile=await page.locator("html").evaluate(element=>({
      viewport:element.dataset.viewportProfile,
      orientation:element.dataset.viewportOrientation
    }));
    assert.equal(profile.viewport,"tablet");
    assert.equal(profile.orientation,"portrait");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"Tablet portrait has no horizontal overflow");
    await page.close();
  }

// Renewal uses the same confirmed sign-out behaviour as the main dashboard.
  {
    const page = await openPage({ authenticated: true, accessStatus: "renewal_due" });
    await page.goto(origin + "/renewal/");
    await page.locator("#renewal-username").filter({ hasText: "BROWSER-SMOKE" }).waitFor();
    await page.locator("#signout-button").click();
    await page.waitForURL("**/");
    await page.waitForFunction(() => document.documentElement.dataset.authRouteStatus === "unauthenticated");
    assert.equal(new URL(page.url()).pathname, "/");
    await page.close();
  }

  // Registration uses the available panel width and avoids horizontal overflow at compact sizes.
  {
    const page = await openPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(origin + "/register/");
    await page.locator(".plan-card").first().waitFor();
    await page.setViewportSize({width:1440,height:900});
    assert.equal(await page.locator(".plan-card-desc").first().isVisible(),true,"Desktop keeps plan descriptions visible");
    assert.equal(await page.locator(".plan-help-button").first().isVisible(),false,"Desktop does not need compact help controls");
    await page.setViewportSize({width:390,height:780});
    const firstPlan=page.locator(".plan-card").first();
    const help=firstPlan.locator(".plan-help-button");
    assert.equal(await help.isVisible(),true,"Mobile exposes contextual plan details");
    assert.equal(await firstPlan.locator(".plan-card-desc").isVisible(),false,"Mobile hides long descriptions from the comparison surface");
    await firstPlan.locator(".plan-select").click();
    assert.equal(await firstPlan.locator(".plan-select").getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#register-plan").inputValue(),"browser-smoke-plan","Selection retains the API plan identifier");
    assert.equal(await page.locator("#register-submit").isEnabled(),true,"Selection enables the existing registration flow");
    await help.click();
    const popover=page.locator("#plan-details-popover");
    await popover.waitFor({state:"visible"});
    const bounds=await popover.evaluate(element=>{
      const rect=element.getBoundingClientRect();
      return {left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:innerWidth,height:innerHeight};
    });
    assert.equal(bounds.left>=0&&bounds.top>=0&&bounds.right<=bounds.width+1&&bounds.bottom<=bounds.height+1,true,"Plan details stay within the viewport");
    assert.equal(await popover.locator(".plan-details-name").textContent(),"Essential");
    await page.keyboard.press("Escape");
    assert.equal(await popover.isHidden(),true,"Escape closes contextual plan details");
    assert.equal(await help.evaluate(element=>element===document.activeElement),true,"Closing returns keyboard focus to the help control");

    for (const width of [1440, 1152, 1024, 960, 768, 390, 320, 280, 195]) {
      await page.setViewportSize({ width, height: width < 500 ? 740 : 900 });
      const layout = await page.locator(".registration-grid").evaluate(element => {
        const plans = element.querySelector(".registration-plans").getBoundingClientRect();
        const fields = element.querySelector(".registration-fields").getBoundingClientRect();
        return {
          columns: Math.abs(plans.top - fields.top) < 20 ? 2 : 1,
          scrollWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth
        };
      });
      assert.equal(layout.scrollWidth <= layout.viewportWidth + 1, true, "Horizontal overflow at " + width + "px");
      if (width >= 1024) assert.equal(layout.columns, 2, "Wide registration should use two columns at " + width + "px");
      if (width <= 960) assert.equal(layout.columns, 1, "Registration should stack when its usable panel width is compact at " + width + "px");
    }
    await page.setViewportSize({ width: 1024, height: 560 });
    assert.equal(await page.locator(".registration-grid").isVisible(), true, "Short landscape viewport should remain usable");
    await page.close();
  }

  console.log("SOUTHSTABR browser smoke tests passed: route guard, callback exception, selector allowlist, sign-out success/failure, and registration layout at 1440/1152/1024/960/768/390/320 CSS px.");
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
