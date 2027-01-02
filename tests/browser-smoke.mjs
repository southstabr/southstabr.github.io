import assert from "node:assert/strict";
import { createServer } from "node:https";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(process.cwd());
const certificateDirectory = mkdtempSync(join(tmpdir(),"southstabr-browser-smoke-"));
const keyPath = join(certificateDirectory,"localhost-key.pem");
const certificatePath = join(certificateDirectory,"localhost-cert.pem");
execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",keyPath,"-out",certificatePath,"-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1"],{stdio:"ignore"});
const origin = "https://localhost:4173";
const apiOrigin = "https://southstabr-core-ingress.southstabr-api.workers.dev";
const TEST_FAMILY_INVITATION = "browser-smoke-family-invitation-code-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const TEST_FAMILY_TRANSIENT_INVITATION = "browser-smoke-family-transient-invitation-code-0123456789";
const TEST_FAMILY_ALREADY_ACCEPTED = "browser-smoke-family-already-accepted-code-0123456789";
const TEST_FAMILY_INVALID_INVITATION = "browser-smoke-family-invalid-code-0123456789";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json"
};

const server = createServer({key:readFileSync(keyPath),cert:readFileSync(certificatePath)},async (request, response) => {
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

await new Promise(resolveListen => server.listen(4173, "localhost", resolveListen));
const browser = await chromium.launch({ headless: true });

function profile(accessStatus = "active", userId = "browser-smoke-user") {
  return {
    user: {
      id: userId,
      username: "browser-smoke",
      lastLoginAt: "2026-12-26T12:00:00.000Z",
    },
    access: { status: accessStatus, validUntil: "2027-12-26T12:00:00.000Z" },
    subscription: null,
    systems: [],
    recentActivity: []
  };
}

async function openPage({ authenticated = false, identityStatus = null, identityError = "unauthorized", logoutStatus = 200, accessStatus = "active", viewport = { width: 1280, height: 900 }, hasTouch = false, deviceScaleFactor = 1 } = {}) {
  let session = authenticated;
  let sessionUserId = authenticated ? "browser-smoke-user" : null;
  let adminSession = false;
  let adminSetupAvailable = true;
  const page = await browser.newPage({ viewport, hasTouch, deviceScaleFactor, ignoreHTTPSErrors:true });
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(20000);
  // The local browser suite must not depend on external Core availability or
  // localhost CORS policy. Live API health is covered by the dedicated smoke
  // steps later in the workflow.
  await page.route(apiOrigin + "/health", route => route.fulfill({
    status:200,
    contentType:"application/json",
    body:JSON.stringify({ok:true,coreReady:true})
  }));
  page.runtimeDiagnostics=[];
  page.on("pageerror",error=>page.runtimeDiagnostics.push({type:"pageerror",message:error.message}));
  page.on("requestfailed",request=>{
    if(request.url().startsWith(apiOrigin))page.runtimeDiagnostics.push({
      type:"requestfailed",path:new URL(request.url()).pathname,method:request.method(),error:request.failure()?.errorText||"failed"
    });
  });
  page.on("response",response=>{
    if(response.url().startsWith(apiOrigin))page.runtimeDiagnostics.push({
      type:"response",path:new URL(response.url()).pathname,method:response.request().method(),status:response.status()
    });
  });
  await page.addInitScript(() => {
    window.__southstarLanguageToastInsertions = [];
    window.__southstarLanguageUiTrace = [];
    let tracingLanguageAction = false;
    const traceElement = (node, source, stack = "") => {
      const element = node instanceof Element ? node : node?.parentElement;
      if (!tracingLanguageAction || !element || element.id === "language-transition-layer" || element.id === "language-result-toast") return;
      requestAnimationFrame(() => {
        if (!tracingLanguageAction || !element.isConnected) return;
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const text = (element.innerText || element.textContent || "").trim().slice(0,180);
        const semantic = element.matches('[role="status"],[role="alert"],[aria-live],[class*="toast"],[id*="toast"],[class*="notice"],[id*="notice"],[class*="notification"],[id*="notification"]');
        const compactTopLeft = style.position === "fixed" && rect.top < 180 && rect.left < 360 && rect.width > 0 && rect.width < innerWidth * .85 && rect.height > 0 && rect.height < 240;
        if (!semantic && !compactTopLeft) return;
        window.__southstarLanguageUiTrace.push({
          source,tag:element.tagName,id:element.id,className:typeof element.className === "string" ? element.className : "",
          text,html:element.outerHTML.slice(0,700),role:element.getAttribute("role"),ariaLive:element.getAttribute("aria-live"),
          position:style.position,top:Math.round(rect.top),left:Math.round(rect.left),width:Math.round(rect.width),height:Math.round(rect.height),
          background:style.backgroundColor,color:style.color,opacity:style.opacity,zIndex:style.zIndex,stack
        });
      });
    };
    document.addEventListener("click", event => {
      if (!event.composedPath().some(node => node instanceof Element && node.matches("[data-language]"))) return;
      tracingLanguageAction = true;
      window.__southstarLanguageUiTrace = [];
      setTimeout(() => { tracingLanguageAction = false; },6500);
    },true);
    const nativeAppend = Element.prototype.append;
    Element.prototype.append = function(...nodes) {
      for (const node of nodes) {
        if (node instanceof Element && node.id === "language-result-toast") {
          window.__southstarLanguageToastInsertions.push({
            transitionActive:document.documentElement.hasAttribute("data-language-transition"),
            transitionLayerPresent:Boolean(document.getElementById("language-transition-layer")),
            stack:new Error("Language result toast insertion").stack
          });
        }
        traceElement(node,"Element.append",new Error("Element.append").stack);
      }
      return nativeAppend.apply(this,nodes);
    };
    const nativeAppendChild = Node.prototype.appendChild;
    Node.prototype.appendChild = function(node) {
      traceElement(node,"Node.appendChild",new Error("Node.appendChild").stack);
      return nativeAppendChild.call(this,node);
    };
    const nativeInsertBefore = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function(node,reference) {
      traceElement(node,"Node.insertBefore",new Error("Node.insertBefore").stack);
      return nativeInsertBefore.call(this,node,reference);
    };
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "childList") for (const node of record.addedNodes) traceElement(node,"MutationObserver.added");
        else traceElement(record.target,"MutationObserver."+record.type);
      }
    });
    const observeDocumentRoot = () => {
      if (document.documentElement) {
        observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
      }
    };
    if (document.documentElement) observeDocumentRoot();
    else document.addEventListener("DOMContentLoaded",observeDocumentRoot,{once:true});
  });
  page.checkoutRequests = [];
  page.preferenceCalls = [];
  page.identityCalls = [];
  page.invitationVerificationCalls = [];
  page.invitationRegistrationCalls = [];
  page.invitationAcceptanceCalls = [];
  page.recoveryResetCalls = [];
  page.adminCalls = [];
  await page.route(apiOrigin + "/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/auth/me") page.identityCalls.push({method:request.method()});
    if (url.pathname.startsWith("/admin/")) page.adminCalls.push({path:url.pathname,method:request.method(),payload:request.method()==="POST" ? request.postDataJSON() : null});
    if (url.pathname.startsWith("/preferences/")) {
      page.preferenceCalls.push({path:url.pathname,method:request.method()});
    }
    const headers = {
      "access-control-allow-origin": origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
      "access-control-allow-headers": "content-type, authorization, x-device-id",
      "content-type": "application/json"
    };
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers, body: "" });
      return;
    }
    let status = 200;
    let body = {};
    if (url.pathname === "/admin/auth/me") {
      status = adminSession ? 200 : 401;
      body = adminSession
        ? { ok:true,user:{username:"browser-smoke-admin",role:"admin"} }
        : { ok:false,error:"unauthorized",message:"No active ADMIN session." };
    } else if (url.pathname === "/admin/auth/status") {
      body = {
        ok:true,
        ownerConfigured:!adminSetupAvailable,
        ownerNeedsSecondPassword:adminSetupAvailable,
        ownerIdentityReady:true,
        ownerStatus:adminSetupAvailable ? "unclaimed" : "active",
        eligibleAdminAccounts:1,
        primaryPasswordRotationRequired:false,
        setupAvailable:adminSetupAvailable,
        databases:{directory:"connected",accounts:{A:"connected",B:"connected",C:"connected"}}
      };
    } else if (url.pathname === "/admin/auth/bootstrap" && request.method() === "POST") {
      const credentials=request.postDataJSON();
      if (adminSetupAvailable && credentials.username==="browser-smoke-admin" &&
          credentials.password==="browser-smoke-primary-password" &&
          typeof credentials.secondPassword==="string" &&
          credentials.secondPassword.length>=12 &&
          credentials.secondPassword!==credentials.password) {
        adminSetupAvailable=false;
        body={ok:true,ownerConfigured:true,ownerIdentityReady:true,user:{username:credentials.username,role:"admin"}};
        status=201;
      } else {
        status=400;
        body={error:"invalid_admin_credentials",message:"Mock ADMIN setup rejected invalid test credentials."};
      }
    } else if (url.pathname === "/admin/auth/login" && request.method() === "POST") {
      const credentials=request.postDataJSON();
      if (!adminSetupAvailable && credentials.username==="browser-smoke-admin" &&
          credentials.password==="browser-smoke-primary-password" &&
          credentials.secondPassword==="browser-smoke-second-password") {
        adminSession=true;
        body={ok:true,user:{username:"browser-smoke-admin",role:"admin"},expiresIn:43200};
      } else {
        status=401;
        body={error:"invalid_admin_credentials",message:"Mock ADMIN credentials were rejected."};
      }
    } else if (url.pathname === "/admin/overview" && request.method() === "GET") {
      if (!adminSession) {
        status=401;
        body={error:"admin_unauthorized",message:"An active ADMIN session is required."};
      } else {
        body={
          databases:{
            directory:{metrics:{mapped_accounts:1,active_accounts:1,audit_events:1},shards:[]},
            accounts:{
              A:{state:"connected",total_users:1,active_users:1,admin_users:1,active_subscriptions:0,pending_contests:0},
              B:{state:"connected",total_users:0,active_users:0,admin_users:0,active_subscriptions:0,pending_contests:0},
              C:{state:"connected",total_users:0,active_users:0,admin_users:0,active_subscriptions:0,pending_contests:0}
            }
          }
        };
      }
    } else if (url.pathname.startsWith("/admin/")) {
      status=adminSession ? 404 : 401;
      body={error:adminSession ? "not_found" : "admin_unauthorized",message:adminSession ? "No mock route." : "An active ADMIN session is required."};
    } else if (url.pathname === "/auth/me") {
      status = identityStatus ?? (session ? 200 : 401);
      if(status === 200 && session){
        body=profile(accessStatus,sessionUserId);
      }else if(status === 401){
        body={error:identityError,message:identityError === "session_expired" ? "Your session has expired." : "Sign in to continue."};
      }else if(status !== 200){
        body={error:"core_unavailable",message:"Identity service unavailable."};
      }else{
        body={user:null};
      }
    } else if (url.pathname === "/auth/login" && request.method() === "POST") {
      const credentials = request.postDataJSON();
      if (credentials.username === "browser-smoke-malformed" && credentials.password === "browser-smoke-password") {
        body = { ok:true,user:null,recoveryCode:null };
      } else if (["browser-smoke","browser-smoke-family"].includes(credentials.username) && credentials.password === "browser-smoke-password") {
        session = true;
        sessionUserId = "browser-smoke-user";
        body = { ok: true, user: { id:sessionUserId,username:credentials.username,accountType:"individual" }, recoveryCode:null };
      } else {
        status = 401;
        body = { error: "invalid_credentials", message: "Test credentials were rejected." };
      }
    } else if (url.pathname === "/account/invitations/verify" && request.method() === "GET") {
      const code = url.searchParams.get("code") || "";
      page.invitationVerificationCalls.push({code,method:request.method()});
      if (code === TEST_FAMILY_INVITATION) {
        body = { valid:true,ownerUsername:"family-owner",planName:"Family Premium",expiresAt:"2027-01-05T12:00:00.000Z",guestSeats:2 };
      } else if (code === TEST_FAMILY_TRANSIENT_INVITATION) {
        const attempts=page.invitationVerificationCalls.filter(item=>item.code===code).length;
        if(attempts===1){
          status = 503;
          body = {error:"core_unavailable",message:"The invitation service is temporarily unavailable."};
        }else{
          body = {valid:true,ownerUsername:"family-owner",planName:"Family Premium",expiresAt:"2027-01-05T12:00:00.000Z",guestSeats:2};
        }
      } else if ([TEST_FAMILY_ALREADY_ACCEPTED,TEST_FAMILY_INVALID_INVITATION].includes(code)) {
        status = 404;
        body = {valid:false,message:"This Family invitation is no longer pending."};
      } else {
        status = 404;
        body = { valid:false,message:"This Family invitation has expired or is no longer available." };
      }
    } else if (url.pathname === "/account/invitations/accept" && request.method() === "POST") {
      const payload = request.postDataJSON();
      page.invitationAcceptanceCalls.push(payload);
      if ([TEST_FAMILY_INVITATION,TEST_FAMILY_TRANSIENT_INVITATION].includes(payload.code) && payload.termsAccepted === true && payload.privacyAccepted === true && session) {
        body = { ok:true,message:"Your account has joined the Family membership." };
      } else {
        status = 400;
        body = { error:"legal_acceptance_required",message:"Accept both legal documents before joining." };
      }
    } else if (url.pathname === "/account/invitations/register" && request.method() === "POST") {
      const payload = request.postDataJSON();
      page.invitationRegistrationCalls.push(payload);
      if (payload.code === TEST_FAMILY_ALREADY_ACCEPTED &&
          payload.username === "browser-smoke-guest-resume" &&
          payload.password === "browser-smoke-password-123" &&
          payload.termsAccepted === true && payload.privacyAccepted === true) {
        session = true;
        sessionUserId = "browser-smoke-guest-resumed";
        body = {ok:true,status:"active",resumed:true,user:{id:sessionUserId,username:payload.username,accountType:"family_guest"}};
        status = 200;
      } else if (payload.code === TEST_FAMILY_INVITATION && payload.termsAccepted === true && payload.privacyAccepted === true) {
        session = true;
        sessionUserId = "browser-smoke-guest";
        body = { ok:true,status:"active",user:{id:sessionUserId,username:payload.username,accountType:"family_guest"} };
        status = 201;
      } else {
        status = 410;
        body = { error:"invitation_unavailable",message:"This Family invitation is invalid or no longer available." };
      }
    } else if (url.pathname === "/auth/recovery/reset" && request.method() === "POST") {
      const payload = request.postDataJSON();
      page.recoveryResetCalls.push(payload);
      if (payload.recoveryCode === "A".repeat(43) && payload.password === payload.passwordConfirmation) {
        session = false;
        sessionUserId = null;
        body = { ok:true,recoveryCode:"B".repeat(43),message:"Your password has been reset." };
      } else {
        status = 400;
        body = { error:"recovery_invalid",message:"The recovery details are invalid." };
      }
    } else if (url.pathname.startsWith("/preferences/")) {
      status = 404;
      body = { error: "not_found", message: "Display preferences are stored in the browser." };
    } else if (url.pathname === "/plans") {
      body = {
        plans: [
          { id: "browser-smoke-essential", code: "essential-monthly", name: "Essential", tier_code: "essential", price_cents: 1500, currency: "BRL", billing_interval: "monthly", family_seats: 0, is_active: true, is_purchasable: true, description: "Access to Essential for 30 days after a one-time payment.", features: { "areas.total_limit": 4, "areas.individual_limit": 4, "areas.family_exclusive_limit": 0 } },
          { id: "browser-smoke-plus", code: "plus-monthly", name: "Plus", tier_code: "plus", price_cents: 2500, currency: "BRL", billing_interval: "monthly", family_seats: 0, is_active: true, is_purchasable: false, description: "Access to the Plus membership. Not currently available for purchase.", features: { "areas.total_limit": 10, "areas.individual_limit": 10, "areas.family_exclusive_limit": 0 } },
          { id: "browser-smoke-premium", code: "premium-monthly", name: "Premium", tier_code: "premium", price_cents: 4000, currency: "BRL", billing_interval: "monthly", family_seats: 0, is_active: true, is_purchasable: false, description: "Access to the Premium membership. Not currently available for purchase.", features: { "areas.total_limit": 30, "areas.individual_limit": 30, "areas.family_exclusive_limit": 0 } },
          { id: "browser-smoke-family-premium", code: "family-premium-monthly", name: "Family Premium", tier_code: "family-premium", price_cents: 5500, currency: "BRL", billing_interval: "monthly", family_seats: 2, is_active: true, is_purchasable: false, description: "Family membership for up to 3 people, including the account owner. Not currently available for purchase.", features: { "areas.total_limit": 35, "areas.individual_limit": 30, "areas.family_exclusive_limit": 5 } },
          { id: "browser-smoke-family-advanced", code: "family-advanced-monthly", name: "Family Advanced", tier_code: "family-advanced", price_cents: 7000, currency: "BRL", billing_interval: "monthly", family_seats: 4, is_active: true, is_purchasable: false, description: "Family membership for up to 5 people, including the account owner. Not currently available for purchase.", features: { "areas.total_limit": 35, "areas.individual_limit": 30, "areas.family_exclusive_limit": 5 } }
        ]
      };
    } else if (url.pathname === "/checkout/create" && request.method() === "POST") {
      page.checkoutRequests.push(request.postDataJSON());
      body = { ok:true,status:"awaiting_payment",checkoutUrl:"https://buy.stripe.com/eVq6oJcqwaZYdt41MQ6EU02" };
    } else if (url.pathname === "/auth/logout") {
      status = logoutStatus;
      if (status === 200) {
        session = false;
        body = { ok: true };
      } else {
        body = { error: "logout_unavailable", message: "Test logout failure." };
      }
    } else if (url.pathname === "/payments/current") {
      body = { status: "pending", amountCents: 1500, checkoutUrl: "https://buy.stripe.com/eVq6oJcqwaZYdt41MQ6EU02" };
    } else if (url.pathname === "/activity/access") {
      body = { ok: true };
    }
    await route.fulfill({ status, headers, body: JSON.stringify(body) });
  });
  page.setMockSession = value => {
    session = Boolean(value);
    if(!session)sessionUserId=null;
    else if(!sessionUserId)sessionUserId="browser-smoke-user";
  };
  return page;
}

async function waitForLanguage(page) {
  await page.waitForFunction(() => Boolean(window.SouthstarLanguage?.ready));
  await page.evaluate(() => window.SouthstarLanguage.ready);
  await page.waitForFunction(() => {
    const home = document.querySelector(".home-page");
    return !home || home.dataset.centralizerReady === "true";
  });
  // UI assertions must run after the shared startup star has released the page.
  await page.waitForFunction(() => document.documentElement.dataset.southstabrBooting !== "true" && document.documentElement.dataset.southstabrRevealing !== "true");
}

async function scrollToDocumentEnd(page) {
  await page.evaluate(() => {
    const footer = document.querySelector(".site-footer, .dashboard-footer, footer");
    if (footer) {
      let ancestor = footer.parentElement;
      while (ancestor && ancestor !== document.documentElement) {
        const style = getComputedStyle(ancestor);
        if (/(auto|scroll|overlay)/.test(style.overflowY) && ancestor.scrollHeight > ancestor.clientHeight + 2) {
          ancestor.scrollTop = ancestor.scrollHeight;
        }
        ancestor = ancestor.parentElement;
      }
      footer.scrollIntoView({ block: "end", inline: "nearest", behavior: "instant" });
    }
    const main = document.querySelector("main");
    if (main && main.scrollHeight > main.clientHeight + 2) main.scrollTop = main.scrollHeight;
    const scroller = document.scrollingElement || document.documentElement;
    scroller.scrollTop = scroller.scrollHeight;
    window.scrollTo({ top: Number.MAX_SAFE_INTEGER, left: 0, behavior: "instant" });
  });
  try {
    await page.waitForFunction(() => {
      const viewport = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
      const footer = document.querySelector(".site-footer, .dashboard-footer, footer");
      if (footer) {
        const bounds = footer.getBoundingClientRect();
        if (bounds.height > 0 && bounds.bottom <= viewport + Math.max(24, Math.round(viewport * 0.035))) return true;
        let ancestor = footer.parentElement;
        while (ancestor && ancestor !== document.documentElement) {
          const style = getComputedStyle(ancestor);
          if (/(auto|scroll|overlay)/.test(style.overflowY) && ancestor.scrollHeight > ancestor.clientHeight + 2 &&
              ancestor.scrollHeight - (ancestor.scrollTop + ancestor.clientHeight) <= Math.max(32, Math.round(ancestor.clientHeight * 0.035))) return true;
          ancestor = ancestor.parentElement;
        }
      }
      const main = document.querySelector("main");
      if (main && main.scrollHeight > main.clientHeight + 2) {
        const style = getComputedStyle(main);
        if (/(auto|scroll|overlay)/.test(style.overflowY) &&
            main.scrollHeight - (main.scrollTop + main.clientHeight) <= Math.max(32, Math.round(main.clientHeight * 0.035))) return true;
      }
      const scroller = document.scrollingElement || document.documentElement;
      const layoutHeight = Math.max(1, scroller.clientHeight || viewport);
      const top = Math.max(window.scrollY || 0, scroller.scrollTop || 0);
      return (scroller.scrollHeight || 0) - (top + layoutHeight) <= Math.max(32, Math.round(layoutHeight * 0.035));
    }, null, { timeout: 15000 });
  } catch(error) {
    const metrics=await page.evaluate(()=>{
      const footer=document.querySelector(".site-footer, .dashboard-footer, footer");
      const main=document.querySelector("main");
      const scroller=document.scrollingElement||document.documentElement;
      const box=element=>element?{
        height:element.clientHeight,scrollHeight:element.scrollHeight,scrollTop:element.scrollTop,
        overflowY:getComputedStyle(element).overflowY,bounds:element.getBoundingClientRect().toJSON()
      }:null;
      return {url:location.href,viewport:innerHeight,windowScrollY:scrollY,document:box(scroller),main:box(main),footer:box(footer),bodyOverflow:getComputedStyle(document.body).overflowY};
    }).catch(()=>({url:page.url()}));
    throw new Error("Document-end scroll did not settle: "+JSON.stringify(metrics)+"; "+error.message);
  }
}

async function continuePastPolicyGate(page) {
  const required = await page.locator("html").getAttribute("data-register-policy-review") === "required";
  if (!required) return;
  const gate = page.locator("#policy-entry-continue");
  if (await gate.count() !== 1) {
    throw new Error("A required registration policy review has no visible continuation control.");
  }
  await gate.waitFor({state:"visible"});
  await gate.click();
  await page.waitForFunction(() => document.documentElement.dataset.registerPolicyReview !== "required");
}


async function resizeAndWaitForHome(page, viewport) {
  const before = Number(await page.locator(".home-page").getAttribute("data-centralizer-revision") || 0);
  await page.setViewportSize(viewport);
  await page.waitForFunction(previous => {
    const home = document.querySelector(".home-page");
    return home && Number(home.dataset.centralizerRevision || 0) > previous && home.dataset.centralizerState === "ready";
  }, before);
}

try {
  // Essential content remains available when all homepage JavaScript is disabled.
  {
    const context = await browser.newContext({
      javaScriptEnabled:false,
      ignoreHTTPSErrors:true,
      viewport:{width:390,height:844}
    });
    const page = await context.newPage();
    await page.goto(origin + "/");
    assert.equal(await page.locator(".home-products").isVisible(),true,"Essential product cards remain visible without JavaScript");
    assert.equal(await page.locator(".home-products .product-tile").count(),4,"All four product descriptions remain in the essential fallback");
    assert.equal(await page.locator(".preview-wrap").isVisible(),false,"The optional preview does not flash before CENTRALIZER runs");
    assert.equal(await page.locator(".site-footer .footer-link").count(),2,"Legal links remain available without JavaScript");
    await context.close();
  }

  // A physical phone in landscape is blocked and automatically resumes in portrait.
  {
    const phone = await openPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:2});
    await phone.goto(origin + "/");
    await waitForLanguage(phone);
    await phone.evaluate(() => {
      Object.defineProperty(screen,"width",{configurable:true,get:()=>844});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>390});
      window.dispatchEvent(new Event("orientationchange"));
    });
    await phone.waitForFunction(() => {
      const root = document.documentElement;
      return root.dataset.handheldLandscape === "true" && root.dataset.southstabrBooting !== "true";
    });
    await phone.waitForFunction(() => {
      const gate = document.getElementById("southstar-orientation-gate");
      return document.documentElement.dataset.handheldLandscape === "true" &&
        document.documentElement.dataset.southstabrBooting !== "true" &&
        gate && !gate.hidden && getComputedStyle(gate).visibility !== "hidden";
    });
    assert.equal(await phone.locator("#southstar-orientation-gate").isVisible(),true);
    assert.equal(await phone.locator("#southstar-orientation-title").textContent(),"Keep your screen upright");
    assert.equal(await phone.locator("main").first().evaluate(element=>element.inert),true);
    await phone.evaluate(() => {
      Object.defineProperty(screen,"width",{configurable:true,get:()=>390});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>844});
      window.dispatchEvent(new Event("orientationchange"));
    });
    await phone.waitForFunction(() => !document.documentElement.hasAttribute("data-handheld-landscape"));
    assert.equal(await phone.locator("#southstar-orientation-gate").isHidden(),true);
    assert.equal(await phone.locator("main").first().evaluate(element=>element.inert),false);
    await phone.close();
  }

  // Anonymous entry pages remain available, while the selector is mounted on authorised routes.
  {
    const page = await openPage();
    await page.goto(origin + "/?centralizerAudit=1");
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unauthenticated");
    await waitForLanguage(page);
    assert.equal(await page.locator(".language-switcher-host").count(), 1);

    assert.equal(await page.locator(".brand img").first().evaluate(element=>getComputedStyle(element).filter.includes("brightness(0)")),true,"The light theme uses a visible dark brand mark");
    assert.equal(await page.locator(".header-actions, .header-signin, .header-create, .site-header a[href='/account/'], .site-header a[href='/register/']").count(), 0, "Account actions do not occupy the public header");
    assert.equal(await page.locator("#spaces, [href='#spaces'], [data-scroll-to='spaces']").count(), 0, "The old #spaces route is fully retired");
    assert.equal(await page.locator(".home-signals, .signal-number").count(), 0, "The redundant four-item slogan strip is removed");
    assert.equal(await page.locator(".home-approach, .principle-list, .principle-item").count(), 0, "The redundant point of view panel is removed");
    assert.equal(await page.locator(".home-products#product-directory .product-tile").count(), 4, "The useful product directory is integrated into the main page");
    assert.equal(await page.locator(".section-heading, .invitation-copy, .home-invitation").count(), 0, "The two standalone section title blocks are removed");
    assert.equal(await page.locator(".hero-actions a[href='/register/']").count(), 1, "Create account is a primary homepage action");
    assert.equal(await page.locator(".hero-actions a[href='/account/']").count(), 1, "Sign in is the secondary homepage action");
    assert.equal(await page.locator(".hero-actions a[href='/dashboard/'][hidden]").count(), 1, "The dashboard action is reserved but hidden for anonymous visitors");
    assert.equal(await page.locator(".hero-actions a").count(), 3, "The homepage exposes two actions and one state-aware dashboard destination");
    assert.equal(await page.getByText("Personal Dictionary is available now.",{exact:true}).count(),0,"The redundant availability line is removed");
    assert.equal(await page.getByText("A home for everyday tools",{exact:true}).count(),0,"The hero kicker is removed completely");

    assert.equal(await page.getByText("Choose a space above to see what it is being built for.",{exact:true}).count(),0,"The redundant preview instruction is removed");
    assert.equal(await page.locator(".site-footer .footer-brand").count(),0,"The footer does not repeat the header brand");
    assert.equal(await page.locator(".site-footer .footer-link").count(),2,"The footer keeps both legal links");
    assert.equal(await page.locator(".hero-actions .button-text").count(),1,"Sign in keeps the secondary button style");
    assert.equal(await page.locator(".directory-actions").count(), 0, "No duplicate account actions remain below the product directory");
    assert.equal(await page.locator("main").evaluate(element=>getComputedStyle(element,"::before").backgroundImage.includes("radial-gradient")),true,"The page uses one continuous ambient background across its main sections");
    assert.notEqual(await page.locator(".product-grid").evaluate(element=>getComputedStyle(element).gap),"1px","Product cards have individual breathing room rather than one joined strip");
    assert.notEqual(await page.locator(".product-tile").first().evaluate(element=>getComputedStyle(element).borderRadius),"0px","Product cards have independent rounded surfaces");
    assert.equal(await page.locator(".preview-tab").count(), 4, "The landing page exposes four explorable product previews");
    assert.notEqual(await page.locator("body").evaluate(element=>getComputedStyle(element).overflowY),"clip","The page body must remain vertically scrollable");
    await page.locator("#product-directory").scrollIntoViewIfNeeded();
    assert.equal(await page.locator(".home-products").isVisible(),true,"The directory remains available without an Explore button");
    assert.equal(new URL(page.url()).hash, "", "Reading the directory does not create a fragment route");
    await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
    await page.waitForFunction(() => window.scrollY === 0, null, {timeout:3000});
    assert.equal(await page.locator(".home-hero").isVisible(), true, "Visitors can return to the top after exploring products");

    // The homepage should use the available width at phone, tablet and desktop sizes.
    for (const width of [320, 360, 375, 390, 430, 560, 768, 1024, 1280]) {
      await resizeAndWaitForHome(page,{width,height:900});
      const dimensions = await page.evaluate(() => {
        const rect = selector => {
          const element = document.querySelector(selector);
          const box = element.getBoundingClientRect();
          return {left:box.left,right:box.right,width:box.width};
        };
        return {
          viewport:document.documentElement.clientWidth,
          documentWidth:document.documentElement.scrollWidth,
          hero:rect(".home-hero"),
          products:rect(".home-products"),
          preview:rect(".preview-window"),
          presentation:document.querySelector(".home-page").dataset.productShowcase,
          previewVisible:!document.querySelector(".preview-wrap").hidden,
          productsVisible:!document.querySelector(".home-products").hidden,
          activeExtensions:window.__SOUTHSTABR_CENTRALIZER__?.getState().activeExtensions || [],
          groupSelections:window.__SOUTHSTABR_CENTRALIZER__?.getState().groups || {},
          diagnostics:window.__SOUTHSTABR_CENTRALIZER__?.getDiagnostics() || {},
          previewDisplay:getComputedStyle(document.querySelector(".preview-wrap")).display,
          previewVisibility:getComputedStyle(document.querySelector(".preview-wrap")).visibility,
          previewTabs:Array.from(document.querySelectorAll(".preview-tab")).map(tab=>({name:tab.dataset.previewTab,hidden:tab.hidden,display:getComputedStyle(tab).display,rect:tab.getBoundingClientRect().toJSON()}))
        };
      });
      if (dimensions.documentWidth > dimensions.viewport + 1) {
        const diagnostics = await page.evaluate(() => {
          const viewport = document.documentElement.clientWidth;
          return {
            documentWidth:document.documentElement.scrollWidth,
            bodyWidth:document.body.getBoundingClientRect().width,
            bodyScrollWidth:document.body.scrollWidth,
            offenders:Array.from(document.querySelectorAll("body *")).map(element => {
              const rect=element.getBoundingClientRect();
              const style=getComputedStyle(element);
              return {
                tag:element.tagName,
                className:typeof element.className==="string"?element.className:"",
                id:element.id,
                left:Math.round(rect.left*10)/10,
                right:Math.round(rect.right*10)/10,
                width:Math.round(rect.width*10)/10,
                position:style.position,
                overflow:style.overflowX
              };
            }).filter(item=>item.width>0&&(item.right>viewport+1||item.left< -1)).sort((a,b)=>b.right-a.right).slice(0,25)
          };
        });
        console.log("HOMEPAGE WIDTH DIAGNOSTIC",width,JSON.stringify(diagnostics));
      }
      assert.equal(dimensions.documentWidth <= dimensions.viewport + 1, true, `Homepage has no horizontal overflow at ${width}px`);
      assert.equal(dimensions.hero.left >= -1 && dimensions.hero.right <= dimensions.viewport + 1, true, `Hero stays inside the viewport at ${width}px`);
      assert.equal(dimensions.products.left >= -1 && dimensions.products.right <= dimensions.viewport + 1, true, `Product directory stays inside the viewport at ${width}px`);
      assert.equal(dimensions.hero.width / dimensions.viewport >= .8, true, `Hero uses the available width at ${width}px`);
      assert.equal(dimensions.productsVisible, true, `The Essential product directory remains visible at ${width}px`);
      assert.equal(dimensions.previewVisible, dimensions.presentation === "preview", `The optional preview follows the selected presentation at ${width}px`);
      assert.ok(Array.isArray(dimensions.groupSelections.A), `The audit API reports Group A at ${width}px`);
      assert.ok(dimensions.diagnostics.A?.candidates?.some(candidate => candidate.id === "A1"), `A1 is evaluated at ${width}px`);
      assert.ok(dimensions.diagnostics.A?.candidates?.some(candidate => candidate.id === "A2"), `A2 is evaluated at ${width}px`);
      if (width === 320) assert.deepEqual(dimensions.groupSelections.A, ["A2"], "The compact directory styling may enhance the Essential cards at 320px");
      if (width === 1280) assert.deepEqual(dimensions.groupSelections.A, ["A1"], "The interactive preview wins at 1280px when its score is better; environment=" + JSON.stringify(dimensions.diagnostics.environment) + "; validation=" + JSON.stringify(dimensions.diagnostics.validation) + "; runtime=" + JSON.stringify(dimensions.diagnostics.runtime) + "; groups=" + JSON.stringify(dimensions.diagnostics));
      assert.equal(dimensions.previewVisible, dimensions.presentation === "preview", `The preview target matches the selected showcase at ${width}px`);
      if (dimensions.presentation === "preview") {
        assert.equal(await page.locator(".preview-tab:visible").count(), 4, `All four product tabs remain available at ${width}px; active=${JSON.stringify(dimensions.activeExtensions)}; groups=${JSON.stringify(dimensions.groupSelections)}; preview=${dimensions.previewDisplay}/${dimensions.previewVisibility}; tabs=${JSON.stringify(dimensions.previewTabs)}; validation=${JSON.stringify(dimensions.diagnostics.validation)}`);
      }
      assert.equal(dimensions.productsVisible, true, `The product directory remains available alongside the optional preview at ${width}px`);
      const footerState = await page.evaluate(() => {
        const footerBox=document.querySelector(".site-footer").getBoundingClientRect();
        const linksBox=document.querySelector(".footer-links").getBoundingClientRect();
        return {
          footer:{left:footerBox.left,right:footerBox.right},
          links:{left:linksBox.left,right:linksBox.right},
          copyrightNodes:document.querySelectorAll(".footer-copy").length,
          legalLinks:[...document.querySelectorAll(".footer-links a.footer-link")].map(link=>{
            const box=link.getBoundingClientRect();
            return {visible:!!(link.getClientRects().length&&getComputedStyle(link).visibility!=="hidden"),left:box.left,right:box.right,top:box.top,bottom:box.bottom};
          }),
          journeyNavigation:(()=>{
            const nav=document.querySelector(".site-footer .journey-actions");
            return nav?{tag:nav.tagName,label:nav.getAttribute("aria-label"),nestedInLegal:Boolean(nav.closest(".footer-links"))}:null;
          })(),
          scrollWidth:document.documentElement.scrollWidth,
          viewportWidth:document.documentElement.clientWidth
        };
      });
      assert.equal(footerState.copyrightNodes,0,"Copyright is removed from the homepage markup");
      assert.equal(footerState.legalLinks.length,2,`Both legal links remain in the DOM at ${width}px`);
      assert.equal(footerState.legalLinks.every(link=>link.visible&&link.left>=-1&&link.right<=footerState.viewportWidth+1),true,`Both legal links remain visible and inside the viewport at ${width}px`);
      assert.equal(footerState.journeyNavigation,null,`No floating continuation control remains in the public footer at ${width}px`);
      const footerCentre=(footerState.footer.left+footerState.footer.right)/2;
      const linksCentre=(footerState.links.left+footerState.links.right)/2;
      assert.equal(Math.abs(footerCentre-linksCentre)<=2,true,`Legal links remain centred at ${width}px`);
      assert.equal(footerState.scrollWidth<=footerState.viewportWidth+1,true,`Footer never causes horizontal overflow at ${width}px`);
      if (dimensions.presentation === "directory") {
        assert.equal(dimensions.products.width / dimensions.viewport >= .8, true, `The selected directory uses the available width at ${width}px`);
        if (width <= 1080) assert.ok(dimensions.products.width / dimensions.hero.width >= .98, `The nested directory fills its already-guttered hero at ${width}px`);
      } else {
        assert.equal(dimensions.preview.width <= dimensions.hero.width + 1, true, `Preview stays inside the hero at ${width}px`);
      }
      const columns = await page.locator(".home-hero").evaluate(element => getComputedStyle(element).gridTemplateColumns);
      if (width <= 1080) {
        assert.equal(columns.trim().split(/\s+/).length, 1, `Preview stacks below the introduction at ${width}px`);
      } else {
        assert.equal(columns.trim().split(/\s+/).length, 2, `Hero uses two columns on wide screens at ${width}px`);
      }
    }
    // If neither alternative meets its minimum geometry, Group A is empty while Essential cards remain visible.
    await resizeAndWaitForHome(page,{width:240,height:220});
    const emptyGroupState = await page.evaluate(() => ({
      groupA:window.__SOUTHSTABR_CENTRALIZER__?.getState().groups.A || [],
      previewHidden:document.querySelector(".preview-wrap").hidden,
      productsHidden:document.querySelector(".home-products").hidden
    }));
    assert.deepEqual(emptyGroupState.groupA,[],"Group A may intentionally select no extension");
    assert.equal(emptyGroupState.previewHidden,true,"The unviable preview is not forced into the narrow region");
    assert.equal(emptyGroupState.productsHidden,false,"The Essential product directory remains visible when Group A is empty");

    // A wide but short viewport should prefer the cards alternative, not a device-class rule.
    await resizeAndWaitForHome(page,{width:1024,height:430});
    await page.waitForFunction(() => document.querySelector(".home-page")?.dataset.productShowcase === "directory");
    const shortWideShowcase = await page.evaluate(() => ({
      previewHidden:document.querySelector(".preview-wrap").hidden,
      productsHidden:document.querySelector(".home-products").hidden,
      documentWidth:document.documentElement.scrollWidth,
      viewportWidth:document.documentElement.clientWidth
    }));
    assert.equal(shortWideShowcase.previewHidden,true);
    assert.equal(shortWideShowcase.productsHidden,false);
    assert.equal(shortWideShowcase.documentWidth<=shortWideShowcase.viewportWidth+1,true,"The cards alternative fits a wide, short viewport without horizontal overflow");
    await resizeAndWaitForHome(page,{width:1280,height:900});
    await page.waitForFunction(() => document.querySelector(".home-page")?.dataset.productShowcase === "preview");

    // A pinch-zoom scale change must not recalculate the adaptive layout profile.
    const pinchResult = await page.evaluate(() => {
      const visual = window.visualViewport;
      if (!visual) return {supported:false};
      const originalScale = Number(visual.scale) || 1;
      const before = {
        profile:document.documentElement.dataset.viewportProfile,
        deviceClass:document.documentElement.dataset.deviceClass,
        browserMode:document.documentElement.dataset.mobileBrowserMode,
        effectiveWidth:document.documentElement.style.getPropertyValue("--adaptive-effective-width")
      };
      try {
        Object.defineProperty(visual,"scale",{configurable:true,value:originalScale * 1.6});
        window.dispatchEvent(new Event("resize"));
        const during = {
          profile:document.documentElement.dataset.viewportProfile,
          deviceClass:document.documentElement.dataset.deviceClass,
          browserMode:document.documentElement.dataset.mobileBrowserMode,
          effectiveWidth:document.documentElement.style.getPropertyValue("--adaptive-effective-width")
        };
        return {supported:true,before,during};
      } finally {
        delete visual.scale;
        window.dispatchEvent(new Event("resize"));
      }
    });
    if (pinchResult.supported) {
      assert.deepEqual(pinchResult.during,pinchResult.before,"Pinch zoom does not trigger a responsive profile recalculation");
    }
    await page.locator("[data-preview-tab=dictionary]").click();
    assert.equal(await page.locator(".product-tile").count(), 4, "Every product has a purpose and a visible development state");
    assert.equal(await page.locator(".product-tile-dictionary a[href='/register/']").count(), 1, "The available Dictionary product card opens registration");
    await page.locator("[data-preview-tab=moneta]").click();
    assert.equal(await page.locator("[data-preview-panel=moneta]").isVisible(), true, "Selecting MONETA reveals its preview");
    assert.equal(await page.locator("[data-preview-tab=moneta]").getAttribute("aria-selected"), "true");
    assert.equal(await page.locator("[data-preview-panel=dictionary]").isVisible(), false, "Only the selected preview remains visible");
    await page.locator("[data-preview-tab=dictionary]").click();
    assert.equal(await page.locator("[data-preview-panel=dictionary]").isVisible(), true);
    assert.equal(await page.locator("#language-result-toast").count(),0,"No language result toast is present before the user starts a language change");
    const languageTransitionStarted = Date.now();
    await page.locator(".language-switcher-host").evaluate(element => {
      element.shadowRoot.querySelector(".language-trigger").click();
      element.shadowRoot.querySelector('[data-language="pt-BR"]').click();
    });
    await page.waitForFunction(() => document.documentElement.dataset.languageTransition === "active" && document.querySelector("#language-transition-layer")?.dataset.state === "covering");
    assert.equal(await page.locator("#language-result-toast").count(),0,"No result toast is present when the blur begins");
    assert.equal(await page.locator("#language-transition-layer").getAttribute("role"),null,"The visual transition panel is not a second live status notification");
    assert.equal(await page.locator("#language-transition-layer").getAttribute("aria-live"),null,"The visual transition panel does not trigger a second live-region announcement");
    assert.deepEqual(await page.evaluate(() => window.__southstarLanguageToastInsertions),[],"No toast is inserted alongside the transition veil");
    // Simulate a second cache-busted import attempting to start its own transition.
    // It must be rejected by the shared coordinator rather than creating another toast.
    const duplicateRuntimeState = await page.evaluate(async () => {
      const duplicate = await import("/assets/js/shared/language-runtime.js?duplicate-runtime-probe=1");
      await duplicate.initialiseLanguage({}, "hub");
      await duplicate.setLanguage("es-AR");
      return {
        language:document.documentElement.lang,
        transitionState:document.documentElement.dataset.languageTransition,
        veilCount:document.querySelectorAll("#language-transition-layer").length
      };
    });
    assert.equal(duplicateRuntimeState.language,"en-CA","A second module instance cannot overwrite the active transition language before the original transition applies its target");
    assert.equal(duplicateRuntimeState.transitionState,"active","The original Language Shift remains in control");
    assert.equal(duplicateRuntimeState.veilCount,1,"Only one transition veil may exist at a time");
    const coverGeometry = await page.locator("#language-transition-layer").evaluate(element => {
      const rect=element.getBoundingClientRect();
      const style=getComputedStyle(element);
      return {
        position:style.position,width:rect.width,height:rect.height,
        hidden:element.getAttribute("aria-hidden"),
        transitions:style.transitionProperty,
        durations:style.transitionDuration
      };
    });
    assert.equal(coverGeometry.position,"fixed","Language Shift covers the viewport");
    assert.ok(coverGeometry.width>=360 && coverGeometry.height>=600,"Language Shift spans the visible page");
    assert.equal(coverGeometry.hidden,"false","Language Shift is exposed as an active status");
    assert.match(coverGeometry.transitions,/backdrop-filter/,"The veil keeps its non-blur filter transition");
    assert.match(coverGeometry.transitions,/opacity/,"The veil fades in and out");
    assert.match(coverGeometry.durations,/0\.9s/,"The entrance uses a deliberate fade-in duration");
    const coverStyle = await page.locator("#language-transition-layer").evaluate(element => ({
      message:element.querySelector("[data-transition-message]")?.textContent,
      hasBrand:Boolean(element.querySelector(".language-transition__brand")),
      from:element.querySelector("[data-transition-from]")?.textContent,
      to:element.querySelector("[data-transition-to]")?.textContent,
      panelShadow:getComputedStyle(element.querySelector(".language-transition__panel")).boxShadow,
      panelRadius:getComputedStyle(element.querySelector(".language-transition__panel")).borderRadius
    }));
    assert.equal(coverStyle.message,"Trocando o idioma","The transition copy follows the selected locale");
    assert.equal(coverStyle.hasBrand,false,"The transition avoids a redundant brand header");
    assert.equal(coverStyle.panelShadow,"none","The transition is typographic, not a floating AI-style card");
    assert.equal(coverStyle.panelRadius,"0px","The composition has no unnecessary rounded panel");
    assert.equal(coverStyle.from,"English (Canada)","The transition identifies the current language");
    assert.equal(coverStyle.to,"Português (Brasil)","The transition identifies the selected language");
    await page.waitForFunction(() => document.querySelector("#language-transition-layer")?.dataset.state === "transferring");
    const routeMotion = await page.locator(".language-transition__route").evaluate(element => {
      const line=element.querySelector("span"),style=getComputedStyle(line);
      return {transform:style.transform,duration:style.transitionDuration};
    });
    assert.match(routeMotion.duration,/2\.2s/,"The transfer line has a continuous, deliberate drawing motion");
    await page.waitForFunction(() => document.querySelector("#language-transition-layer")?.dataset.state === "complete");
    const completedTarget = await page.locator(".language-transition__language--target").evaluate(element => ({
      transform:getComputedStyle(element).transform,
      weight:getComputedStyle(element).fontWeight,
      message:document.querySelector("[data-transition-message]")?.textContent
    }));
    assert.notEqual(completedTarget.transform,"none","The selected language receives a subtle typographic emphasis");
    assert.equal(completedTarget.weight,"650","The selected language becomes the clear visual focus");
    assert.equal(completedTarget.message,"","The success message is not shown beneath the blur");
    const softenedPage=await page.locator("#home-title").evaluate(element=>getComputedStyle(element.closest("body > *")).filter);
    assert.doesNotMatch(softenedPage,/blur\(/,"The previous page is not blurred during the transition");
    await page.waitForFunction(() => document.documentElement.lang === "pt-BR");
    assert.match(await page.locator("#home-title").textContent(), /As ferramentas que você procura,/,"The landing headline is translated into Brazilian Portuguese");
    await page.waitForFunction(() => document.querySelector("#language-transition-layer")?.dataset.state === "revealing");
    const revealStyle=await page.locator("#language-transition-layer").evaluate(element => ({
      transitions:getComputedStyle(element).transitionProperty,
      durations:getComputedStyle(element).transitionDuration,
      blur:getComputedStyle(element).backdropFilter,
      pageState:document.documentElement.dataset.languageTransition
    }));
    assert.equal(revealStyle.pageState,"revealing","The page begins regaining focus at the same time as the veil fades");
    assert.match(revealStyle.transitions,/backdrop-filter/,"The veil retains its filter transition without blur");
    assert.doesNotMatch(revealStyle.blur,/blur\(/,"The transition veil has no backdrop blur");
    assert.match(revealStyle.durations,/0\.9s/,"The exit fade has its own complete animation window");
    await page.waitForFunction(() => !document.querySelector("#language-transition-layer") && document.documentElement.dataset.languageTransition === undefined);
    const resultToast = page.locator("#language-result-toast");
    await page.waitForFunction(() => document.querySelector("#language-result-toast")?.dataset.state === "visible" && !document.querySelector("#language-transition-layer") && document.documentElement.dataset.languageTransition === undefined);
    await resultToast.waitFor({state:"visible"});
    assert.equal(await resultToast.textContent(),"Idioma atualizado","The language result appears after the blur has exited");
    assert.equal(await resultToast.getAttribute("data-state"),"visible","The result toast completes its entrance animation");
    const toastPosition = await resultToast.evaluate(element => {
      const rect=element.getBoundingClientRect();
      return {top:rect.top,left:rect.left,opacity:getComputedStyle(element).opacity};
    });
    assert.ok(toastPosition.top>=0 && toastPosition.left>=0,"The result toast is fully visible in the upper-left corner");
    await page.waitForFunction(() => {
      const toast=document.querySelector("#language-result-toast");
      return toast && Number(getComputedStyle(toast).opacity) >= 0.99;
    });
    const toastInsertions=await page.evaluate(() => window.__southstarLanguageToastInsertions);
    assert.equal(toastInsertions.length,1,"Exactly one language result toast is inserted for one selection");
    assert.equal(toastInsertions[0].transitionActive,false,"The result toast is not inserted while the transition state is active");
    assert.equal(toastInsertions[0].transitionLayerPresent,false,"The result toast is not inserted while a transition veil exists");
    const languageUiTrace = await page.evaluate(() => window.__southstarLanguageUiTrace);
    console.log("SOUTHSTAR LANGUAGE UI TRACE " + JSON.stringify(languageUiTrace));
    const languageTransitionElapsed = Date.now() - languageTransitionStarted;
    assert.ok(languageTransitionElapsed >= 4200 && languageTransitionElapsed < 6000, "Language Shift remains readable for approximately 4.5 seconds");
    assert.equal(await page.locator("#language-transition-layer").count(),0,"The transition veil is removed before the result toast is created");
    await page.locator(".language-switcher-host").evaluate(element => {
      element.shadowRoot.querySelector(".language-trigger").click();
      element.shadowRoot.querySelector('[data-language="es-AR"]').click();
    });
    await page.waitForFunction(() => document.documentElement.lang === "es-AR" && document.documentElement.dataset.languageTransition === "active");
    assert.equal(await page.locator("#language-result-toast").count(),0,"A previous confirmation is removed before a new blur begins");
    assert.match(await page.locator("#home-title").textContent(), /Las herramientas que venís buscando,/,"The landing headline is translated into Rioplatense Spanish");
    await page.locator(".language-switcher-host").evaluate(element => {
      element.shadowRoot.querySelector(".language-trigger").click();
      element.shadowRoot.querySelector('[data-language="en-CA"]').click();
    });
    assert.equal(await page.evaluate(() => document.documentElement.lang),"es-AR","A second language choice is blocked while Language Shift is active");
    assert.equal(await page.locator("#language-transition-layer").count(),1,"The active Language Shift remains the only transition veil");
    assert.equal(await page.locator("#language-result-toast").count(),0,"No result notification appears while the language transition is active");
    await page.waitForFunction(() =>
      !document.querySelector("#language-transition-layer") &&
      document.documentElement.dataset.languageTransition === undefined &&
      document.querySelector("#language-result-toast")?.dataset.state === "visible"
    );
    await page.locator(".language-switcher-host").evaluate(element => {
      element.shadowRoot.querySelector(".language-trigger").click();
      element.shadowRoot.querySelector("[data-theme-toggle]").click();
    });
    await page.waitForFunction(() => document.documentElement.dataset.themeTransition === "fade-out");
    await page.waitForFunction(() => {
      if(document.documentElement.dataset.themeTransition!=="fade-out")return false;
      const layer=[...document.body.children].find(element=>{
        if(element.id==="language-transition-layer")return false;
        const rect=element.getBoundingClientRect();
        return rect.width>0&&rect.height>0;
      });
      return layer && Number(getComputedStyle(layer).opacity)<1;
    });
    const fadeOutState=await page.evaluate(()=>{
      const layer=[...document.body.children].find(element=>{
        if(element.id==="language-transition-layer")return false;
        const rect=element.getBoundingClientRect();
        return rect.width>0&&rect.height>0;
      });
      const style=layer?getComputedStyle(layer):null;
      return {opacity:Number(style?.opacity),animationName:style?.animationName,animationDuration:style?.animationDuration};
    });
    assert.ok(fadeOutState.opacity<1,"Visible page-level content begins fading before the palette changes");
    assert.equal(fadeOutState.animationName,"southstar-theme-fade-out","The fade-out uses its dedicated opacity keyframes");
    assert.match(fadeOutState.animationDuration,/0\.8s/,"The content fade-out lasts 800 milliseconds");

    await page.locator(".language-switcher-host").evaluate(element=>element.shadowRoot.querySelector('[data-language="pt-BR"]').click());
    assert.equal(await page.evaluate(()=>document.documentElement.lang),"es-AR","Language selection is blocked during a theme transition");
    assert.equal(await page.locator(".language-switcher-host").evaluate(element=>element.shadowRoot.querySelector(".panel").hidden),false,"The open menu cannot be activated while the theme is transitioning");

    await page.waitForFunction(() => document.documentElement.dataset.themeTransition === "background-and-fade-in");
    await page.waitForFunction(() => {
      const layer=[...document.body.children].find(element=>{
        if(element.id==="language-transition-layer")return false;
        const rect=element.getBoundingClientRect();
        return rect.width>0&&rect.height>0;
      });
      const opacity=layer?Number(getComputedStyle(layer).opacity):0;
      return opacity>0&&opacity<1;
    });
    const simultaneousState=await page.evaluate(()=>{
      const layer=[...document.body.children].find(element=>{
        if(element.id==="language-transition-layer")return false;
        const rect=element.getBoundingClientRect();
        return rect.width>0&&rect.height>0;
      });
      const style=layer?getComputedStyle(layer):null;
      return {
        theme:document.documentElement.dataset.theme,
        opacity:Number(style?.opacity),
        animationName:style?.animationName,
        animationDuration:style?.animationDuration,
        htmlTransition:getComputedStyle(document.documentElement).transitionProperty,
        bodyTransition:getComputedStyle(document.body).transitionProperty,
        bodyDuration:getComputedStyle(document.body).transitionDuration
      };
    });
    assert.equal(simultaneousState.theme,"dark","The theme tokens change as the simultaneous phase begins");
    assert.ok(simultaneousState.opacity>0&&simultaneousState.opacity<1,"The page content begins reappearing as the background changes");
    assert.equal(simultaneousState.animationName,"southstar-theme-fade-in","The simultaneous phase starts the dedicated reveal animation");
    assert.match(simultaneousState.animationDuration,/0\.9s/,"The content reveal lasts 900 milliseconds");
    assert.match(simultaneousState.htmlTransition,/background-color/,"The page canvas background receives the transition");
    assert.match(simultaneousState.bodyTransition,/background-color/,"The body background receives the transition");
    assert.match(simultaneousState.bodyDuration,/0\.5s/,"The background changes over 500 milliseconds");
    await page.waitForFunction(() => {
      const layer=[...document.body.children].find(element=>{
        if(element.id==="language-transition-layer")return false;
        const rect=element.getBoundingClientRect();
        return rect.width>0&&rect.height>0;
      });
      return layer && getComputedStyle(layer).opacity==="1";
    });
    await page.waitForFunction(() => {
      const prefix="__Host-southstar.preferences.v2=";
      const item=document.cookie.split(";").map(value=>value.trim()).find(value=>value.startsWith(prefix));
      const preferences=item?JSON.parse(decodeURIComponent(item.slice(prefix.length))):null;
      return document.documentElement.dataset.themeTransition===undefined&&preferences?.theme==="dark";
    });
    assert.notEqual(await page.locator(".preview-state.available").first().evaluate(element=>getComputedStyle(element).color),"rgba(0, 0, 0, 0)","The available product state remains visible in dark mode");
    assert.deepEqual(page.preferenceCalls,[],"The landing page stores language and theme in the shared cookie without calling account preference endpoints");
    assert.equal(await page.evaluate(()=>{const item=document.cookie.split(";").map(value=>value.trim()).find(value=>value.startsWith("__Host-southstar.preferences.v2="));return item?JSON.parse(decodeURIComponent(item.slice(item.indexOf("=")+1))).theme:null;}),"dark","A user-selected landing-page theme is stored in the preference cookie");


    assert.equal(await page.locator(".home-page").getAttribute("data-motion-ready"),null,"The landing page does not activate a scroll reveal system");
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    await page.waitForTimeout(80);
    const scrollVisibility=await page.evaluate(()=>[".hero-copy",".product-tile"].map(selector=>{
      const element=document.querySelector(selector);
      const style=getComputedStyle(element);
      return {selector,opacity:style.opacity,visibility:style.visibility,display:style.display,transform:style.transform};
    }));
    assert.equal(scrollVisibility.every(item=>item.opacity==="1"&&item.visibility==="visible"&&item.display!=="none"&&item.transform==="none"),true,"Homepage content remains visible after scrolling down");
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(80);
    await page.goto(origin + "/account/");
    await waitForLanguage(page);
    await page.locator("#login-form").waitFor();
    assert.equal(await page.locator(".language-switcher-host").count(),1);
    assert.equal(await page.locator(".access-header .brand img[src='/assets/brand/star.svg']").count(),1);
    assert.equal(await page.evaluate(()=>Boolean(document.querySelector(".language-switcher-host")?.shadowRoot?.querySelector("[data-theme-toggle]"))),true,"The sign-in header preserves its theme control");
    assert.equal(await page.locator(".auth-experience").count(),1);
    assert.equal(await page.locator("#auth-username").count(),1);
    assert.equal(await page.locator("#auth-password").count(),1);
    assert.equal(await page.locator("#register-form").count(),0,"The registration form is not rendered before it is selected");
    const createAccountLink=page.locator('a.auth-create-link[href="/register/"]');
    assert.equal(await createAccountLink.count(),1,"Create account uses the supported registration compatibility route");
    await createAccountLink.click();
    await page.waitForFunction(()=>location.pathname==="/account/"&&new URLSearchParams(location.search).get("mode")==="register");
    await page.locator(".auth-register-layout--plans").waitFor();
    await page.locator('label.auth-plan-choice:has(input[name="planChoice"]:enabled)').first().click();
    await page.locator('#plan-select-form button[type="submit"]').click();
    await page.locator("#register-form").waitFor();
    assert.equal(await page.locator(".auth-experience").count(),1,"Registration details render in the unified authentication shell after plan selection");
    await page.locator('a[data-mode="login"]').first().click();
    await page.waitForFunction(()=>location.pathname==="/account/"&&new URLSearchParams(location.search).get("mode")==="login"&&!document.querySelector("#register-form"));
    await page.locator("#auth-username").waitFor();
    assert.deepEqual(page.preferenceCalls,[],"Sign-in does not call retired account preference endpoints");

    await page.setViewportSize({width:320,height:780});
    await page.waitForTimeout(100);
    const mobileAuth=await page.evaluate(()=>({
      overflowX:document.documentElement.scrollWidth>window.innerWidth+2,
      overflowY:document.documentElement.scrollHeight>window.innerHeight+2,
      storyCount:document.querySelectorAll(".auth-story").length,
      columns:getComputedStyle(document.querySelector(".auth-experience")).gridTemplateColumns.trim().split(" ").filter(Boolean).length
    }));
    assert.equal(mobileAuth.overflowX,false,"The sign-in layout does not overflow horizontally at 320px");
    assert.equal(mobileAuth.overflowY,false,"The compact sign-in layout fits a 320×780 phone viewport");
    assert.equal(mobileAuth.storyCount,0,"The removed black brand panel is not rendered");
    assert.equal(mobileAuth.columns,1,"The sign-in form uses one column on phones");
    await page.setViewportSize({width:1280,height:800});
    await page.waitForFunction(()=>document.documentElement.dataset.authPresentationProfile==="wide");
    await page.waitForTimeout(100);
    const desktopAuth=await page.evaluate(()=>({
      overflowX:document.documentElement.scrollWidth>window.innerWidth+2,
      storyCount:document.querySelectorAll(".auth-story").length,
      columns:getComputedStyle(document.querySelector(".auth-experience")).gridTemplateColumns.trim().split(" ").filter(Boolean).length
    }));
    assert.equal(desktopAuth.overflowX,false,"The sign-in layout does not overflow on desktop");
    assert.equal(desktopAuth.storyCount,0,"Desktop sign-in also omits the removed brand panel");
    assert.equal(desktopAuth.columns,1,"Desktop sign-in keeps a centred single-column form");

    await page.goto(origin + "/register/");
    await page.waitForFunction(()=>location.pathname==="/account/"&&new URLSearchParams(location.search).get("mode")==="register");
    await page.locator("#plan-select-form").waitFor();
    await page.locator('input[name="planChoice"]').first().waitFor();
    assert.equal(await page.locator('input[name="planChoice"]').count(),3,"The individual plan catalogue renders all three active choices");
    await page.locator('label.auth-plan-choice:has(input[name="planChoice"][value="browser-smoke-essential"])').click();
    await page.locator('#plan-select-form button[type="submit"]').click();
    await page.locator("#register-form").waitFor();
    await page.waitForFunction(()=>/(?:30 days|30 dias|30 días)/i.test(document.querySelector("#auth-plan small")?.textContent || ""));
    const registrationUrl=new URL(page.url());
    assert.equal(registrationUrl.pathname,"/account/","The registration compatibility route resolves to the unified account page");
    assert.equal(registrationUrl.searchParams.get("mode"),"register","The unified account page opens in registration mode");
    assert.equal(await page.locator("#login-form").count(),0);
    assert.equal(await page.locator("#auth-confirmation").count(),1);
    assert.equal(await page.locator('input[name="termsAccepted"]').count(),1);
    assert.equal(await page.locator('input[name="privacyAccepted"]').count(),1);
    assert.equal(await page.locator("#auth-plan").count(),1);
    assert.match(await page.locator("#auth-plan .auth-plan-summary-price").innerText(),/BRL\s?15/);
    assert.equal(await page.locator('#register-form a[href="/terms/"]').count(),1);
    assert.equal(await page.locator('#register-form a[href="/privacy/"]').count(),1);

    await page.locator('#register-form a[href="/account/"]').click();
    await page.waitForFunction(()=>location.pathname==="/account/"&&new URLSearchParams(location.search).get("mode")==="login");
    await page.locator("#login-form").waitFor();
    assert.equal(new URL(page.url()).pathname,"/account/","Sign in returns to the dedicated account URL");
    assert.equal(await page.locator("#register-form").count(),0);
    await page.locator("#auth-username").fill("browser-smoke");
    await page.locator("#auth-password").fill("browser-smoke-password");
    await page.locator('#login-form button[type="submit"]').click();
    await page.waitForURL("**/dashboard/");
    await page.close();

    const registerPage=await openPage();
    await registerPage.goto(origin+"/register/");
    await waitForLanguage(registerPage);
    await registerPage.locator("#plan-select-form").waitFor();
    await registerPage.locator('input[name="planChoice"]').first().waitFor();
    assert.equal(await registerPage.locator(".language-switcher-host").count(),1);
    assert.equal(await registerPage.locator(".access-header .brand img[src='/assets/brand/star.svg']").count(),1);
    assert.equal(await registerPage.evaluate(()=>Boolean(document.querySelector(".language-switcher-host")?.shadowRoot?.querySelector("[data-theme-toggle]"))),true,"The registration header preserves its theme control");
    assert.equal(await registerPage.locator(".auth-experience").count(),1);
    assert.equal(await registerPage.locator("#login-form").count(),0,"Registration never renders the sign-in form");
    await registerPage.setViewportSize({width:320,height:780});
    await registerPage.waitForTimeout(100);
    const compactRegister=await registerPage.evaluate(()=>{
      const card=document.querySelector(".auth-experience").getBoundingClientRect();
      const stage=document.querySelector(".auth-stage").getBoundingClientRect();
      return {
        overflowX:document.documentElement.scrollWidth>window.innerWidth+2,
        overflowY:document.documentElement.scrollHeight>window.innerHeight+2,
        storyCount:document.querySelectorAll(".auth-story").length,
        pageHeight:document.documentElement.scrollHeight,
        viewportHeight:window.innerHeight,
        cardHeight:Math.round(card.height),
        stageHeight:Math.round(stage.height),
        availablePlanCount:document.querySelectorAll("#auth-plan-options .auth-plan-choice.is-available").length,
        unavailablePlanCount:document.querySelectorAll("#auth-plan-options .auth-plan-choice.is-unavailable").length,
        unavailableDisclosureOpen:document.querySelector("#auth-plan-options .auth-plan-unavailable")?.open??false,
        rootData:{deviceClass:document.documentElement.dataset.deviceClass||null,authProfile:document.documentElement.dataset.authPresentationProfile||null,layoutFlow:document.documentElement.dataset.layoutFlow||null},
        stylesheets:Array.from(document.styleSheets).map(sheet=>({href:sheet.href,owner:sheet.ownerNode?.outerHTML?.slice(0,240)||null})),
        activeAuthExtensions:Array.from(document.querySelectorAll("link[data-auth-centralizer]")).map(link=>({id:link.dataset.authCentralizer,state:link.dataset.state,href:link.href})),
        centralizerState:window.__SOUTHSTABR_AUTH_CENTRALIZER__?.getState?.()||null,
        measurements:["#auth-app",".auth-experience",".auth-stage",".auth-register-layout",".auth-register-panel--plan-picker",".auth-plan-masthead",".auth-plan-index",".auth-plan-intro",".auth-plan-intro h1",".auth-plan-intro p",".auth-plan-switcher",".auth-plan-tabs",".auth-plan-choice",".auth-plan-actions",".auth-plan-selection",".auth-plan-selection-label","[data-selected-name]","[data-selection-hint]","[data-selected-price]",".auth-plan-action-side",".auth-billing-note",".auth-plan-actions button",".auth-register-panel--alternatives"].map(selector=>{
          const element=document.querySelector(selector);
          if(!element)return {selector,present:false};
          const rect=element.getBoundingClientRect(),style=getComputedStyle(element);
          return {selector,present:true,height:Math.round(rect.height),scrollHeight:element.scrollHeight,clientHeight:element.clientHeight,display:style.display,minHeight:style.minHeight,heightStyle:style.height,padding:style.padding,gridTemplateRows:style.gridTemplateRows,overflowY:style.overflowY};
        })
      };
    });
    assert.equal(compactRegister.overflowX,false,"Registration does not overflow horizontally at 320px");
    assert.equal(compactRegister.overflowY,false,`The compact registration form fits a 320×780 phone viewport: ${JSON.stringify(compactRegister)}`);
    assert.ok(compactRegister.availablePlanCount>=1,"The compact plan picker retains at least one purchasable plan.");
    assert.equal(compactRegister.unavailableDisclosureOpen,false,"Unavailable plans remain collapsed in the compact layout.");
    assert.ok(compactRegister.unavailablePlanCount>=1,"Unavailable plans remain discoverable in the collapsed section.");
    assert.equal(await registerPage.locator("#auth-plan-options .auth-plan-choice.is-unavailable input").first().isDisabled(),true,"Unavailable plans cannot be selected.");
    assert.equal(compactRegister.storyCount,0,"Registration does not render the removed black brand panel");
    for (const width of [360,375,390,414,420]) {
      await registerPage.setViewportSize({width,height:780});
      await registerPage.waitForTimeout(80);
      const dimensions = await registerPage.evaluate(() => ({
        width: window.innerWidth,
        pageHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 2,
        verticalOverflow: document.documentElement.scrollHeight > window.innerHeight + 2
      }));
      assert.equal(dimensions.horizontalOverflow,false,"Registration keeps its content inside the viewport at " + width + "px: " + JSON.stringify(dimensions));
      assert.equal(dimensions.verticalOverflow,false,"Compact registration avoids a phantom vertical scroll at " + width + "px: " + JSON.stringify(dimensions));
    }
    await registerPage.setViewportSize({width:1280,height:800});
    await registerPage.waitForFunction(()=>document.documentElement.dataset.authPresentationProfile==="wide");
    await registerPage.waitForTimeout(100);
    assert.equal(await registerPage.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,"Registration does not overflow on desktop");

    // A physical phone requesting the desktop site must keep the same handset composition.
    const handset=await openPage({viewport:{width:393,height:852},hasTouch:true,deviceScaleFactor:3});
    await handset.addInitScript(()=>{
      Object.defineProperty(screen,"width",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>852});
      Object.defineProperty(screen,"availWidth",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"availHeight",{configurable:true,get:()=>852});
      Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,value:5});
    });
    await handset.goto(origin+"/register/");
    await waitForLanguage(handset);
    await handset.locator("#plan-select-form").waitFor();
    await handset.locator('input[name="planChoice"]').first().waitFor();
    await handset.waitForFunction(()=>document.documentElement.dataset.authPresentationProfile==="handheld");
    const handsetBefore=await handset.evaluate(()=>{
      const experience=document.querySelector(".auth-experience");
      return {
        device:document.documentElement.dataset.deviceClass,
        desktopRequested:document.documentElement.dataset.desktopLayoutRequested,
        profile:document.documentElement.dataset.authPresentationProfile,
        columns:getComputedStyle(experience).display==="block"?1:2,
        overflow:document.documentElement.scrollWidth>innerWidth+2,
        storyCount:document.querySelectorAll(".auth-story").length,
        stagePresent:Boolean(document.querySelector(".auth-stage"))
      };
    });
    assert.equal(handsetBefore.device,"handheld","Physical handset identity overrides the browser layout request");
    assert.equal(handsetBefore.desktopRequested,"false","The initial state is the normal mobile-site mode");
    assert.equal(handsetBefore.profile,"handheld");
    await handset.setViewportSize({width:1280,height:850});
    // Playwright updates emulated screen metrics along with the layout viewport.
    // Restore the physical handset metrics to model a real browser's desktop-site
    // request, where only the page viewport changes.
    await handset.evaluate(()=>{
      Object.defineProperty(screen,"width",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>852});
      Object.defineProperty(screen,"availWidth",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"availHeight",{configurable:true,get:()=>852});
      window.dispatchEvent(new Event("resize"));
    });
    await handset.waitForFunction(()=>document.documentElement.dataset.desktopLayoutRequested==="true"&&document.documentElement.dataset.authPresentationProfile==="handheld");
    const handsetAfter=await handset.evaluate(()=>{
      const experience=document.querySelector(".auth-experience");
      return {
        device:document.documentElement.dataset.deviceClass,
        profile:document.documentElement.dataset.authPresentationProfile,
        columns:getComputedStyle(experience).display==="block"?1:2,
        overflow:document.documentElement.scrollWidth>innerWidth+2,
        storyCount:document.querySelectorAll(".auth-story").length,
        stagePresent:Boolean(document.querySelector(".auth-stage"))
      };
    });
    assert.equal(handsetAfter.device,"handheld");
    assert.equal(handsetAfter.profile,"handheld");
    assert.equal(handsetBefore.columns,1,"Normal phone mode uses one auth column");
    assert.equal(handsetAfter.columns,1,"Desktop-site mode still uses one auth column on a physical phone");
    assert.equal(handsetBefore.overflow,false,"Normal phone mode has no horizontal auth overflow");
    assert.equal(handsetAfter.overflow,false,"Desktop-site mode has no horizontal auth overflow");
    assert.equal(handsetBefore.storyCount,0,"Normal phone mode does not render the removed black panel");
    assert.equal(handsetAfter.storyCount,0,"Desktop-site mode does not render the removed black panel");
    assert.equal(handsetBefore.stagePresent,true);
    assert.equal(handsetAfter.stagePresent,true);

    await handset.setViewportSize({width:393,height:852});
    await handset.evaluate(()=>{
      Object.defineProperty(screen,"width",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>852});
      Object.defineProperty(screen,"availWidth",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"availHeight",{configurable:true,get:()=>852});
      window.dispatchEvent(new Event("resize"));
    });
    await handset.waitForFunction(()=>document.documentElement.dataset.desktopLayoutRequested==="false"&&document.documentElement.dataset.authPresentationProfile==="handheld");

    // Select a purchasable plan before testing the registration-details composition.
    const handsetPlan=handset.locator('#plan-select-form .auth-plan-choice.is-available').first();
    assert.ok(await handsetPlan.count()>0,"The handset plan picker has at least one purchasable plan");
    await handsetPlan.click();

    // The registration-details step must keep the same physical handset composition.
    await handset.locator('#plan-select-form button[type="submit"]').click();
    await handset.locator("#register-form").waitFor();
    const handsetDetailsBefore=await handset.evaluate(()=>{
      const layout=document.querySelector(".auth-register-layout");
      const plan=document.querySelector("#auth-plan");
      const form=document.querySelector("#register-form");
      const access=form.querySelector(".auth-access-links");
      return {
        profile:document.documentElement.dataset.authPresentationProfile,
        layoutColumns:getComputedStyle(layout).gridTemplateColumns.trim().split(" ").filter(Boolean).length,
        planHeading:!!plan.querySelector(".auth-register-heading"),
        formHeadingCount:form.querySelectorAll("h1").length,
        credentialColumns:getComputedStyle(form.querySelector(".auth-credentials")).gridTemplateColumns.trim().split(" ").filter(Boolean).length,
        accessColumns:getComputedStyle(access).gridTemplateColumns.trim().split(" ").filter(Boolean).length,
        accessDisplay:getComputedStyle(access).display,
        overflow:document.documentElement.scrollWidth>innerWidth+2,
        planWidth:Math.round(plan.getBoundingClientRect().width),
        formWidth:Math.round(form.getBoundingClientRect().width),
        uiScale:Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--adaptive-ui-scale"))||1,
        planPhysicalWidth:plan.getBoundingClientRect().width/(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--adaptive-ui-scale"))||1),
        formPhysicalWidth:form.getBoundingClientRect().width/(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--adaptive-ui-scale"))||1),
        adaptiveEffectiveWidth:getComputedStyle(document.documentElement).getPropertyValue("--adaptive-effective-width").trim(),
        screenWidth:screen.width,
        layoutWidth:innerWidth,
        deviceClass:document.documentElement.dataset.deviceClass
      };
    });
    assert.equal(handsetDetailsBefore.profile,"handheld");
    assert.equal(handsetDetailsBefore.layoutColumns,1,"Normal handset registration details use one vertical card column");
    assert.equal(handsetDetailsBefore.planHeading,true,"Create your account belongs to the upper selected-plan card");
    assert.equal(handsetDetailsBefore.formHeadingCount,0,"The lower credentials card has no duplicate title");
    assert.equal(handsetDetailsBefore.credentialColumns,1,"Phone credentials remain vertically stacked");
    assert.equal(handsetDetailsBefore.accessColumns,2,"The access links remain side by side below checkout");
    assert.equal(handsetDetailsBefore.accessDisplay,"grid");
    assert.equal(handsetDetailsBefore.overflow,false,"Normal handset registration details have no horizontal overflow");

    await handset.setViewportSize({width:1280,height:850});
    await handset.evaluate(()=>{
      Object.defineProperty(screen,"width",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>852});
      Object.defineProperty(screen,"availWidth",{configurable:true,get:()=>393});
      Object.defineProperty(screen,"availHeight",{configurable:true,get:()=>852});
      window.dispatchEvent(new Event("resize"));
    });
    await handset.waitForFunction(()=>document.documentElement.dataset.desktopLayoutRequested==="true"&&document.documentElement.dataset.authPresentationProfile==="handheld");
    const handsetDetailsAfter=await handset.evaluate(()=>{
      const layout=document.querySelector(".auth-register-layout");
      const plan=document.querySelector("#auth-plan");
      const form=document.querySelector("#register-form");
      const access=form.querySelector(".auth-access-links");
      return {
        profile:document.documentElement.dataset.authPresentationProfile,
        layoutColumns:getComputedStyle(layout).gridTemplateColumns.trim().split(" ").filter(Boolean).length,
        planHeading:!!plan.querySelector(".auth-register-heading"),
        formHeadingCount:form.querySelectorAll("h1").length,
        credentialColumns:getComputedStyle(form.querySelector(".auth-credentials")).gridTemplateColumns.trim().split(" ").filter(Boolean).length,
        accessColumns:getComputedStyle(access).gridTemplateColumns.trim().split(" ").filter(Boolean).length,
        accessDisplay:getComputedStyle(access).display,
        overflow:document.documentElement.scrollWidth>innerWidth+2,
        planWidth:Math.round(plan.getBoundingClientRect().width),
        formWidth:Math.round(form.getBoundingClientRect().width),
        uiScale:Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--adaptive-ui-scale"))||1,
        planPhysicalWidth:plan.getBoundingClientRect().width/(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--adaptive-ui-scale"))||1),
        formPhysicalWidth:form.getBoundingClientRect().width/(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--adaptive-ui-scale"))||1),
        adaptiveEffectiveWidth:getComputedStyle(document.documentElement).getPropertyValue("--adaptive-effective-width").trim(),
        screenWidth:screen.width,
        layoutWidth:innerWidth,
        deviceClass:document.documentElement.dataset.deviceClass
      };
    });
    assert.equal(handsetDetailsAfter.profile,"handheld");
    assert.equal(handsetDetailsAfter.layoutColumns,1,"Desktop-site mode preserves the handset's vertical registration layout");
    assert.equal(handsetDetailsAfter.planHeading,true);
    assert.equal(handsetDetailsAfter.formHeadingCount,0);
    assert.equal(handsetDetailsAfter.credentialColumns,1,"Desktop-site mode preserves stacked credential fields");
    assert.equal(handsetDetailsAfter.accessColumns,2,"Desktop-site mode preserves side-by-side access links");
    assert.equal(handsetDetailsAfter.accessDisplay,"grid");
    assert.equal(handsetDetailsAfter.overflow,false,"Desktop-site registration details have no horizontal overflow");
    assert.ok(Math.abs(handsetDetailsBefore.planPhysicalWidth-handsetDetailsAfter.planPhysicalWidth)<2,"The upper registration card keeps the same physical width after normalizing the handset layout scale: "+JSON.stringify({handsetDetailsBefore,handsetDetailsAfter}));
    assert.ok(Math.abs(handsetDetailsBefore.formPhysicalWidth-handsetDetailsAfter.formPhysicalWidth)<2,"The credentials card keeps the same physical width after normalizing the handset layout scale");

    await handset.close();

    assert.deepEqual(registerPage.preferenceCalls,[],"Registration does not call retired account preference endpoints");
    await registerPage.locator('label.auth-plan-choice:has(input[name="planChoice"][value="browser-smoke-essential"])').click();
    await registerPage.locator('#plan-select-form button[type="submit"]').click();
    await registerPage.locator("#register-form").waitFor();
    await registerPage.waitForFunction(()=>document.querySelector("#auth-plan")?.textContent.toUpperCase().includes("30 DAYS"));
    assert.match(await registerPage.locator("#auth-plan .auth-plan-summary-price").innerText(),/R\$\s?15/);

    await registerPage.locator("#auth-username").fill("browser-smoke-new");
    await registerPage.locator("#auth-password").fill("browser-smoke-password-123");
    await registerPage.locator("#auth-confirmation").fill("browser-smoke-password-123");
    await registerPage.locator('input[name="termsAccepted"]').check();
    await registerPage.locator('input[name="privacyAccepted"]').check();
    await registerPage.locator('#register-form button[type="submit"]').click();
    await registerPage.waitForURL("https://buy.stripe.com/eVq6oJcqwaZYdt41MQ6EU02",{waitUntil:"commit"});
    assert.equal(registerPage.url(),"https://buy.stripe.com/eVq6oJcqwaZYdt41MQ6EU02","Registration opens only the backend-validated Stripe Checkout URL");
    assert.equal(registerPage.checkoutRequests.length,1);
    const checkoutRequest=registerPage.checkoutRequests[0];
    assert.equal(checkoutRequest.username,"browser-smoke-new");
    assert.equal(checkoutRequest.planId,"browser-smoke-essential");
    assert.equal(checkoutRequest.termsAccepted,true);
    assert.equal(checkoutRequest.privacyAccepted,true);
    assert.equal(checkoutRequest.termsVersion,"legal-20270101-r3");
    assert.equal(checkoutRequest.privacyVersion,"legal-20270101-r4");
    await registerPage.close();
  }

  // Family invitations must be verified and explicitly accepted with both legal acknowledgements.
  {
    const invitedSignIn = await openPage();
    await invitedSignIn.goto(origin + "/account/?mode=login&code=" + encodeURIComponent(TEST_FAMILY_INVITATION));
    await waitForLanguage(invitedSignIn);
    await invitedSignIn.locator("#login-form").waitFor();
    assert.equal(await invitedSignIn.locator(".auth-invitation-notice").count(),1);
    await invitedSignIn.locator("#auth-username").fill("browser-smoke-family");
    await invitedSignIn.locator("#auth-password").fill("browser-smoke-password");
    await invitedSignIn.locator('#login-form button[type="submit"]').click();
    await invitedSignIn.locator("#family-invitation-form").waitFor();
    await invitedSignIn.waitForFunction(()=>document.querySelector("#family-invitation-details strong")?.textContent.includes("family-owner"));
    assert.equal(invitedSignIn.invitationVerificationCalls.length,1);
    assert.equal(invitedSignIn.invitationAcceptanceCalls.length,0,"The invitation is not accepted silently after sign-in");
    await invitedSignIn.locator('#family-invitation-form button[type="submit"]').click();
    assert.match(await invitedSignIn.locator("[data-message]").innerText(),/Accept both/,"Both legal acknowledgements are required before accepting");
    await invitedSignIn.locator('input[name="termsAccepted"]').check();
    await invitedSignIn.locator('input[name="privacyAccepted"]').check();
    await invitedSignIn.locator('#family-invitation-form button[type="submit"]').click();
    await invitedSignIn.waitForURL("**/dashboard/");
    assert.deepEqual(invitedSignIn.invitationAcceptanceCalls[0],{
      code:TEST_FAMILY_INVITATION,termsAccepted:true,privacyAccepted:true
    });
    await invitedSignIn.close();

    const existingMember = await openPage({authenticated:true});
    await existingMember.goto(origin + "/account/?code=" + encodeURIComponent(TEST_FAMILY_INVITATION));
    await waitForLanguage(existingMember);
    await existingMember.locator("#family-invitation-form").waitFor();
    assert.equal(existingMember.invitationAcceptanceCalls.length,0,"An existing signed-in account must review and consent before accepting");
    await existingMember.locator('input[name="termsAccepted"]').check();
    await existingMember.locator('input[name="privacyAccepted"]').check();
    await existingMember.locator('#family-invitation-form button[type="submit"]').click();
    await existingMember.waitForURL("**/dashboard/");
    assert.equal(existingMember.invitationAcceptanceCalls[0].termsAccepted,true);
    assert.equal(existingMember.invitationAcceptanceCalls[0].privacyAccepted,true);
    await existingMember.close();

    const retryInvitation = await openPage({authenticated:true});
    await retryInvitation.goto(origin + "/account/?code=" + encodeURIComponent(TEST_FAMILY_TRANSIENT_INVITATION));
    await waitForLanguage(retryInvitation);
    await retryInvitation.locator("#family-invitation-form").waitFor();
    await retryInvitation.locator("#family-invitation-retry").waitFor({state:"visible"});
    assert.equal(await retryInvitation.locator('#family-invitation-form button[type="submit"]').isDisabled(),true,"An unverified invitation cannot be accepted");
    assert.equal(retryInvitation.invitationAcceptanceCalls.length,0);
    await retryInvitation.locator("#family-invitation-retry").click();
    await retryInvitation.locator("#family-invitation-retry").waitFor({state:"hidden"});
    await retryInvitation.waitForFunction(()=>document.querySelector("#family-invitation-details strong")?.textContent.includes("family-owner"));
    assert.equal(retryInvitation.invitationVerificationCalls.length,2,"A transient verification failure can be retried without re-entering the invitation");
    assert.equal(await retryInvitation.locator('#family-invitation-form button[type="submit"]').isDisabled(),false);
    await retryInvitation.locator('input[name="termsAccepted"]').check();
    await retryInvitation.locator('input[name="privacyAccepted"]').check();
    await retryInvitation.locator('#family-invitation-form button[type="submit"]').click();
    await retryInvitation.waitForURL("**/dashboard/");
    await retryInvitation.close();
  }

  // A new guest account validates its invitation before creating the account.
  {
    const guestPage = await openPage();
    await guestPage.goto(origin + "/register/?mode=guest&code=" + encodeURIComponent(TEST_FAMILY_INVITATION));
    await waitForLanguage(guestPage);
    await guestPage.locator("#guest-form").waitFor();
    assert.equal(await guestPage.locator("#invite-code").inputValue(),TEST_FAMILY_INVITATION);
    await guestPage.locator("#auth-username").fill("browser-smoke-guest");
    await guestPage.locator("#auth-password").fill("browser-smoke-password-123");
    await guestPage.locator("#auth-confirmation").fill("browser-smoke-password-123");
    await guestPage.locator('input[name="termsAccepted"]').check();
    await guestPage.locator('input[name="privacyAccepted"]').check();
    await guestPage.locator('#guest-form button[type="submit"]').click();
    await guestPage.waitForURL("**/dashboard/");
    assert.equal(guestPage.invitationVerificationCalls.length,1,"The Family invitation is verified before registration");
    assert.equal(guestPage.invitationRegistrationCalls.length,1);
    assert.deepEqual(guestPage.invitationRegistrationCalls[0],{
      code:TEST_FAMILY_INVITATION,
      username:"browser-smoke-guest",
      password:"browser-smoke-password-123",
      passwordConfirmation:"browser-smoke-password-123",
      termsAccepted:true,
      privacyAccepted:true
    });
    await guestPage.close();
  }

  // A lost response after successful guest creation can resume the same account safely.
  {
    const resumedGuest = await openPage();
    await resumedGuest.goto(origin + "/register/?mode=guest&code=" + encodeURIComponent(TEST_FAMILY_ALREADY_ACCEPTED));
    await waitForLanguage(resumedGuest);
    await resumedGuest.locator("#guest-form").waitFor();
    await resumedGuest.locator("#auth-username").fill("browser-smoke-guest-resume");
    await resumedGuest.locator("#auth-password").fill("browser-smoke-password-123");
    await resumedGuest.locator("#auth-confirmation").fill("browser-smoke-password-123");
    await resumedGuest.locator('input[name="termsAccepted"]').check();
    await resumedGuest.locator('input[name="privacyAccepted"]').check();
    await resumedGuest.locator('#guest-form button[type="submit"]').click();
    try {
      await resumedGuest.waitForURL("**/dashboard/",{waitUntil:"domcontentloaded",timeout:10000});
    } catch(error) {
      throw new Error("Family guest resume did not reach Dashboard: "+JSON.stringify({
        url:resumedGuest.url(),
        verificationCalls:resumedGuest.invitationVerificationCalls,
        registrationCalls:resumedGuest.invitationRegistrationCalls,
        runtimeDiagnostics:resumedGuest.runtimeDiagnostics
      })+"; "+error.message);
    }
    assert.equal(resumedGuest.invitationVerificationCalls.length,1);
    assert.equal(resumedGuest.invitationRegistrationCalls.length,1,"The backend gets a chance to resume the original accepted account after the pre-check returns 404");
    assert.equal(resumedGuest.invitationRegistrationCalls[0].username,"browser-smoke-guest-resume");
    await resumedGuest.close();

    const invalidGuest = await openPage();
    await invalidGuest.goto(origin + "/register/?mode=guest&code=" + encodeURIComponent(TEST_FAMILY_INVALID_INVITATION));
    await waitForLanguage(invalidGuest);
    await invalidGuest.locator("#guest-form").waitFor();
    await invalidGuest.locator("#auth-username").fill("browser-smoke-invalid-guest");
    await invalidGuest.locator("#auth-password").fill("browser-smoke-password-123");
    await invalidGuest.locator("#auth-confirmation").fill("browser-smoke-password-123");
    await invalidGuest.locator('input[name="termsAccepted"]').check();
    await invalidGuest.locator('input[name="privacyAccepted"]').check();
    await invalidGuest.locator('#guest-form button[type="submit"]').click();
    await invalidGuest.waitForFunction(()=>/invalid or no longer available/i.test(document.querySelector("[data-message]")?.textContent||""));
    const invalidGuestUrl=new URL(invalidGuest.url());
    assert.equal(invalidGuestUrl.pathname,"/account/","The guest compatibility route resolves to the unified account page");
    assert.equal(invalidGuestUrl.searchParams.get("mode"),"guest","Invalid invitations remain in guest mode for a clear correction path");
    assert.equal(await invalidGuest.locator("#guest-form").count(),1);
    assert.equal(invalidGuest.invitationRegistrationCalls.length,1,"The backend performs the authoritative validation before creating any guest account");
    assert.match(await invalidGuest.locator("[data-message]").innerText(),/invalid or no longer available/i);
    await invalidGuest.close();
  }

  // A successful HTTP status without an identified account is not a successful sign-in.
  {
    const malformedLogin = await openPage();
    await malformedLogin.goto(origin + "/account/");
    await waitForLanguage(malformedLogin);
    await malformedLogin.locator("#login-form").waitFor();
    await malformedLogin.locator("#auth-username").fill("browser-smoke-malformed");
    await malformedLogin.locator("#auth-password").fill("browser-smoke-password");
    await malformedLogin.locator('#login-form button[type="submit"]').click();
    await malformedLogin.waitForFunction(()=>document.querySelector("[data-message]")?.textContent.includes("could not confirm"));
    assert.equal(await malformedLogin.locator("#login-form").count(),1);
    assert.equal(new URL(malformedLogin.url()).pathname,"/account/");
    await malformedLogin.close();
  }

  // Password recovery validates the exact URL-safe recovery token format and returns to sign-in.
  {
    const recoveryPage = await openPage();
    await recoveryPage.goto(origin + "/account/?mode=recover");
    await waitForLanguage(recoveryPage);
    await recoveryPage.locator("#recovery-form").waitFor();
    await recoveryPage.locator("#recovery-username").fill("browser-smoke");
    await recoveryPage.locator("#recovery-code").fill("!".repeat(43));
    await recoveryPage.locator("#recovery-password").fill("browser-smoke-new-password");
    await recoveryPage.locator("#recovery-confirmation").fill("browser-smoke-new-password");
    await recoveryPage.locator('#recovery-form button[type="submit"]').click();
    assert.match(await recoveryPage.locator("[data-message]").innerText(),/Check the recovery details/);
    assert.equal(recoveryPage.recoveryResetCalls.length,0,"A malformed recovery code never reaches the API");
    await recoveryPage.locator("#recovery-code").fill("A".repeat(43));
    await recoveryPage.locator('#recovery-form button[type="submit"]').click();
    await recoveryPage.locator("#replacement-recovery-code").waitFor();
    assert.equal(await recoveryPage.locator("#replacement-recovery-code").inputValue(),"B".repeat(43),
      "A successful recovery must display the newly issued one-time replacement code");
    assert.equal(recoveryPage.recoveryResetCalls.length,1);
    assert.equal(recoveryPage.recoveryResetCalls[0].recoveryCode,"A".repeat(43));
    await recoveryPage.locator("#continue-after-recovery").click();
    await recoveryPage.locator("#login-form").waitFor();
    assert.equal(new URL(recoveryPage.url()).searchParams.get("mode"),"login");
    assert.match(await recoveryPage.locator("[data-message]").innerText(),/primary password was reset/i);
    await recoveryPage.close();
  }

  // An identity outage must not be presented as an anonymous account or an open registration form.
  {
    const unavailable = await openPage({identityStatus:503});
    await unavailable.goto(origin + "/account/");
    await waitForLanguage(unavailable);
    await unavailable.locator("#auth-retry").waitFor();
    assert.equal(await unavailable.locator("#login-form").count(),0);
    assert.equal(await unavailable.locator("#register-form").count(),0);
    await unavailable.close();

    const malformedIdentity = await openPage({identityStatus:200});
    await malformedIdentity.goto(origin + "/account/");
    await waitForLanguage(malformedIdentity);
    await malformedIdentity.locator("#auth-retry").waitFor();
    assert.equal(await malformedIdentity.locator("#login-form").count(),0,"An empty 200 identity response is not treated as an anonymous user");
    assert.equal(await malformedIdentity.locator("#register-form").count(),0);
    await malformedIdentity.close();
  }

  // A desktop-site request preserves the same physical auth geometry and viewport height.
  {
    const applyPhoneScreen = async page => {
      await page.addInitScript(()=>{
        Object.defineProperty(screen,"width",{configurable:true,get:()=>393});
        Object.defineProperty(screen,"height",{configurable:true,get:()=>852});
        Object.defineProperty(screen,"availWidth",{configurable:true,get:()=>393});
        Object.defineProperty(screen,"availHeight",{configurable:true,get:()=>852});
        Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,get:()=>5});
      });
    };
    const snapshot = async page => page.evaluate(()=>{
      const root=document.documentElement;
      const body=document.body;
      const shell=document.querySelector(".auth-shell");
      const card=document.querySelector(".auth-experience");
      const zoom=Number.parseFloat(getComputedStyle(body).zoom)||1;
      const rect=element=>element.getBoundingClientRect();
      const variable=Number.parseFloat(getComputedStyle(root).getPropertyValue("--adaptive-viewport-height"));
      return {
        device:root.dataset.deviceClass,
        profile:root.dataset.authPresentationProfile,
        mode:root.dataset.mobileBrowserMode,
        desktopRequested:root.dataset.desktopLayoutRequested,
        zoom,
        shellWidthCss:rect(shell).width/zoom,
        cardWidthCss:rect(card).width/zoom,
        headingSize:Number.parseFloat(getComputedStyle(document.querySelector(".auth-card h1")).fontSize),
        viewportHeightCss:variable,
        bodyMinHeightCss:Number.parseFloat(getComputedStyle(body).minHeight),
        shellMinHeightCss:Number.parseFloat(getComputedStyle(shell).minHeight),
        shellHeightCss:rect(shell).height/zoom,
        viewportHeight:window.innerHeight,
        scrollGapCss:Math.max(0,document.documentElement.scrollHeight-window.innerHeight)/zoom,
        verticalOverflow:document.documentElement.scrollHeight>window.innerHeight+2
      };
    });
    const normalPhone=await openPage({viewport:{width:393,height:852},hasTouch:true,deviceScaleFactor:3});
    await applyPhoneScreen(normalPhone);
    await normalPhone.goto(origin+"/register/?mode=guest&code="+encodeURIComponent(TEST_FAMILY_INVITATION));
    await waitForLanguage(normalPhone);
    await normalPhone.locator("#guest-form").waitFor();
    const normal=await snapshot(normalPhone);
    assert.equal(normal.device,"handheld");
    assert.equal(normal.profile,"handheld");
    assert.equal(normal.desktopRequested,"false");
    await normalPhone.close();

    const desktopSitePhone=await openPage({viewport:{width:980,height:2122},hasTouch:true,deviceScaleFactor:3});
    await applyPhoneScreen(desktopSitePhone);
    await desktopSitePhone.goto(origin+"/register/?mode=guest&code="+encodeURIComponent(TEST_FAMILY_INVITATION));
    await waitForLanguage(desktopSitePhone);
    await desktopSitePhone.locator("#guest-form").waitFor();
    const desktop=await snapshot(desktopSitePhone);
    assert.equal(desktop.device,"handheld");
    assert.equal(desktop.profile,"handheld");
    assert.equal(desktop.mode,"handheld-stable");
    assert.equal(desktop.desktopRequested,"true");
    assert.ok(Math.abs(normal.shellWidthCss-desktop.shellWidthCss)<2,"The auth shell keeps the same physical width in both browser modes: "+JSON.stringify({normal,desktop}));
    assert.ok(Math.abs(normal.cardWidthCss-desktop.cardWidthCss)<2,"The auth card keeps the same width in both browser modes");
    assert.ok(Math.abs(normal.headingSize-desktop.headingSize)<1,"Auth typography remains the same in both browser modes");
    assert.ok(desktop.bodyMinHeightCss<=desktop.viewportHeightCss+2,"The document body does not inherit the enlarged desktop viewport height");
    assert.ok(desktop.shellMinHeightCss<=desktop.viewportHeightCss+2,"The auth shell does not create a blank tail beneath the phone viewport");
    assert.ok(desktop.shellHeightCss<=desktop.viewportHeightCss+3,"The rendered auth shell stays within the physical phone height when its content fits");
    assert.equal(desktop.verticalOverflow,false,"Desktop-site mode does not leave a blank scrollable tail beneath a guest invitation form");
    assert.ok(desktop.scrollGapCss<=2,"The document has no blank scrollable tail after scale compensation");
    await desktopSitePhone.close();

    // Every auth mode keeps the same physical handset geometry in desktop-site mode.
    const authRoutes = [
      {path:"/account/",selector:"#login-form",name:"sign-in"},
      {path:"/register/",selector:"#register-form",name:"individual registration"},
      {path:"/register/?mode=guest&code="+encodeURIComponent(TEST_FAMILY_INVITATION),selector:"#guest-form",name:"Family guest registration"},
      {path:"/account/?mode=recover",selector:"#recovery-form",name:"password recovery"}
    ];
    for (const route of authRoutes) {
      const openAuthRoute = async desktopMode => {
        const page=await openPage({
          viewport:desktopMode?{width:980,height:2122}:{width:393,height:852},
          hasTouch:true,
          deviceScaleFactor:3
        });
        await page.addInitScript(()=>{
          Object.defineProperty(screen,"width",{configurable:true,get:()=>393});
          Object.defineProperty(screen,"height",{configurable:true,get:()=>852});
          Object.defineProperty(screen,"availWidth",{configurable:true,get:()=>393});
          Object.defineProperty(screen,"availHeight",{configurable:true,get:()=>852});
          Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,get:()=>5});
        });
        await page.goto(origin+route.path);
        await waitForLanguage(page);
        if(route.path==="/register/"&&route.selector==="#register-form"){
          await page.locator("#plan-select-form").waitFor();
          await page.locator('input[name="planChoice"]').first().waitFor();
          await page.locator('label.auth-plan-choice:has(input[name="planChoice"][value="browser-smoke-essential"])').click();
          await page.locator('#plan-select-form button[type="submit"]').click();
        }
        await page.locator(route.selector).waitFor();
        await page.waitForFunction(()=>document.documentElement.dataset.authPresentationProfile==="handheld");
        const state=await page.evaluate(()=>{
          const root=document.documentElement;
          const body=document.body;
          const shell=document.querySelector(".auth-shell")||document.querySelector("main");
          const experience=document.querySelector(".auth-experience, .auth-register-layout, .auth-card")||shell;
          const heading=document.querySelector(".auth-card h1, .auth-register-heading, .auth-shell h1");
          const zoom=Number.parseFloat(getComputedStyle(body).zoom)||1;
          const viewportHeight=Number.parseFloat(getComputedStyle(root).getPropertyValue("--adaptive-viewport-height"));
          return {
            device:root.dataset.deviceClass,
            profile:root.dataset.authPresentationProfile,
            mode:root.dataset.mobileBrowserMode,
            desktopRequested:root.dataset.desktopLayoutRequested,
            width:getComputedStyle(shell).width,
            cardWidth:experience.getBoundingClientRect().width/zoom,
            headingSize:heading?heading.getBoundingClientRect().height/zoom:0,
            viewportHeight,
            documentHeight:document.documentElement.scrollHeight,
            visibleHeight:window.innerHeight,
            scrollGap:Math.max(0,document.documentElement.scrollHeight-window.innerHeight)/zoom,
            horizontalOverflow:document.documentElement.scrollWidth>window.innerWidth+2
          };
        });
        return {page,state};
      };
      const normalRoute=await openAuthRoute(false);
      const desktopRoute=await openAuthRoute(true);
      assert.equal(normalRoute.state.device,"handheld",route.name+" normal mode remains handheld");
      assert.equal(desktopRoute.state.device,"handheld",route.name+" desktop-site mode remains handheld");
      assert.equal(desktopRoute.state.mode,"handheld-stable",route.name+" keeps the handheld mode");
      assert.equal(desktopRoute.state.desktopRequested,"true",route.name+" actually uses the desktop-site viewport");
      assert.ok(Math.abs(normalRoute.state.cardWidth-desktopRoute.state.cardWidth)<2,
        route.name+" keeps the same card width in both browser modes: "+JSON.stringify({normal:normalRoute.state,desktop:desktopRoute.state}));
      assert.ok(Math.abs(normalRoute.state.headingSize-desktopRoute.state.headingSize)<1,
        route.name+" keeps the same rendered heading height in both browser modes: "+JSON.stringify({normal:normalRoute.state,desktop:desktopRoute.state}));
      assert.equal(normalRoute.state.horizontalOverflow,false,route.name+" has no horizontal overflow in normal mode");
      assert.equal(desktopRoute.state.horizontalOverflow,false,route.name+" has no horizontal overflow in desktop-site mode");
      const scrollGapDifference = Math.abs(normalRoute.state.scrollGap - desktopRoute.state.scrollGap);
      assert.ok(scrollGapDifference<=10,
        route.name+" preserves the normal phone's content height without adding a blank tail in desktop-site mode: "+
        JSON.stringify({normal:normalRoute.state,desktop:desktopRoute.state,scrollGapDifference}));
      assert.ok(desktopRoute.state.documentHeight/desktopRoute.state.visibleHeight <=
        normalRoute.state.documentHeight/normalRoute.state.visibleHeight + 0.02,
        route.name+" does not inflate the document relative to the normal physical phone viewport");
      await normalRoute.page.close();
      await desktopRoute.page.close();
    }
  }

  // Real desktop viewports keep their native scale and balanced layout.
  {
    const page = await openPage({ viewport:{width:1440,height:900} });
    await page.goto(origin + "/?centralizerAudit=1");
    await waitForLanguage(page);
    const geometry = await page.evaluate(() => ({
      mode:document.documentElement.dataset.mobileBrowserMode,
      deviceClass:document.documentElement.dataset.deviceClass,
      flow:document.documentElement.dataset.layoutFlow,
      scale:Number(document.documentElement.style.getPropertyValue("--adaptive-ui-scale")),
      bodyZoom:Number(getComputedStyle(document.body).zoom),
      viewport:document.documentElement.clientWidth,
      expansion:Number(getComputedStyle(document.querySelector(".home-page")).getPropertyValue("--home-desktop-expansion").trim()||1),
      documentWidth:document.documentElement.scrollWidth
    }));
    assert.equal(geometry.mode,"standard","A regular desktop is not mistaken for a phone requesting desktop mode");
    assert.equal(geometry.deviceClass,"computer");
    assert.equal(geometry.flow,"balanced");
    assert.equal(geometry.scale,1,"Real computers are never magnified by the phone compensation");
    assert.equal(geometry.bodyZoom,1);
    assert.equal(geometry.documentWidth<=geometry.viewport+2,true,"Desktop layout remains inside its viewport");
    assert.equal(geometry.expansion,1.05,"A 1440px desktop receives a proportional 5% presentation expansion");

    await page.close();
  }

  // A phone requesting the desktop site must keep a vertical-first composition.
  {
    const page = await openPage({
      viewport: { width: 980, height: 1800 },
      hasTouch: true,
      deviceScaleFactor: 3
    });
    await page.addInitScript(() => {
      Object.defineProperty(window.screen, "width", { configurable:true, get:() => 393 });
      Object.defineProperty(window.screen, "height", { configurable:true, get:() => 852 });
      Object.defineProperty(navigator, "userAgent", {
        configurable:true,
        get:() => "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
      });
      Object.defineProperty(navigator, "maxTouchPoints", { configurable:true, get:() => 5 });
    });
    await page.goto(origin + "/");
    await waitForLanguage(page);
    await page.waitForFunction(() => document.documentElement.dataset.layoutFlow === "vertical");
    assert.equal(await page.locator(".site-header .main-nav").count(),0,"The landing header has no duplicate navigation buttons");
    assert.equal(await page.locator(".site-header .brand").count(),1,"The landing header keeps one brand anchor");
    const headerControls=await page.evaluate(()=>{
      const brand=document.querySelector(".site-header .brand").getBoundingClientRect();
      const controls=document.querySelector(".site-header .language-switcher-host")?.getBoundingClientRect();
      return {brandRight:brand.right,controlsLeft:controls?.left,controlsRight:controls?.right,viewport:document.documentElement.clientWidth};
    });
    assert.ok(headerControls.controlsLeft>=headerControls.brandRight,"Language and theme controls remain to the right of the brand");
    assert.ok(headerControls.controlsRight<=headerControls.viewport+1,"Header controls remain inside the viewport");
    const layout = await page.evaluate(() => ({
      deviceClass:document.documentElement.dataset.deviceClass,
      browserMode:document.documentElement.dataset.mobileBrowserMode,
      flow:document.documentElement.dataset.layoutFlow,
      scale:Number(document.documentElement.style.getPropertyValue("--adaptive-ui-scale")),
      bodyZoom:Number(getComputedStyle(document.body).zoom),
      bodyBounds:document.body.getBoundingClientRect().toJSON(),
      viewportWidth:document.documentElement.clientWidth,
      documentWidth:document.documentElement.scrollWidth,
      sampleCaptionFont:parseFloat(getComputedStyle(document.querySelector(".sample-caption")).fontSize),
      heroColumns:getComputedStyle(document.querySelector(".home-hero")).gridTemplateColumns,
      productColumns:getComputedStyle(document.querySelector(".product-grid")).gridTemplateColumns,
      productShowcase:document.querySelector(".home-page")?.dataset.productShowcase,
      centralizerActive:document.querySelector(".home-page")?.dataset.centralizerActive,
      extensionStyles:[...document.querySelectorAll("link[data-centralizer-stylesheet]")].map(link=>link.dataset.centralizerStylesheet)
    }));
    assert.equal(layout.deviceClass, "handheld");
    assert.equal(layout.browserMode, "handheld-stable");
    assert.equal(layout.flow, "vertical");
    assert.ok(layout.scale > 2.4 && layout.scale < 2.6, "The phone restores its physical screen scale while keeping handheld layout");
    assert.ok(Math.abs(layout.bodyZoom - layout.scale) < .01, "Only the browser's desktop-fit reduction is compensated");
    assert.ok(Math.abs(layout.bodyBounds.width - layout.viewportWidth) < 3, "The scaled phone canvas fills the available screen width");
    assert.equal(layout.documentWidth <= layout.viewportWidth + 2, true, "Phone desktop mode has no document-level horizontal overflow");
    assert.ok(layout.sampleCaptionFont >= 11, "Small preview labels keep a readable minimum size");
    assert.equal(layout.heroColumns.trim().split(/\s+/).length, 1, "Phone desktop mode stacks the hero");
    assert.equal(layout.productColumns.trim().split(/\\s+/).length, 1, `Phone desktop mode stacks product tiles: columns=${layout.productColumns}; showcase=${layout.productShowcase}; active=${layout.centralizerActive}; styles=${layout.extensionStyles.join(",")}`);
    await page.close();
  }

  // The page-boundary gesture has no visible affordance or percentage UI.
  // A small pull or stationary hold never advances the page.
  {
    const page=await openPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:2});
    await page.goto(origin + "/");
    await waitForLanguage(page);
    await scrollToDocumentEnd(page);
    assert.equal(await page.locator(".journey-indicator:visible").count(),0,"No arrow, ring or gesture hint is visible at the page boundary");
    assert.equal(await page.locator('.journey-indicator[role="progressbar"],.journey-indicator[data-progress],.journey-indicator [role="progressbar"],.journey-indicator [data-progress]').count(),0,"The gesture has no percentage-based progress UI");

    const held=await page.evaluate(async()=>{
      const target=document.querySelector(".site-footer .footer-link")||document.querySelector(".site-footer");
      const bounds=target.getBoundingClientRect();
      const x=Math.round(bounds.left+bounds.width/2), y=Math.min(window.innerHeight-12,Math.max(window.innerHeight*0.42,bounds.top+bounds.height/2));
      const makeTouch=clientY=>new Touch({identifier:51,target,clientX:x,clientY,screenX:x,screenY:clientY,pageX:x+window.scrollX,pageY:clientY+window.scrollY});
      const start=makeTouch(y);
      target.dispatchEvent(new TouchEvent("touchstart",{touches:[start],changedTouches:[start],bubbles:true,cancelable:true}));
      const move=makeTouch(y-2);
      target.dispatchEvent(new TouchEvent("touchmove",{touches:[move],changedTouches:[move],bubbles:true,cancelable:true}));
      const indicator=document.querySelector(".journey-indicator");
      const visibleAfterMovement=Boolean(indicator&&getComputedStyle(indicator).display!=="none"&&indicator.getBoundingClientRect().width>0);
      await new Promise(resolve=>setTimeout(resolve,2250));
      const hasProgressState=Boolean(indicator?.hasAttribute("data-progress"));
      const end=makeTouch(y-2);
      target.dispatchEvent(new TouchEvent("touchend",{touches:[],changedTouches:[end],bubbles:true,cancelable:true}));
      await new Promise(resolve=>setTimeout(resolve,260));
      const releasedIndicator=document.querySelector(".journey-indicator");
      const visibleAfterRelease=Boolean(releasedIndicator&&getComputedStyle(releasedIndicator).display!=="none"&&releasedIndicator.getBoundingClientRect().width>0);
      return {path:location.pathname,hasProgressState,visibleAfterMovement,visibleAfterRelease};
    });
    assert.equal(held.path,"/","Holding a finger still never advances to the next page");
    assert.equal(held.visibleAfterMovement,false,"The boundary indicator stays visually hidden during a small upward movement");
    assert.equal(held.visibleAfterRelease,false,"Releasing an incomplete pull does not reveal the hidden indicator");
    assert.equal(held.hasProgressState,false,"A small incomplete pull does not create a progress state");

    async function swipeUpToNextPage(expectedPath){
      const navigation=page.waitForURL("**"+expectedPath,{timeout:9000,waitUntil:"commit"});
      const evaluation=page.evaluate(async()=>{
        const target=document.querySelector("footer a.footer-link")||document.querySelector("footer, .site-footer")||document.body;
        const bounds=target.getBoundingClientRect();
        const x=Math.round(bounds.left+bounds.width/2), startY=Math.min(window.innerHeight-12,Math.max(window.innerHeight*0.42,bounds.top+bounds.height/2)), distance=220, steps=50;
        const makeTouch=clientY=>new Touch({identifier:52,target,clientX:x,clientY,screenX:x,screenY:clientY,pageX:x+window.scrollX,pageY:clientY+window.scrollY});
        const send=(type,clientY)=>{
          const touch=makeTouch(clientY);
          target.dispatchEvent(new TouchEvent(type,{touches:type==="touchend"?[]:[touch],changedTouches:[touch],bubbles:true,cancelable:true}));
        };
        send("touchstart",startY);
        for(let step=1;step<=steps;step++){
          send("touchmove",startY-distance*step/steps);
          await new Promise(resolve=>setTimeout(resolve,40));
        }
        send("touchend",startY-distance);
      }).catch(error=>{
        if(/execution context was destroyed|frame was detached|navigation/i.test(error.message))return "navigated";
        throw error;
      });
      await Promise.race([evaluation,navigation]);
    }

    async function reachBottomAndSwipe(expectedPath){
      await scrollToDocumentEnd(page);
      const started=Date.now();
      await swipeUpToNextPage(expectedPath);
      await page.waitForURL("**"+expectedPath,{timeout:9000,waitUntil:"commit"});
      assert.ok(Date.now()-started>=250,"An upward gesture must show a deliberate transition rather than navigating on its first movement");
      assert.ok(Date.now()-started<4000,"A completed gesture does not wait for an additional pull");
      try {
        await page.waitForFunction(()=>document.documentElement.dataset.pageJourneyArrival==="true");
      } catch (error) {
        const diagnostic = await page.evaluate(() => ({
          path: location.pathname,
          arrival: document.documentElement.dataset.pageJourneyArrival || null,
          journeyReady: document.documentElement.dataset.pageJourneyReady || null,
          moduleReady: window.__southstabrJourneyModuleReady === true,
          earlyReady: window.__southstabrEarlyJourneyReady === true,
          handoff: sessionStorage.getItem("southstabr.public-page-journey.v2"),
          journeyModule: performance.getEntriesByType("resource")
            .filter(entry => entry.name.includes("public-page-journey.mjs"))
            .map(entry => ({ name: entry.name, duration: Math.round(entry.duration), transferSize: entry.transferSize })),
          pageErrors: page.runtimeDiagnostics.filter(entry => entry.type === "pageerror").slice(-8)
        })).catch(e => ({ diagnosticError: e.message }));
        console.error("PUBLIC PAGE JOURNEY ARRIVAL DIAGNOSTIC", JSON.stringify(diagnostic));
        throw error;
      }
      await page.waitForFunction(()=>getComputedStyle(document.querySelector("body.home-page>main, body.legal-page>main, body.access-page>.access-shell")).animationName==="southstabr-folio-arrival");
      // The published entrance animation is 760 ms; wait past its CSS duration
      // before measuring the next page's scroll geometry.
      await page.waitForTimeout(800);
    }

    await reachBottomAndSwipe("/privacy/");
    assert.equal(await page.locator(".legal-page").getAttribute("data-legal-document"),"privacy");
    await reachBottomAndSwipe("/terms/");
    assert.equal(await page.locator(".legal-page").getAttribute("data-legal-document"),"terms");
    await reachBottomAndSwipe("/register/");
    await page.waitForURL(url => url.pathname === "/account/" && url.searchParams.get("mode") === "register", { timeout: 9000, waitUntil: "commit" });
    await page.locator("#plan-select-form").waitFor();
    assert.equal(await page.locator("#auth-app").count(),1,"The final gesture opens the canonical account-creation form");
    assert.equal(await page.locator(".journey-indicator").count(),0,"Registration has no gesture indicator");
    assert.equal(await page.locator('script[src*="public-page-journey.mjs"]').count(),0,"Registration does not load the gesture module");
    assert.equal(await page.locator('[data-journey-continue],.journey-next-link,.journey-actions').count(),0,"Registration has no continuation control");

    // Back/Forward from the final destination must restore each previous page.
    for (const [direction, expectedPath, selector] of [
      ["back", "/terms/", "body.legal-page>main"],
      ["back", "/privacy/", "body.legal-page>main"],
      ["back", "/", "body.home-page>main"],
      ["forward", "/privacy/", "body.legal-page>main"],
      ["forward", "/terms/", "body.legal-page>main"],
      ["forward", "/account/?mode=register", "body.access-page>.access-shell"]
    ]) {
      if (direction === "back") await page.goBack();
      else await page.goForward();
      await page.waitForURL("**"+expectedPath,{timeout:9000,waitUntil:"commit"});
      await page.waitForFunction(() => document.documentElement.dataset.pageJourneyArrival === "true",null,{timeout:4000});
      await page.waitForFunction(target => {
        const element=document.querySelector(target);
        return Boolean(element && getComputedStyle(element).opacity === "1");
      },selector,{timeout:4000});
    }
    await page.close();
  }

  // A missing or unavailable destination restores the current page with its entrance animation.
  {
    const page=await openPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:2});
    let unavailableDestinationRequested=false;
    await page.route("**/privacy/",async route=>{
      unavailableDestinationRequested=true;
      await route.fulfill({status:503,contentType:"text/html",body:"Unavailable"});
      await page.evaluate(()=>{document.documentElement.dataset.testPreflightCompleted="true";}).catch(()=>{});
    });
    await page.goto(origin + "/");
    await waitForLanguage(page);
    await scrollToDocumentEnd(page);
    await page.evaluate(async()=>{
      const target=document.querySelector("footer a.footer-link")||document.querySelector("footer, .site-footer");
      const bounds=target.getBoundingClientRect();
      const x=Math.round(bounds.left+bounds.width/2);
      const y=Math.min(window.innerHeight-12,Math.max(window.innerHeight*0.42,bounds.top+bounds.height/2));
      const touch=clientY=>new Touch({identifier:79,target,clientX:x,clientY,screenX:x,screenY:clientY,pageX:x+window.scrollX,pageY:clientY+window.scrollY});
      const send=(type,clientY)=>{
        const item=touch(clientY);
        target.dispatchEvent(new TouchEvent(type,{touches:type==="touchend"?[]:[item],changedTouches:[item],bubbles:true,cancelable:true}));
      };
      send("touchstart",y);
      for(let step=1;step<=55;step++){
        send("touchmove",y-270*step/55);
        await new Promise(resolve=>setTimeout(resolve,40));
      }
      send("touchend",y-270);
    });
    await page.waitForFunction(()=>document.documentElement.dataset.testPreflightCompleted==="true",null,{timeout:5000});
    await page.waitForFunction(()=>!document.body.hasAttribute("aria-busy"),null,{timeout:3000});
    assert.equal(unavailableDestinationRequested,true,"The unavailable destination preflight is intercepted by the test");
    assert.equal(new URL(page.url()).pathname,"/","A failed preflight leaves the visitor on the current page");
    assert.equal(await page.locator("body").evaluate(element=>element.hasAttribute("aria-busy")),false,"Failed preflight clears the busy state");
    assert.equal(await page.locator("html").getAttribute("data-page-journey-leaving"),null,"Failed preflight does not leave the current page in its departing state");
    await page.waitForFunction(()=>{
      const main=document.querySelector("body.home-page>main");
      return main&&getComputedStyle(main).opacity==="1";
    },null,{timeout:3000});
    assert.equal(await page.locator("body.home-page>main").isVisible(),true,"Failed navigation restores visible homepage content");
    assert.equal(await page.locator("body").evaluate(element=>element.hasAttribute("aria-busy")),false,"Failed navigation clears the busy state");
    assert.equal(await page.locator(".journey-indicator").isVisible(),false,"A failed navigation keeps the visual indicator hidden");
    assert.equal(await page.locator(".journey-indicator").isVisible(),false,"A failed navigation leaves the gesture affordance hidden");
    await page.close();
  }

  // Registration is the end of the public reading sequence and never contains the gesture itself.
  {
    const page=await openPage({viewport:{width:390,height:844},hasTouch:true});
    await page.goto(origin + "/register/");
    await waitForLanguage(page);
    assert.equal(await page.locator(".journey-indicator").count(),0);
    assert.equal(await page.locator('script[src*="public-page-journey.mjs"]').count(),0);
    assert.equal(await page.locator('link[href*="public-page-journey.css"]').count(),1,"Registration only loads the incoming-page transition stylesheet");
    await page.close();
  }


  // The sign-in form validates credentials and continues into an authenticated session.
  {
    const page = await openPage();
    await page.goto(origin + "/account/");
    await waitForLanguage(page);
    await page.locator("#auth-username").fill("ab");
    await page.locator("#auth-password").fill("");
    await page.locator("#login-form button[type=submit]").click();
    assert.equal(await page.locator("#auth-username").getAttribute("aria-invalid"), "true");
    assert.equal(await page.locator("#auth-password").getAttribute("aria-invalid"), "true");
    assert.match(await page.locator("#login-form [data-message]").textContent(), /username/i);
    await page.locator("#auth-username").fill("browser-smoke");
    await page.locator("#auth-password").fill("browser-smoke-password");
    await page.locator("#login-form button[type=submit]").click();
    try {
      await page.waitForURL("**/dashboard/",{waitUntil:"domcontentloaded"});
    } catch(error) {
      const diagnostic={
        url:page.url(),
        requests:page.runtimeDiagnostics,
        message:await page.locator("#signin-message").textContent().catch(()=>null),
        body:await page.locator("body").innerText().then(value=>value.slice(0,1200)).catch(()=>null)
      };
      console.log("SOUTHSTAR_LOGIN_SMOKE_DIAGNOSTIC",JSON.stringify(diagnostic));
      throw error;
    }
    await page.locator("#account-state").waitFor();
    assert.equal(new URL(page.url()).pathname, "/dashboard/");
    await page.close();
  }

  // A valid session redirects guarded account entry points; the public homepage remains readable.
  for (const path of ["/account/", "/register/"]) {
    const page = await openPage({ authenticated: true });
    await page.goto(origin + path);
    await page.waitForURL("**/dashboard/",{waitUntil:"domcontentloaded"});
    await page.locator("#account-state").waitFor();
    assert.equal(new URL(page.url()).pathname, "/dashboard/");
    await page.close();
  }

  // Signed-in settings use the same browser cookie and never depend on the account database.
  {
    const page = await openPage({ authenticated: true });
    await page.addInitScript(() => {
      localStorage.setItem("southstar.language.preference.v1", JSON.stringify({locale:"es-AR",source:"manual"}));
      localStorage.setItem("southstar.theme.preference.v1", "dark");
      localStorage.setItem("southstar.theme.preference.source.v1", "manual");
    });
    await page.goto(origin + "/dashboard/");
    await waitForLanguage(page);
    await page.locator("#account-state").filter({hasText:"ACCOUNT CONNECTED"}).waitFor();
    const migrated=await page.evaluate(()=>{
      const prefix="__Host-southstar.preferences.v2=";
      const item=document.cookie.split(";").map(value=>value.trim()).find(value=>value.startsWith(prefix));
      return {
        preferences:item?JSON.parse(decodeURIComponent(item.slice(prefix.length))):null,
        oldLanguage:localStorage.getItem("southstar.language.preference.v1"),
        oldTheme:localStorage.getItem("southstar.theme.preference.v1")
      };
    });
    assert.equal(migrated.preferences?.language,"es-AR","Legacy language settings migrate into the shared cookie");
    assert.equal(migrated.preferences?.theme,"dark","Legacy theme settings migrate into the shared cookie");
    assert.equal(migrated.oldLanguage,null,"The old language mirror is removed after migration");
    assert.equal(migrated.oldTheme,null,"The old theme mirror is removed after migration");
    assert.deepEqual(page.preferenceCalls,[],"Dashboard never reads account preference endpoints");

    await page.locator(".language-switcher-host").evaluate(element => {
      element.shadowRoot.querySelector(".language-trigger").click();
      element.shadowRoot.querySelector('[data-language="pt-BR"]').click();
    });
    await page.waitForFunction(() =>
      document.documentElement.lang === "pt-BR" &&
      document.documentElement.dataset.languageTransition === undefined &&
      !document.querySelector("#language-transition-layer") &&
      document.querySelector("#language-result-toast")?.dataset.state === "visible"
    );
    await page.locator(".language-switcher-host").evaluate(element => element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light" && document.documentElement.dataset.themeTransition === undefined);
    const saved=await page.evaluate(()=>{
      const prefix="__Host-southstar.preferences.v2=";
      const item=document.cookie.split(";").map(value=>value.trim()).find(value=>value.startsWith(prefix));
      return item?JSON.parse(decodeURIComponent(item.slice(prefix.length))):null;
    });
    assert.equal(saved?.language,"pt-BR","Language changes update the browser cookie");
    assert.equal(saved?.theme,"light","Theme changes update the same browser cookie");
    assert.deepEqual(page.preferenceCalls,[],"Changing language or theme does not write account preferences");
    await page.goto(origin + "/");
    await waitForLanguage(page);
    assert.equal(await page.locator("html").getAttribute("lang"),"pt-BR","The homepage reads the dashboard language choice");
    assert.equal(await page.locator("html").getAttribute("data-theme"),"light","The homepage reads the dashboard theme choice");
    await page.close();
  }

  // The homepage stays public on history traversal and refreshes its contextual actions.
  {
    const page = await openPage();
    await page.goto(origin + "/");
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unauthenticated");
    await page.goto(origin + "/terms/");
    page.setMockSession(true);
    await page.goBack();
    await page.waitForURL("**/");
    await page.evaluate(() => {
      const channel = new BroadcastChannel("southstar-auth");
      channel.postMessage({type:"session-changed"});
      channel.close();
    });
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "authenticated");
    assert.equal(new URL(page.url()).pathname,"/","History navigation does not eject an authenticated reader from the public homepage");
    page.setMockSession(false);
    await page.evaluate(() => {
      const channel = new BroadcastChannel("southstar-auth");
      channel.postMessage({type:"session-changed"});
      channel.close();
    });
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unauthenticated");
    await page.goForward();
    await page.waitForURL("**/terms/");
    await page.close();
  }
  {
    const page = await openPage();
    await page.goto(origin + "/");
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unauthenticated");
    page.setMockSession(true);
    await page.evaluate(() => {
      window.dispatchEvent(new Event("southstar:auth-change"));
      window.location.hash = "removed-section";
    });
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "authenticated");
    assert.equal(new URL(page.url()).pathname,"/","Changing a fragment never triggers an authentication redirect from the public homepage");
    await page.close();
  }

  // Payment callbacks are technical exceptions and must not be redirected by the public-route guard.
  {
    const page = await openPage();
    await page.goto(origin + "/account/?payment=pending");
    await waitForLanguage(page);
    await page.locator("#payment-title").waitFor();
    assert.equal(new URL(page.url()).pathname, "/account/", "Legacy payment callbacks stay in the unified account experience");
    assert.equal(new URL(page.url()).searchParams.get("payment"), "pending");
    await page.close();
  }

  // The preference cookie applies the selected theme in the document head before CSS paints.
  {
    const page = await openPage({ authenticated:true });
    await page.context().addCookies([{
      name:"__Host-southstar.preferences.v2",
      value:encodeURIComponent(JSON.stringify({v:2,language:"en-CA",theme:"dark"})),
      url:origin + "/",

      expires:1893456000,
      httpOnly:false,
      secure:true,
      sameSite:"Lax"
    }]);
    await page.addInitScript(() => {
      window.__themePaintHistory=[];
      const observer=new MutationObserver(() => {
        const value=document.documentElement.dataset.theme;
        if(value)window.__themePaintHistory.push(value);
      });
      document.addEventListener("readystatechange",()=>{
        if(document.readyState==="interactive"&&!observer.__started){
          window.__themePaintHistory.push(document.documentElement.dataset.theme);
          observer.__started=true;
          observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
        }
      });
    });
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({hasText:"ACCOUNT CONNECTED"}).waitFor();
    const paint=await page.evaluate(()=>({
      first:window.__themePaintHistory[0],
      history:window.__themePaintHistory,
      theme:document.documentElement.dataset.theme,
      pending:document.documentElement.hasAttribute("data-theme-pending")
    }));
    assert.equal(paint.first,"dark","The cookie theme is applied before the first stylesheet paint");
    assert.equal(paint.history.every(value=>value==="dark"),true,"The dashboard never flashes away from the cookie theme");
    assert.equal(paint.theme,"dark");
    assert.equal(paint.pending,false,"The dashboard does not wait for an account preference lookup");
    assert.equal(page.preferenceCalls.length,0,"The dashboard makes no preference API requests");
    assert.equal(page.identityCalls.filter(call=>call.method==="GET").length,1,"Only the account identity is fetched");
    await page.close();
  }

  // Legal documents expose the shared language and theme controls in their compact header.
  for (const [path, expectedHeading, expectedTitle] of [
    ["/terms/","Termos de Serviço.","Termos de Serviço | Southstabr"],
    ["/privacy/","Aviso de Privacidade.","Aviso de Privacidade | Southstabr"]
  ]) {
    const page = await openPage();
    const browserErrors = [];
    page.on("pageerror", error => browserErrors.push("uncaught: " + error.message));
    page.on("console", message => {
      const location = message.location();
      if (message.type() === "error" && (!location.url || location.url.startsWith(origin))) {
        browserErrors.push("console: " + message.text());
      }
    });
    await page.goto(origin + path);
    await waitForLanguage(page);
    await page.waitForFunction(() => document.body.dataset.legalCentralizer === "ready");
    const selector = page.locator(".language-switcher-host");
    assert.equal(await selector.count(), 1, path);
    assert.equal(await selector.evaluate(element => element.classList.contains("is-legal")), true);
    assert.equal(await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").textContent.includes("English (Canada)")), true);
    const headerBounds=await selector.evaluate(element=>{
      const rect=element.getBoundingClientRect(),parent=element.parentElement;
      const header=parent.getBoundingClientRect(),style=getComputedStyle(parent);
      const innerRight=header.right-parseFloat(style.paddingRight||"0");
      return {right:rect.right,innerRight};
    });
    assert.equal(headerBounds.right>=headerBounds.innerRight-8,true,"Legal preference controls remain at the top-right edge inside the header padding");
    assert.equal(await page.locator(".legal-sidebar").count(),0,"Legal pages do not render the retired contents rail");
    assert.equal(await page.locator(".legal-index").count(),0,"Legal documents do not render the removed reading guide");
    assert.equal(await page.locator(".legal-content").getAttribute("aria-label"),path==="/terms/"?"Terms of Service":"Privacy notice","The legal content has a valid accessible label");
    assert.equal(await page.locator(".legal-layout").evaluate(element=>getComputedStyle(element).display),"block","Legal documents keep a single editorial reading column");
    assert.equal(await page.locator(".legal-intro").evaluate(element=>getComputedStyle(element).display),"block","Document introduction stays in the normal reading flow");
    assert.equal(await page.locator(".legal-intro .lede").count(),1,"The introduction uses exactly one complete paragraph");
    assert.equal(await page.locator(".legal-intro .legal-note").count(),0,"The introduction has no detached note or artificial indentation");
    assert.equal(await page.locator(".legal-intro .legal-meta").count(),0,"Document revision details are included in the introductory paragraph");
    await page.waitForFunction(() => document.documentElement.dataset.southstabrRevealing !== "true", null, { timeout: 2500 });
    const titleRhythm=await page.evaluate(()=>{
      const masthead=document.querySelector(".legal-page .sitebar").getBoundingClientRect();
      const mainTitle=document.querySelector(".legal-intro h1").getBoundingClientRect();
      const lede=document.querySelector(".legal-intro .lede").getBoundingClientRect();
      const sections=[...document.querySelectorAll(".legal-content>section")];
      return {
        headerToTitle:mainTitle.top-masthead.bottom,
        introToFirstChapter:sections[0].querySelector("h2").getBoundingClientRect().top-lede.bottom,
        nextChapter:sections[1].querySelector("h2").getBoundingClientRect().top-sections[0].getBoundingClientRect().bottom,
        sectionMarginTop:getComputedStyle(sections[1]).marginTop,
        sectionPaddingTop:getComputedStyle(sections[1]).paddingTop,
        headingMarginTop:getComputedStyle(sections[1].querySelector("h2")).marginTop,
        firstSectionMarginBottom:getComputedStyle(sections[0]).marginBottom,
        firstSectionLastChildMarginBottom:getComputedStyle(sections[0].lastElementChild).marginBottom,
        titleBottomMargin:getComputedStyle(sections[0].querySelector("h2")).marginBottom
      };
    });
    assert.ok(titleRhythm.headerToTitle<=32,"The main title sits close to the header");
    assert.ok(titleRhythm.introToFirstChapter<=40,"The first chapter follows the introduction without a large blank gap");
    assert.ok(titleRhythm.nextChapter<=32,"Later chapter titles keep a compact, consistent top gap (observed "+JSON.stringify(titleRhythm)+")");
    assert.equal(titleRhythm.titleBottomMargin,"15px","The space beneath chapter titles remains unchanged");

    const noteLayout=await page.locator(".legal-note").evaluateAll(nodes=>nodes.map(node=>{
      const rect=node.getBoundingClientRect(),parent=node.parentElement.getBoundingClientRect(),style=getComputedStyle(node);
      return {ratio:rect.width/Math.max(1,parent.width),rightGap:Math.abs(parent.right-rect.right),leftRatio:(rect.left-parent.left)/Math.max(1,parent.width),background:style.backgroundColor,border:style.borderTopWidth,radius:parseFloat(style.borderTopLeftRadius),padding:style.padding,shadow:style.boxShadow};
    }));
    assert.equal(noteLayout.length,1,"Each legal page keeps its single contextual note paragraph in the document body, not the introduction");
    for(const note of noteLayout){
      assert.ok(note.ratio>=.5&&note.ratio<=1,"Desktop note paragraphs use the normal reading measure");
      assert.ok(note.leftRatio<=.02,"Note paragraphs begin at the normal left text edge");
      assert.equal(note.background,"rgba(0, 0, 0, 0)","Notes have no card background");
      assert.equal(note.border,"0px","Notes have no box border");
      assert.equal(note.radius,0,"Notes have no rounded card corners");
      assert.equal(note.padding,"0px","Notes remain plain text without inner card padding");
      assert.equal(note.shadow,"none","Notes have no card shadow");
    }

    const expectedSections=5,expectedSubheadings=path==="/privacy/"?11:8,expectedLists=path==="/privacy/"?4:1,expectedItems=path==="/privacy/"?22:5;
    assert.equal(await page.locator(".legal-content > section").count(),expectedSections,"Legal documents use five main chapters");
    assert.equal(await page.locator(".legal-content .legal-subheading").count(),expectedSubheadings,"Legal chapters expose their lettered subtopics");
    assert.equal(await page.locator(".legal-content ul").count(),0,"Legal lists never use bullet markers");
    assert.equal(await page.locator('.legal-content ol[type="a"]').count(),expectedLists,"Legal lists use alphabetic markers");
    assert.equal(await page.locator('.legal-content ol[type="a"] > li').count(),expectedItems,"Every list item remains present");
    assert.equal(await page.locator('.legal-content ol[type="I"]').count(),1,"Official legal references use a Roman-numeral list");
    assert.equal(await page.locator('.legal-content ol[type="I"] > li').count(),3,"Every official legal source remains directly linked");
    const hierarchy=await page.locator(".legal-content").evaluate(root=>({main:parseFloat(getComputedStyle(root.querySelector(":scope > section > h2")).fontSize),sub:parseFloat(getComputedStyle(root.querySelector(".legal-subheading")).fontSize)}));
    assert.ok(hierarchy.sub<hierarchy.main,"Subtopics are visually quieter than main chapters");
    const ptFirstSection=path==="/privacy/"?"Informações e utilização":"Contas e utilização dos serviços";
    const esFirstSection=path==="/privacy/"?"Información y uso":"Cuentas y uso de los servicios";
    const ptFirstSubheading=path==="/privacy/"?"A. Quem opera o serviço":"A. Acordo e contas";
    const esFirstSubheading=path==="/privacy/"?"A. Quién opera el servicio":"A. Acuerdo y cuentas";
    
    await selector.evaluate(element => element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark" && document.documentElement.dataset.themeTransition === undefined);
    const secondaryColor=await page.locator(".legal-content p").first().evaluate(element=>getComputedStyle(element).color);
    const secondaryChannels=secondaryColor.match(/\d+/g)?.map(Number)||[];
    assert.equal(
      secondaryChannels.length===3&&secondaryChannels.every(value=>value>=160)&&(secondaryChannels.reduce((sum,value)=>sum+value,0)/3)>=170,
      true,
      "Legal secondary text is light enough in dark mode"
    );
    await selector.evaluate(element => element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light" && document.documentElement.dataset.themeTransition === undefined);
    await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").click());
    await selector.evaluate(element => element.shadowRoot.querySelector('[data-language="pt-BR"]').click());
    await page.waitForFunction(() => document.documentElement.lang === "pt-BR");
    await page.waitForFunction(expected => document.querySelector("h1")?.textContent.trim() === expected, expectedHeading);
    await page.waitForFunction(expected => document.title === expected, expectedTitle);
    await page.waitForFunction(() => document.documentElement.dataset.languageTransition === undefined);
    await page.waitForFunction(expected => document.querySelector(".legal-content > section > h2")?.textContent.trim() === expected, ptFirstSection);
    await page.waitForFunction(expected => document.querySelector(".legal-subheading")?.textContent.trim() === expected, ptFirstSubheading);
    const sourceLead = path === "/terms/"
      ? "A clear explanation of how Southstabr accounts, products, memberships, payments and service rules work. Read the agreement before creating an account or purchasing a plan. Plans and features reflect the current service. Mandatory consumer rights under Brazilian law remain in force. This document is part of the second legal revision group and was last updated on 1 January 2027."
      : "A practical explanation of the information Southstabr processes, why it is used, where it is stored, which providers are involved and the privacy rights available to you under Brazilian law. This notice describes current data handling and identifies information the operator still needs to disclose. This document is part of the third legal revision group and was last updated on 1 January 2027.";
    const revisionPattern = path === "/terms/" ? /segundo grupo de revisão jurídica/i : /terceiro grupo de revisão jurídica/i;
    const spanishRevisionPattern = path === "/terms/" ? /segundo grupo de revisión legal/i : /tercer grupo de revisión legal/i;
    const portugueseIntro = await page.locator(".lede").textContent();
    assert.notEqual(portugueseIntro,sourceLead,"Legal body copy follows the selected locale");
    assert.match(portugueseIntro,revisionPattern,"The full Portuguese introduction retains the current revision group");
    assert.match(portugueseIntro,/1º de janeiro de 2027/,"The full Portuguese introduction retains the update date");
    await selector.evaluate(element => element.shadowRoot.querySelector(".trigger").click());
    await selector.evaluate(element => element.shadowRoot.querySelector('[data-language="es-AR"]').click());
    await page.waitForFunction(() => document.documentElement.lang === "es-AR");
    await page.waitForFunction(() => document.documentElement.dataset.languageTransition === undefined);
    await page.waitForFunction(expected => document.querySelector("h1")?.textContent.trim() === expected, path==="/privacy/"?"Aviso de Privacidad.":"Términos del Servicio.");
    await page.waitForFunction(expected => document.querySelector(".legal-content > section > h2")?.textContent.trim() === expected, esFirstSection);
    await page.waitForFunction(expected => document.querySelector(".legal-subheading")?.textContent.trim() === expected, esFirstSubheading);
    await page.waitForFunction(expected => document.title === expected, expectedTitle.replace("Termos de Serviço","Términos del Servicio").replace("Aviso de Privacidade","Aviso de Privacidad"));
    const spanishIntro = await page.locator(".lede").textContent();
    assert.notEqual(spanishIntro,sourceLead,"Legal body copy updates when the locale changes again");
    assert.match(spanishIntro,spanishRevisionPattern,"The full Spanish introduction retains the current revision group");
    assert.match(spanishIntro,/1 de enero de 2027/,"The full Spanish introduction retains the update date");
    assert.deepEqual(page.preferenceCalls,[],"Legal pages read the shared cookie and never call retired account preference endpoints");

    const crossDocumentLink=path==="/terms/"?"/privacy/":"/terms/";
    assert.equal(await page.locator("footer a[href='"+crossDocumentLink+"']:not(.journey-next-link)").count(),1,"The institutional link to the other legal document remains available in the footer");
    await page.setViewportSize({width:390,height:780});
    await page.waitForFunction(() => document.body.dataset.legalExtensions === "");
    const mobileTitleRhythm=await page.evaluate(()=>{
      const masthead=document.querySelector(".legal-page .sitebar").getBoundingClientRect();
      const mainTitle=document.querySelector(".legal-intro h1").getBoundingClientRect();
      const lede=document.querySelector(".legal-intro .lede").getBoundingClientRect();
      const sections=[...document.querySelectorAll(".legal-content>section")];
      return {
        headerToTitle:mainTitle.top-masthead.bottom,
        introToFirstChapter:sections[0].querySelector("h2").getBoundingClientRect().top-lede.bottom,
        nextChapter:sections[1].querySelector("h2").getBoundingClientRect().top-sections[0].getBoundingClientRect().bottom
      };
    });
    assert.ok(mobileTitleRhythm.headerToTitle<=22,"The mobile main title sits just below the masthead");
    assert.ok(mobileTitleRhythm.introToFirstChapter<=34,"The mobile first chapter has no oversized intro gap");
    assert.ok(mobileTitleRhythm.nextChapter<=24,"Mobile chapter titles keep compact spacing");
    const mobileCallouts=await page.locator(".legal-note").evaluateAll(nodes=>nodes.map(node=>({width:node.getBoundingClientRect().width,parentWidth:node.parentElement.getBoundingClientRect().width})));
    for(const note of mobileCallouts)assert.ok(note.width/note.parentWidth>=.9,"Mobile callouts expand to a readable full-width layout");

    await page.waitForFunction(() => !document.querySelector('link[data-legal-extension="A1"]'));
    assert.equal(await page.locator(".legal-sidebar").count(),0,"Mobile legal pages do not render the retired contents rail");
    assert.equal(await page.locator(".legal-index").count(),0,"The removed reading guide is not replaced on mobile");
    assert.equal(await page.locator(".legal-layout").evaluate(element=>getComputedStyle(element).display),"block","Mobile legal documents keep the single-column layout");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,"Mobile legal document has no horizontal overflow");
    assert.deepEqual(browserErrors, [], path + " produced first-party browser errors: " + browserErrors.join(" | "));
    await page.close();
  }
  {
    const page = await openPage();
    await page.goto(origin + "/renewal/");
    await waitForLanguage(page);
    assert.equal(await page.locator(".language-switcher-host").count(), 0, "Renewal is not an authorised language-switcher environment");
    assert.deepEqual(page.preferenceCalls,[],"Renewal never reads or writes account theme and language preferences");
    await page.close();
  }
  // Independent products must not inherit Southstabr Core preference controls at their own root URL.
  for (const productName of ["MONETA","Personal Dictionary"]) {
    const page=await openPage();
    await page.addInitScript(name=>{
      const original=Document.prototype.querySelector;
      Document.prototype.querySelector=function(selector){
        if(selector==='meta[name="application-name"]')return {content:name};
        return original.call(this,selector);
      };
    },productName);
    await page.goto(origin + "/");
    await waitForLanguage(page);
    assert.equal(await page.locator(".language-switcher-host").count(),0,productName+" does not expose Core-level theme or language controls");
    assert.deepEqual(page.preferenceCalls,[],productName+" does not access account-level preference endpoints");
    await page.close();
  }


  // Display preferences belong to the browser and survive sign-out without affecting product-local data.
  {
    const page = await openPage({ authenticated: true });
    await page.context().addCookies([{
      name:"__Host-southstar.preferences.v2",
      value:encodeURIComponent(JSON.stringify({v:2,language:"es-AR",theme:"dark"})),
      url:origin + "/",

      expires:1893456000,
      httpOnly:false,
      secure:true,
      sameSite:"Lax"
    }]);
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({ hasText: "ACCOUNT CONNECTED" }).waitFor();
    await page.evaluate(() => {
      localStorage.setItem("personal-dictionary.library.v2","preserve-dictionary");
      localStorage.setItem("moneta.profile-index.v2","preserve-finance");
    });
    await page.locator("#dashboard-signout").click();
    await page.waitForURL("**/",{waitUntil:"commit"});
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unauthenticated");
    await waitForLanguage(page);
    assert.equal(new URL(page.url()).pathname, "/");
    const afterSignOut=await page.evaluate(()=>{
      const prefix="__Host-southstar.preferences.v2=";
      const item=document.cookie.split(";").map(value=>value.trim()).find(value=>value.startsWith(prefix));
      return {
        preferences:item?JSON.parse(decodeURIComponent(item.slice(prefix.length))):null,
        locale:document.documentElement.lang,
        theme:document.documentElement.dataset.theme,
        oldLanguage:localStorage.getItem("southstar.language.preference.v1"),
        oldTheme:localStorage.getItem("southstar.theme.preference.v1"),
        oldOwner:localStorage.getItem("southstar.account.preference-owner.v1"),
        dictionary:localStorage.getItem("personal-dictionary.library.v2"),
        finance:localStorage.getItem("moneta.profile-index.v2")
      };
    });
    assert.equal(afterSignOut.preferences?.language,"es-AR","Sign-out does not clear the browser language cookie");
    assert.equal(afterSignOut.preferences?.theme,"dark","Sign-out does not clear the browser theme cookie");
    assert.equal(afterSignOut.locale,"es-AR","The homepage retains the selected language after sign-out");
    assert.equal(afterSignOut.theme,"dark","The homepage retains the selected theme after sign-out");
    assert.equal(afterSignOut.oldLanguage,null,"Legacy language storage is not retained");
    assert.equal(afterSignOut.oldTheme,null,"Legacy theme storage is not retained");
    assert.equal(afterSignOut.oldOwner,null,"Account-specific preference ownership markers are removed");
    assert.equal(afterSignOut.dictionary,"preserve-dictionary","Sign-out does not destroy local dictionary content");
    assert.equal(afterSignOut.finance,"preserve-finance","Sign-out does not destroy local financial content");
    assert.equal(page.preferenceCalls.length,0,"Sign-out does not read or write account preference endpoints");
    await page.close();
  }
  {
    const page = await openPage({ authenticated: true, logoutStatus: 503 });
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({ hasText: "ACCOUNT CONNECTED" }).waitFor();
    await page.locator("#dashboard-signout").click();
    await page.locator("#account-state").filter({ hasText: "SIGN OUT FAILED" }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/dashboard/");
    assert.equal(await page.locator("#dashboard-signout").isEnabled(), true);
    await page.close();
  }

  // The existing landing and authenticated dashboard headers remain within compact viewports.
  {
    const page = await openPage();
    await page.goto(origin + "/");
    await waitForLanguage(page);
    for (const width of [1440, 1280, 1152, 1024, 960, 768, 691, 430, 390, 360, 320]) {
      await page.setViewportSize({ width, height: width < 500 ? 740 : 900 });
      const dimensions = await page.evaluate(() => {
        const preview=document.querySelector(".preview-wrap");
        const directory=document.querySelector(".home-products");
        const previewVisible=Boolean(preview&&!preview.hidden&&getComputedStyle(preview).display!=="none");
        const directoryVisible=Boolean(directory&&!directory.hidden&&getComputedStyle(directory).display!=="none");
        const selected=previewVisible?"preview":directoryVisible?"directory":"none";
        const active=selected==="preview"?preview:selected==="directory"?directory:null;
        return {
          scrollWidth:document.documentElement.scrollWidth,
          viewportWidth:window.innerWidth,
          selected,
          showcaseWidth:active?.getBoundingClientRect().width||0
        };
      });
      assert.equal(dimensions.scrollWidth <= dimensions.viewportWidth + 1, true, "Landing horizontal overflow at " + width + "px");
      assert.notEqual(dimensions.selected,"none", "A product showcase remains visible at " + width + "px");
      if (width <= 768) assert.equal(dimensions.showcaseWidth >= dimensions.viewportWidth * .88, true, "The selected product showcase should use the available mobile width at " + width + "px");
    }
    await page.close();
  }
  // Dashboard settings update the same cookie as the homepage and legal documents.
  {
    const page = await openPage({ authenticated: true });
    await page.context().addCookies([{
      name:"__Host-southstar.preferences.v2",
      value:encodeURIComponent(JSON.stringify({v:2,language:"en-CA",theme:"dark"})),
      url:origin + "/",

      expires:1893456000,
      httpOnly:false,
      secure:true,
      sameSite:"Lax"
    }]);
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({ hasText: "ACCOUNT CONNECTED" }).waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"),"en-CA");
    assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
    assert.deepEqual(page.preferenceCalls.filter(call=>call.method==="GET"),[],"Dashboard does not read account preference routes");
    assert.equal(page.identityCalls.filter(call=>call.method==="GET").length,1,"Dashboard reads only the authenticated account identity");
    for (const width of [1440,1280,1152,1024,960,768,430,390,360,320]) {
      await page.setViewportSize({width,height:width<500?740:900});
      const dimensions=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,viewportWidth:window.innerWidth}));
      assert.equal(dimensions.scrollWidth<=dimensions.viewportWidth+1,true,"Dashboard horizontal overflow at "+width+"px");
      assert.equal(await page.locator(".language-switcher-host").count(),1);
    }
    await page.locator(".language-switcher-host").evaluate(element=>{
      element.shadowRoot.querySelector(".language-trigger").click();
      element.shadowRoot.querySelector('[data-language="pt-BR"]').click();
    });
    await page.waitForFunction(()=>document.documentElement.lang==="pt-BR"&&document.documentElement.dataset.languageTransition===undefined);
    await page.locator(".language-switcher-host").evaluate(element=>element.shadowRoot.querySelector("[data-theme-toggle]").click());
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="light"&&document.documentElement.dataset.themeTransition===undefined);
    const saved=await page.evaluate(()=>{
      const prefix="__Host-southstar.preferences.v2=";
      const item=document.cookie.split(";").map(value=>value.trim()).find(value=>value.startsWith(prefix));
      return item?JSON.parse(decodeURIComponent(item.slice(prefix.length))):null;
    });
    assert.equal(saved?.language,"pt-BR","The dashboard language control updates the shared cookie");
    assert.equal(saved?.theme,"light","The dashboard theme control updates the shared cookie");
    assert.deepEqual(page.preferenceCalls,[],"Dashboard changes never call account preference endpoints");
    await page.close();
  }

  // Legal and account pages remain readable across the same device widths.
  for (const path of ["/privacy/", "/terms/", "/account/", "/register/"]) {
    const page = await openPage();
    await page.goto(origin + path);
    await waitForLanguage(page);
    for (const width of [1440, 1280, 1024, 768, 430, 390, 360, 320]) {
      await page.setViewportSize({ width, height: width < 500 ? 740 : 900 });
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth
      }));
      assert.equal(dimensions.scrollWidth <= dimensions.viewportWidth + 1, true, path + " horizontal overflow at " + width + "px");
    }
    await page.close();
  }

  // The ADMIN workspace never exposes a public setup form. An unauthenticated
  // visitor must be redirected to the public home and the protected dashboard
  // must remain hidden until Obsidian confirms a real ADMIN session.
  {
    const page=await openPage();
    await page.goto(origin+"/admin/");
    await page.waitForURL("https://southstabr.github.io/",{timeout:15000});
    assert.equal(await page.locator("#identity-form").count(),0,
      "The public ADMIN route does not expose first-time credential enrolment");
    assert.equal(await page.locator("#dashboard-layout").count(),0,
      "An unauthenticated visitor never receives the protected ADMIN workspace");
    assert.ok(page.adminCalls.some(call=>call.path==="/admin/auth/me"&&call.method==="GET"),
      "The ADMIN route asks Obsidian to verify the protected session");
    assert.equal(page.adminCalls.some(call=>call.path==="/admin/overview"),
      false,"The dashboard does not load before server-side ADMIN authentication");
    assert.equal(page.runtimeDiagnostics.filter(item=>item.type==="pageerror").length,0,
      "The unauthenticated ADMIN redirect has no browser runtime errors");
    await page.close();
  }

  // Renewal uses the same confirmed sign-out behaviour as the main dashboard.
  {
    const page = await openPage({ authenticated: true, accessStatus: "renewal_due" });
    await page.goto(origin + "/renewal/");
    await page.locator("#renewal-username").filter({ hasText: "BROWSER-SMOKE" }).waitFor();
    await page.locator("#signout-button").click();
    await page.waitForURL("**/",{waitUntil:"commit"});
    await page.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unauthenticated");
    assert.equal(new URL(page.url()).pathname, "/");
    await page.close();
  }

  // The unified catalogue separates purchasable individual plans from unavailable plans and Family plans.
  {
    const page=await openPage({viewport:{width:1440,height:900}});
    await page.goto(origin+"/register/");
    await page.waitForFunction(()=>location.pathname==="/account/"&&new URLSearchParams(location.search).get("mode")==="register");
    await page.locator("#plan-select-form").waitFor();
    await page.locator('input[name="planChoice"][value="browser-smoke-essential"]').waitFor();

    assert.equal(await page.locator('[data-plan-group="individual"]').getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#auth-plan-options .auth-plan-choice").count(),3,
      "The Individual catalogue contains Essential, Plus and Premium");
    assert.equal(await page.locator("#auth-plan-options .auth-plan-choice.is-available").count(),1,
      "Only the approved Essential individual plan can be purchased");
    assert.equal(await page.locator("#auth-plan-options .auth-plan-choice.is-unavailable").count(),2,
      "Plus and Premium remain visible but unavailable");

    await page.locator('[data-plan-group="family"]').click();
    const moreFamilyPlans=page.locator("#auth-plan-options details.auth-plan-unavailable summary");
    await moreFamilyPlans.waitFor({state:"visible"});
    await moreFamilyPlans.click();
    await page.locator("#auth-plan-options .auth-plan-choice").first().waitFor({state:"visible"});
    assert.equal(await page.locator('[data-plan-group="family"]').getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#auth-plan-options .auth-plan-choice").count(),2,
      "Both Family plans are listed in the Family category");
    assert.equal(await page.locator("#auth-plan-options .auth-plan-choice.is-available").count(),0,
      "Family plans cannot be purchased while commercial approval is pending");
    assert.equal(await page.locator("#auth-plan-options .auth-plan-choice.is-unavailable").count(),2);
    assert.equal(await page.locator('#plan-select-form button[type="submit"]').isDisabled(),true,
      "No Family checkout can begin while its plans are unavailable");
    assert.equal(page.checkoutRequests.length,0,"Browsing the Family catalogue never initiates payment");

    await page.locator('[data-plan-group="individual"]').click();
    await page.locator('label.auth-plan-choice:has(input[name="planChoice"][value="browser-smoke-essential"])').click();
    assert.equal(await page.locator('#plan-select-form button[type="submit"]').isEnabled(),true);
    assert.equal(page.checkoutRequests.length,0,"Selecting a plan does not initiate payment");
    await page.close();
  }

  // iPad-class tablets retain an intermediate profile even at desktop-like widths.
  {
    const page = await openPage({authenticated:true,viewport:{width:1366,height:1024},hasTouch:true,deviceScaleFactor:2});
    await page.addInitScript(() => {
      Object.defineProperty(navigator,"userAgent",{configurable:true,get:()=>"Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"});
      Object.defineProperty(navigator,"platform",{configurable:true,get:()=>"MacIntel"});
      Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,get:()=>5});
    });
    await page.goto(origin + "/dashboard/");
    await page.locator("#account-state").filter({hasText:"ACCOUNT CONNECTED"}).waitFor();
    await waitForLanguage(page);
    const profile=await page.locator("html").evaluate(element=>({device:element.dataset.deviceClass,viewport:element.dataset.viewportProfile}));
    assert.equal(profile.device,"tablet","iPad is classified by device capability, not width alone");
    assert.equal(profile.viewport,"tablet","Wide landscape tablets retain an intermediate layout profile");
    const columns=await page.locator(".system-grid").evaluate(element=>getComputedStyle(element).gridTemplateColumns.split(" ").length);
    assert.equal(columns,2,"Tablet dashboards use an intermediate two-column system layout, even at desktop-like widths");
    await page.close();
  }

  // A physical phone keeps the same content profile when its browser requests a desktop site.
  {
    const applyPhysicalPhoneProfile = async page => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator,"userAgent",{configurable:true,get:()=>"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36"});
        Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,get:()=>5});
        Object.defineProperty(screen,"width",{configurable:true,get:()=>390});
        Object.defineProperty(screen,"height",{configurable:true,get:()=>844});
      });
    };
    const snapshotHandheldHomepage = async page => page.evaluate(() => {
      const rect = element => element.getBoundingClientRect();
      const previewWrap = document.querySelector(".preview-wrap");
      const directory = document.querySelector(".home-products");
      const directoryGrid = directory.querySelector(".product-grid");
      const primaryAction = document.querySelector(".hero-actions .button-primary");
      const primaryLabel = primaryAction?.querySelector("span");
      const primaryLabelStyle = primaryLabel ? getComputedStyle(primaryLabel) : null;
      const primaryLabelRange = primaryLabel ? document.createRange() : null;
      if(primaryLabelRange)primaryLabelRange.selectNodeContents(primaryLabel);
      return {
        device:document.documentElement.dataset.deviceClass,
        flow:document.documentElement.dataset.layoutFlow,
        presentation:document.querySelector(".home-page").dataset.productShowcase,
        activeExtensions:(document.querySelector(".home-page").dataset.centralizerActive||"").split(" ").filter(Boolean),
        previewVisible:!previewWrap.hidden&&getComputedStyle(previewWrap).display!=="none",
        directoryVisible:!directory.hidden&&getComputedStyle(directory).display!=="none",
        directoryColumns:getComputedStyle(directoryGrid).gridTemplateColumns.trim().split(" ").filter(Boolean).length,
        directoryWidthRatio:rect(directory).width/document.documentElement.clientWidth,
        primaryActionSingleLine:Boolean(primaryLabel&&primaryLabelStyle.whiteSpace==="nowrap"&&primaryLabelRange.getClientRects().length===1),
        titleFontSize:parseFloat(getComputedStyle(document.querySelector(".hero-copy h1")).fontSize),
        documentWidth:document.documentElement.scrollWidth,
        viewportWidth:document.documentElement.clientWidth
      };
    });

    const phone = await openPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:3});
    await applyPhysicalPhoneProfile(phone);
    await phone.goto(origin + "/");
    await waitForLanguage(phone);
    const phoneSnapshot = await snapshotHandheldHomepage(phone);
    assert.equal(phoneSnapshot.device,"handheld");
    assert.equal(phoneSnapshot.flow,"vertical");
    assert.equal(phoneSnapshot.presentation,"directory");
    assert.equal(phoneSnapshot.activeExtensions.includes("A2"),false,"The handheld uses its essential CSS rather than an optional directory presentation");
    assert.equal(phoneSnapshot.activeExtensions.includes("A1"),false);
    assert.equal(phoneSnapshot.previewVisible,false);
    assert.equal(phoneSnapshot.directoryVisible,true);
    assert.equal(phoneSnapshot.primaryActionSingleLine,true,"Create account remains on one line in the phone layout");
    assert.equal(phoneSnapshot.directoryColumns,1,"The handheld directory stacks into one column");
    assert.ok(phoneSnapshot.directoryWidthRatio>.88,"The directory uses the available width; snapshot="+JSON.stringify(phoneSnapshot));
    await phone.close();

    const page = await openPage({viewport:{width:980,height:844},hasTouch:true,deviceScaleFactor:3});
    await applyPhysicalPhoneProfile(page);
    await page.goto(origin + "/");
    await waitForLanguage(page);
    const profile=await page.locator("html").evaluate(element=>({device:element.dataset.deviceClass,mode:element.dataset.mobileBrowserMode,viewport:element.dataset.viewportProfile}));
    assert.equal(profile.device,"handheld");
    assert.equal(profile.mode,"handheld-stable");
    assert.equal(profile.viewport,"compact");
    const desktopRequestSnapshot = await snapshotHandheldHomepage(page);
    assert.equal(desktopRequestSnapshot.device,"handheld");
    assert.equal(desktopRequestSnapshot.flow,"vertical");
    assert.equal(desktopRequestSnapshot.presentation,"directory");
    assert.deepEqual(desktopRequestSnapshot.activeExtensions.filter(id=>id==="A1"||id==="A2"),phoneSnapshot.activeExtensions.filter(id=>id==="A1"||id==="A2"));
    assert.equal(desktopRequestSnapshot.previewVisible,false);
    assert.equal(desktopRequestSnapshot.directoryVisible,true);
    assert.equal(desktopRequestSnapshot.primaryActionSingleLine,true,"Desktop-site mode must not wrap the Create account label");
    assert.equal(desktopRequestSnapshot.directoryColumns,1);
    assert.ok(desktopRequestSnapshot.directoryWidthRatio>.88,"Desktop-requested handheld directory uses the available width; snapshot="+JSON.stringify(desktopRequestSnapshot));
    assert.ok(Math.abs(desktopRequestSnapshot.titleFontSize-phoneSnapshot.titleFontSize)<1);
    assert.ok(Math.abs(desktopRequestSnapshot.directoryWidthRatio-phoneSnapshot.directoryWidthRatio)<.06);
    const landingLayout=await page.locator(".home-hero").evaluate(element=>({
      width:element.getBoundingClientRect().width,
      directoryWidth:document.querySelector(".home-products").getBoundingClientRect().width,
      scrollWidth:document.documentElement.scrollWidth,
      viewportWidth:document.documentElement.clientWidth
    }));
    assert.equal(landingLayout.scrollWidth<=landingLayout.viewportWidth+1,true,"Desktop-requested handheld has no horizontal overflow");
    assert.ok(landingLayout.directoryWidth>=landingLayout.viewportWidth*.88,"Desktop-requested handheld uses the available width for the product directory");
    // The physical handset rotates with the viewport. Keep screen.* in landscape
    // so the runtime measures the same device orientation as the browser canvas.
    await page.evaluate(() => {
      Object.defineProperty(screen,"width",{configurable:true,get:()=>844});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>390});
    });
    await page.setViewportSize({width:844,height:390});
    // Playwright changes the viewport, not the handset's physical orientation event.
    // Dispatch the event a real phone sends so the runtime resets its pinch-zoom baseline.
    await page.evaluate(() => window.dispatchEvent(new Event("orientationchange")));
    await page.waitForFunction(() => {
      const root=document.documentElement;
      const gate=document.getElementById("southstar-orientation-gate");
      return root.dataset.deviceClass==="handheld" &&
        root.dataset.viewportOrientation==="landscape" &&
        root.dataset.handheldLandscape==="true" &&
        gate && !gate.hidden;
    },null,{timeout:5000});
    const landscape=await page.evaluate(()=>{
      const gate=document.getElementById("southstar-orientation-gate");
      const appContent=Array.from(document.body.children).filter(element=>element!==gate);
      return {
        scrollWidth:document.documentElement.scrollWidth,
        viewportWidth:document.documentElement.clientWidth,
        orientation:document.documentElement.dataset.viewportOrientation,
        device:document.documentElement.dataset.deviceClass,
        gateVisible:Boolean(gate&&!gate.hidden),
        gateDisplay:gate?getComputedStyle(gate).display:"missing",
        appContentHidden:appContent.every(element=>getComputedStyle(element).display==="none")
      };
    });
    assert.equal(landscape.orientation,"landscape","The physical screen is recognised as landscape");
    assert.equal(landscape.device,"handheld","A rotated phone remains a handheld device");
    assert.equal(landscape.gateVisible,true,"The portrait-only gate is visible in handheld landscape");
    assert.equal(landscape.appContentHidden,true,"Application content is removed from layout while landscape is blocked");
    assert.equal(landscape.scrollWidth<=landscape.viewportWidth+1,true,"Handheld landscape has no horizontal overflow: "+JSON.stringify(landscape));
    await page.close();

    // Some Android browsers expose physical device-pixel dimensions in screen.*.
    // A tall touch screen must still be recognised when the desktop User-Agent hides Android.
    const highDensityPhone=await openPage({viewport:{width:980,height:844},hasTouch:true,deviceScaleFactor:1.75});
    await highDensityPhone.addInitScript(()=>{
      Object.defineProperty(navigator,"userAgent",{configurable:true,get:()=>"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36"});
      Object.defineProperty(navigator,"maxTouchPoints",{configurable:true,get:()=>5});
      Object.defineProperty(screen,"width",{configurable:true,get:()=>691});
      Object.defineProperty(screen,"height",{configurable:true,get:()=>1536});
    });
    await highDensityPhone.goto(origin+"/");
    await waitForLanguage(highDensityPhone);
    const densitySnapshot=await snapshotHandheldHomepage(highDensityPhone);
    assert.equal(densitySnapshot.device,"handheld","A tall touch display remains a phone when the browser switches to a desktop User-Agent");
    assert.equal(densitySnapshot.flow,"vertical");
    assert.equal(densitySnapshot.presentation,"directory");
    assert.equal(densitySnapshot.previewVisible,false);
    assert.equal(densitySnapshot.directoryVisible,true);
    assert.equal(densitySnapshot.directoryColumns,1);
    assert.equal(densitySnapshot.primaryActionSingleLine,true);
    assert.equal(densitySnapshot.documentWidth<=densitySnapshot.viewportWidth+1,true);
    await highDensityPhone.close();

  }


  // The homepage remains public and adapts its account actions only after Core verifies identity.
  {
    const authenticatedHome = await openPage({ authenticated:true });
    await authenticatedHome.goto(origin + "/");
    await waitForLanguage(authenticatedHome);
    await authenticatedHome.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "authenticated");
    assert.equal(new URL(authenticatedHome.url()).pathname,"/","An authenticated visitor can still read the public homepage");
    assert.equal(await authenticatedHome.locator('[data-home-auth-action="dashboard"]').isVisible(),true);
    assert.equal(await authenticatedHome.locator('[data-home-auth-action="register"],[data-home-auth-action="signin"]').filter({visible:true}).count(),0);
    await authenticatedHome.close();

    const guestHome = await openPage();
    await guestHome.goto(origin + "/");
    await waitForLanguage(guestHome);
    await guestHome.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unauthenticated");
    assert.equal(await guestHome.locator('[data-home-auth-action="register"]').isVisible(),true);
    assert.equal(await guestHome.locator('[data-home-auth-action="signin"]').isVisible(),true);
    assert.equal(await guestHome.locator('[data-home-auth-action="dashboard"]').isHidden(),true);
    await guestHome.close();

    const expiredHome = await openPage({ identityError:"session_expired" });
    await expiredHome.goto(origin + "/");
    await waitForLanguage(expiredHome);
    await expiredHome.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "expired");
    assert.equal(await expiredHome.locator('[data-home-auth-action="register"]').isVisible(),false);
    assert.equal(await expiredHome.locator('[data-home-auth-action="signin"]').isVisible(),true);
    assert.equal(await expiredHome.locator('[data-home-auth-action="dashboard"]').isHidden(),true);
    await expiredHome.close();

    const unavailableHome = await openPage({ identityStatus:503 });
    await unavailableHome.goto(origin + "/");
    await waitForLanguage(unavailableHome);
    await unavailableHome.waitForFunction(() => document.querySelector(".hero-actions")?.dataset.authState === "unavailable");
    assert.equal(new URL(unavailableHome.url()).pathname,"/","An identity outage does not redirect the public homepage");
    assert.equal(await unavailableHome.locator('[data-home-auth-action="register"]').isVisible(),true,"An unauthenticated visitor keeps the last verified registration action during a Core outage");
    assert.equal(await unavailableHome.locator('[data-home-auth-action="signin"]').isVisible(),true,"An unauthenticated visitor keeps the last verified sign-in action during a Core outage");
    assert.equal(await unavailableHome.locator('[data-home-auth-action="dashboard"]').isHidden(),true,"Dashboard stays hidden without a fresh verified session");
    const unavailableStatus=unavailableHome.locator("[data-home-auth-status]");
    assert.equal(await unavailableStatus.isVisible(),true,"The homepage explains why account actions are hidden during a Core outage");
    await unavailableHome.evaluate(() => {
      document.documentElement.lang="en-CA";
      window.dispatchEvent(new CustomEvent("southstar:languagechange",{detail:{language:"en-CA"}}));
    });
    assert.match(await unavailableStatus.textContent(),/Account access is temporarily unavailable/);
    assert.equal(await unavailableHome.locator('[data-home-auth-action="dashboard"]').isHidden(),true);
    await unavailableHome.close();
  }

  // Legal documents stay public; ordinary footer links remain independent of the silent gesture.
  {
    const legal = await openPage({ authenticated:true });
    await legal.goto(origin + "/terms/#accounts");
    await legal.locator("#accounts").waitFor({ state: "visible" });
    await legal.waitForFunction(() => document.documentElement.dataset.pageJourneyReady === "true");
    assert.equal(new URL(legal.url()).pathname, "/terms/");
    assert.equal(new URL(legal.url()).hash, "#accounts");
    assert.equal(await legal.locator("#accounts").isVisible(), true);
    assert.equal(await legal.locator(".journey-indicator").count(), 0, "The next-page indicator is not created before the document boundary");
    await legal.evaluate(async () => { await document.fonts.ready; await new Promise(requestAnimationFrame); const scroller = document.scrollingElement || document.documentElement; window.scrollTo(0, scroller.scrollHeight); window.dispatchEvent(new Event("scroll")); document.dispatchEvent(new Event("scroll")); });
    await legal.locator(".journey-indicator").waitFor({ state: "attached" });
    assert.equal(await legal.locator(".journey-indicator").count(), 1);
    assert.equal(await legal.locator(".journey-indicator").isVisible(), false,
      "The boundary gesture indicator remains intentionally hidden");
    assert.equal(await legal.locator("[data-journey-continue],.journey-next-link,.journey-actions").count(), 0);
    assert.equal(await legal.locator("footer a[href='/privacy/']").count(), 1, "The direct Privacy link remains available");
    await legal.locator("footer a[href='/privacy/']").click();
    await legal.waitForURL("**/privacy/");
    await legal.waitForFunction(() => document.documentElement.dataset.pageJourneyReady === "true");
    assert.equal(new URL(legal.url()).pathname, "/privacy/");
    await legal.evaluate(async () => { await document.fonts.ready; await new Promise(requestAnimationFrame); const scroller = document.scrollingElement || document.documentElement; window.scrollTo(0, scroller.scrollHeight); window.dispatchEvent(new Event("scroll")); document.dispatchEvent(new Event("scroll")); });
    await legal.locator(".journey-indicator").waitFor({ state: "attached" });
    assert.equal(await legal.locator(".journey-indicator").count(), 1);
    assert.equal(await legal.locator(".journey-indicator").isVisible(), false,
      "The destination Privacy page creates its boundary indicator only after reaching the page boundary");
    await legal.close();

    const visitor = await openPage();
    await visitor.goto(origin + "/privacy/");
    await visitor.waitForFunction(() => document.documentElement.dataset.pageJourneyReady === "true");
    await visitor.evaluate(async () => { await document.fonts.ready; await new Promise(requestAnimationFrame); const scroller = document.scrollingElement || document.documentElement; window.scrollTo(0, scroller.scrollHeight); window.dispatchEvent(new Event("scroll")); document.dispatchEvent(new Event("scroll")); });
    await visitor.locator(".journey-indicator").waitFor({ state: "attached" });
    assert.equal(await visitor.locator(".journey-indicator").count(), 1);
    assert.equal(await visitor.locator(".journey-indicator").isVisible(), false,
      "The public Privacy page keeps the boundary gesture indicator visually hidden");
    assert.equal(await visitor.locator("[data-journey-continue],.journey-next-link,.journey-actions").count(), 0);
    await visitor.close();
  }

  console.log("Southstabr browser smoke tests passed: route guard, legal language controls and translation, contextual plan details, mobile/tablet profiles, sign-out, and responsive layouts.");
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
  rmSync(certificateDirectory,{recursive:true,force:true});
}
