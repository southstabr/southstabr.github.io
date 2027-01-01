import test from "node:test";
import vm from "node:vm";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolveAuthPresentationProfile } from "../assets/js/centralizer/auth-catalogue.mjs";

const account = await readFile(new URL("../account/index.html", import.meta.url), "utf8");
const register = await readFile(new URL("../register/index.html", import.meta.url), "utf8");
const home = await readFile(new URL("../index.html", import.meta.url), "utf8");
const homeExperience = await readFile(new URL("../assets/js/system/home-experience.js", import.meta.url), "utf8");
const app = await readFile(new URL("../assets/js/auth/auth-app.mjs", import.meta.url), "utf8");
const css = await readFile(new URL("../assets/css/system/auth-unified.css", import.meta.url), "utf8");
const planCss = await readFile(new URL("../assets/css/system/registration-plans.css", import.meta.url), "utf8");
const handheld = await readFile(new URL("../assets/css/extensions/auth-handheld.css", import.meta.url), "utf8");
const tablet = await readFile(new URL("../assets/css/extensions/auth-tablet.css", import.meta.url), "utf8");
const wide = await readFile(new URL("../assets/css/extensions/auth-wide.css", import.meta.url), "utf8");
const centralizer = await readFile(new URL("../assets/js/centralizer/auth-centralizer.mjs", import.meta.url), "utf8");
const catalogue = await readFile(new URL("../assets/js/centralizer/auth-catalogue.mjs", import.meta.url), "utf8");
const globalCompatibility = await readFile(new URL("../assets/js/global-compatibility.js", import.meta.url), "utf8");

test("homepage account actions hide during a confirmed Core outage and recover safely", () => {
  const visibilityFunction = homeExperience.match(/function applyHomeAuthState\(state\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(visibilityFunction, "the homepage exposes a testable auth visibility controller");

  const ui = vm.runInNewContext(`(() => {
    const authActions = {
      dataset: {},
      attributes: {},
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; }
    };
    const registerAction = { hidden: false };
    const signInAction = { hidden: false };
    const dashboardAction = { hidden: true };
    const authStatus = { hidden: true, textContent: "" };
    const unavailableCopy = {
      "pt-BR": "O acesso à conta está temporariamente indisponível. Tente novamente em instantes.",
      "es-AR": "El acceso a la cuenta no está disponible temporalmente. Inténtalo de nuevo en unos minutos.",
      "en-CA": "Account access is temporarily unavailable. Please try again shortly."
    };
    const document = { documentElement: { lang: "pt-BR" } };
    ${visibilityFunction}
    return { apply: applyHomeAuthState, authActions, registerAction, signInAction, dashboardAction, authStatus };
  })()`);

  const visible = () => ({
    register: !ui.registerAction.hidden,
    signin: !ui.signInAction.hidden,
    dashboard: !ui.dashboardAction.hidden
  });
  const assertVisible = expected => assert.deepEqual(visible(), expected);

  ui.apply("pending");
  assertVisible({ register: true, signin: true, dashboard: false });
  ui.apply("unavailable");
  assertVisible({ register: false, signin: false, dashboard: false });
  assert.equal(ui.authStatus.hidden, false);
  assert.match(ui.authStatus.textContent, /temporariamente indisponível/);
  ui.apply("network-error");
  ui.apply("timeout");
  assertVisible({ register: false, signin: false, dashboard: false });
  assert.equal(ui.authStatus.hidden, false);

  ui.apply("authenticated");
  assertVisible({ register: false, signin: false, dashboard: true });
  assert.equal(ui.authStatus.hidden, true);
  ui.apply("pending");
  assertVisible({ register: false, signin: false, dashboard: true });
  ui.apply("network-error");
  assertVisible({ register: false, signin: false, dashboard: false });
  ui.apply("unavailable");
  assertVisible({ register: false, signin: false, dashboard: false });

  ui.apply("unauthenticated");
  assertVisible({ register: true, signin: true, dashboard: false });
  ui.apply("expired");
  assertVisible({ register: false, signin: true, dashboard: false });

  assert.match(homeExperience, /if \(refreshIdentity\) clearCoreIdentitySnapshot\(\);/);
  assert.match(homeExperience, /addEventListener\("focus", \(\) => requestHomeAuthRefresh\(\)\)/);
  assert.match(homeExperience, /addEventListener\("southstar:auth-change", \(\) => requestHomeAuthRefresh\(true\)\)/);
  assert.match(homeExperience, /addEventListener\("southstar:languagechange"/);
});

test("all authentication views are rendered in place on the account page", () => {
  assert.ok(account.includes('data-auth-page="account"'));
  assert.ok(register.includes('data-auth-page="register"'));
  for (const page of [account, register]) {
    assert.ok(page.includes('id="auth-app"'));
    assert.ok(page.includes("/assets/js/auth/auth-app.mjs"));
    assert.ok(page.includes("auth-app.mjs?v="));
    assert.ok(page.includes("/assets/js/centralizer/auth-centralizer.mjs"));
    assert.ok(page.includes("/assets/css/system/auth-unified.css"));
    assert.ok(page.includes("/assets/brand/star.svg"));
    assert.ok(page.includes("global-compatibility.js"));
    assert.ok(page.includes("data-first-paint-controls"), "Access pages reserve the live control position before JavaScript");
  }
  assert.ok(css.includes(".access-controls-placeholder__theme"));
  assert.ok(css.includes(".access-controls-placeholder__language"));
  assert.ok(account.includes("<title>Sign in | Southstabr Core</title>"));
  assert.ok(register.includes("<title>Create an account | Southstabr Core</title>"));
  assert.ok(register.includes("icon-192.png?v=20261231-favicon-r1"));
  assert.ok(account.includes("icon-192.png?v=20261231-favicon-r1"));
  assert.ok(app.includes('data-mode="register"'));
  assert.ok(app.includes("core-api.js?v=southstabr-core-api-v10"));
  assert.ok(app.includes("function credentialFields(confirmPassword, familyGuest = false)"));
  assert.ok(app.includes("const maxUsername = 50;"));
  assert.ok(app.includes("const maxPassword = 128;"));
  assert.ok(app.includes("credentialFields(false)"), "login retains the server-supported credential bounds");
  assert.ok(app.includes("credentialFields(true, true)"), "new Family guest credentials use the registration bounds");
  assert.ok(app.includes("credentialFields(true, true)"));
  assert.ok(app.includes('data-mode="login"'));
  assert.ok(app.includes('data-mode="guest"'));
  assert.ok(app.includes('data-mode="recover"'));
  assert.ok(app.includes('window.addEventListener("southstar:languagechange", registrationLanguageListener)'));
  assert.ok(app.includes("locale = nextLocale;"));
  assert.ok(app.includes("copy = copies[locale];"));
  assert.ok(app.includes("function captureRegistrationDraft()"));
  assert.ok(app.includes("termsAccepted: Boolean(form.elements.termsAccepted.checked)"));
  assert.ok(app.includes("privacyAccepted: Boolean(form.elements.privacyAccepted.checked)"));
  assert.doesNotMatch(app, /Administrator\?/);
  assert.doesNotMatch(app, /Open Southstabr Control/);
  assert.ok(app.includes('api("/admin/auth/me")'));
  assert.ok(app.includes("redirectActiveAdminSession"));
  assert.ok(app.includes("function setAuthMode(mode)"));
  assert.ok(app.includes('history.replaceState(history.state, "", "/account/"'));
  assert.ok(app.includes('navigate("/account/" + (query.toString() ? "?" + query.toString() : ""), true);'));
  assert.doesNotMatch(app, /auth-story|SOUTHSTABR \/ CORE|YOUR SPACE, SECURELY CONNECTED|Everything starts with your account|One secure identity for your Southstabr membership/);
  assert.doesNotMatch([css, handheld, tablet, wide].join("\n"), /auth-story/);
});


test("the account legal-only footer matches the homepage in the default, login and register URL modes", () => {
  const siteFooterContent = html => {
    const footers = [...html.matchAll(/<footer\b([^>]*)>([\s\S]*?)<\/footer>/g)];
    const match = footers.find(([, attributes]) => /\bsite-footer\b/.test(attributes));
    return match?.[2].replace(/\s+/g, " ").trim();
  };
  const accountFooter = siteFooterContent(account);
  assert.ok(accountFooter, "the account page must contain its own site footer");
  assert.equal(accountFooter, siteFooterContent(home), "the account footer links and structure must match the homepage");
  assert.equal((accountFooter.match(/<a\b/g) || []).length, 2);
  assert.match(accountFooter, /href="\/privacy\/">Privacy Notice/);
  assert.match(accountFooter, /href="\/terms\/">Terms of Service/);

  const footerElement = account.match(/<footer\b[^>]*\bid="site-footer"[^>]*>[\s\S]*?<\/footer>/)?.[0] || "";
  assert.ok(footerElement);
  assert.doesNotMatch(footerElement, /star\.svg|footer-brand|©/i);
  assert.ok(account.indexOf('id="auth-app"') < account.indexOf('<footer id="site-footer"'));
  assert.ok(account.includes("access.css?v=20261230-account-legal-footer-r2"));
  assert.ok(account.includes("auth-unified.css?v=southstabr-auth-polish-20261231-r1"));

  assert.ok(app.includes('const requestedMode = params.get("mode");'));
  assert.ok(app.includes('} else if (requestedMode === "register") {'));
  assert.ok(app.includes('} else {\n    login();'));
});

test("registration legal footer matches the home page and the registration panel is split 60/40", () => {
  const footer = html => html.match(/<footer class="site-footer"[^>]*>[\s\S]*?<\/footer>/)?.[0].replace(/\s+/g, " ").trim();
  assert.equal(footer(register), footer(home));
  assert.match(register, /href="\/assets\/css\/system\/auth-unified\.css\?v=[^"]+"/);
  assert.ok(!register.includes('class="access-footer auth-footer"'));
  assert.ok(css.includes('.auth-register-layout--plans { grid-template-rows:minmax(0,3fr) minmax(0,2fr); }'));
  assert.ok(css.includes('.auth-register-layout--details { grid-template-rows:minmax(0,2fr) minmax(0,3fr); }'));
  assert.ok(css.includes('.auth-unified-page .auth-experience:has(.auth-register-layout)'));
  assert.ok(css.includes('overflow:visible;border:0;border-radius:0;background:transparent;box-shadow:none;'));
  assert.ok(css.includes('width:100vw'));
});

test("the old registration URL is a compatibility alias, not a second authentication experience", () => {
  assert.ok(app.includes('const isAccountRoute = path === "/account";'));
  assert.ok(app.includes('const isRegisterRoute = path === "/register";'));
  assert.ok(app.includes("function forwardLegacyRoutes()"));
  assert.ok(app.includes('if (!isRegisterRoute) return false;'));
  assert.ok(app.includes('navigate("/account/" + (query.toString() ? "?" + query.toString() : ""), true);'));
  assert.doesNotMatch(app, /navigate\("\/register\/"/);
  assert.ok(app.includes('/account/invitations/accept'));
  assert.ok(app.includes('/account/?mode=guest'));
});

test("registration remains server-priced and waits for signed Stripe confirmation", () => {
  assert.ok(app.includes("item && item.is_active === true && item.is_purchasable === true"));
  assert.ok(!app.includes("!familyPlan(item) && item.is_active === true && item.is_purchasable === true"), "eligible Family memberships must not be hidden from registration");
  assert.ok(app.includes(".filter(item => item && item.is_active === true"));
  assert.ok(app.includes('data-plan-group="individual"'));
  assert.ok(app.includes('data-plan-group="family"'));
  assert.ok(app.includes("continueButton.disabled = !purchasable(selectedPlan)"));
  assert.ok(app.includes("t(\"unavailableMessage\")"));
  assert.ok(app.includes('familyDescription:"Shared access to {areas} areas for the paying owner plus up to {guests} additional invited {guestWord}."'));
  assert.ok(app.includes('familyDescription:"Acesso compartilhado a {areas} áreas para a pessoa titular pagante e até {guests} {guestWord} adicionais."'));
  assert.ok(app.includes('familyDescription:"Acceso compartido a {areas} áreas para la persona titular que paga y hasta {guests} {guestWord} adicionales."'));
  assert.ok(app.includes('friendsDescription:"Includes friend requests and favourites, with up to 10 friends."'));
  assert.ok(app.includes('const planDescription = item => {'));
  assert.ok(!app.includes('item.description.trim()'), "registration must not display stale, hard-coded area counts");
  assert.match(app,/name="planChoice"/);
  assert.ok(!app.includes('t("kicker")') && !app.includes('t("step1")') && !app.includes('t("step2")'));
  assert.ok(app.includes('class="auth-register-layout auth-register-layout--plans"'));
  assert.ok(app.includes('class="auth-register-panel auth-register-panel--plan-picker"'));
  assert.ok(app.includes('class="auth-register-panel auth-register-panel--alternatives"'));
  assert.ok(app.includes('class="auth-register-layout auth-register-layout--details"'));
  assert.ok(app.includes('class="auth-register-panel auth-register-panel--selected-plan"'));
  assert.ok(app.includes('class="auth-register-panel auth-register-panel--form"'));
  const registrationDetails = app.slice(app.indexOf("function showRegistrationDetails(draft = null)"), app.indexOf("function guest()"));
  assert.ok(registrationDetails.indexOf('class="auth-register-heading"') < registrationDetails.indexOf('id="register-form"'));
  assert.ok(registrationDetails.indexOf('class="auth-selected-plan-heading"') < registrationDetails.indexOf('class="auth-selected-plan-copy"'));
  assert.ok(!registrationDetails.slice(registrationDetails.indexOf('id="register-form"')).includes('<h1>'));
  assert.ok(app.includes('maxlength="50" pattern="[A-Za-z0-9._-]{3,50}"'));
  assert.ok(app.includes('name="password" type="password" autocomplete="new-password" minlength="10" maxlength="128"'));
  assert.ok(app.includes('name="passwordConfirmation" type="password" autocomplete="new-password" minlength="10" maxlength="128"'));
  assert.ok(registrationDetails.includes("username.length > 50") === false, "registration validates username using the canonical 3–50 expression");
  assert.ok(registrationDetails.includes("/^[A-Za-z0-9._-]{3,50}$/.test(username)"));
  assert.ok(registrationDetails.includes("password.length > 128"));
  assert.ok(!registrationDetails.includes("{3,24}") && !registrationDetails.includes("password.length > 64"), "standard registration cannot retain legacy credential limits");
  const usernameHints = [...app.matchAll(/usernameHint:"([^"]+)"/g)].map(([, value]) => value);
  assert.equal(usernameHints.length, 3, "all supported locales provide a username hint");
  assert.ok(usernameHints.every(value => value.includes("3–50")), "all locales expose the registration username limit");
  const passwordHints = [...app.matchAll(/passwordHint:"([^"]+)"/g)].map(([, value]) => value);
  assert.equal(passwordHints.length, 3, "all supported locales provide a password hint");
  assert.ok(passwordHints.every(value => value.includes("128")), "all locales expose the registration password limit");
  assert.ok(app.includes('<nav class="auth-access-links" aria-label="Account access">'));
  assert.ok(css.includes("grid-template-columns:minmax(0,1fr) minmax(0,1fr)"));
  assert.ok(css.includes(".auth-register-panel--form .auth-access-item + .auth-access-item"));
  assert.ok(css.includes('html[data-device-class="handheld"] .auth-register-layout'));
  assert.ok(css.includes('html[data-device-class="handheld"] .auth-register-panel--form .auth-access-links'));
  assert.ok(css.includes("grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important"));
  assert.ok(handheld.includes("display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important"));
  assert.ok(css.includes(".auth-consents-required"));
  assert.ok(css.includes(".auth-consent-note-mark"));
  assert.ok(!app.includes('SOUTHSTABR CORE / ASSINATURA'));
  assert.ok(!app.includes('Defina seus dados de acesso.'));
  assert.ok(app.includes('class="auth-billing-note"'));
  assert.ok(app.includes('familyPrompt:"Joining a Family account?"'));
  assert.ok(app.includes('familyPrompt:"Vai entrar em uma Família?"'));
  assert.ok(app.includes('familyPrompt:"¿Te sumás a una Familia?"'));
  assert.ok(css.includes('grid-template-rows:minmax(0,3fr) minmax(0,2fr)'));
  assert.ok(css.includes('grid-template-rows:minmax(0,2fr) minmax(0,3fr)'));
  assert.ok(css.includes('.auth-register-panel--selected-plan') && css.includes('.auth-register-panel--form'));
  assert.ok(app.includes('api("/checkout/create"'));
  assert.doesNotMatch(app, /api\(["']\/payments\/current["']\)/,
    "The anonymous Stripe return page must not call an endpoint that requires an active customer session.");
  assert.ok(app.includes('payment("returned")'));
  assert.ok(app.includes('payment("cancelled")'));
  assert.ok(app.includes("safeLink"));
  assert.ok(app.includes("signed Stripe webhook"));
  assert.ok(app.includes("Only the signed Stripe webhook can activate an account."));
  assert.ok(app.includes("Do not pay a second time."));
  assert.ok(app.includes("paymentDone"));
});


test("the membership selector uses its own responsive editorial experience", () => {
  assert.ok(app.includes('chooseTitle:"A membership that fits your life."'));
  assert.ok(app.includes('chooseTitle:"Um espaço que acompanha sua vida."'));
  assert.ok(app.includes('chooseTitle:"Un espacio que acompaña tu vida."'));
  assert.ok(app.includes('role="group" aria-label="\' + escapeHTML(t("membershipType")) + \'"'));
  assert.ok(app.includes('aria-pressed="\' + (activeGroup === "individual") +'));
  assert.ok(app.includes('data-selected-price'));
  assert.ok(app.includes('const syncSelection = () =>'));
  assert.ok(app.includes('continueButton.disabled = !purchasable(selectedPlan)'));
  assert.ok(app.includes('choice.classList.toggle("is-selected", Boolean(choiceInput?.checked))'));
  assert.ok(planCss.includes(".auth-plan-masthead"));
  assert.ok(planCss.includes(".auth-plan-emblem"));
  assert.ok(planCss.includes(".auth-plan-selection"));
  assert.ok(planCss.includes("@media(max-width:760px)"));
  assert.ok(planCss.includes("@media(max-width:420px)"));
  assert.ok(handheld.includes("Membership selector v2"));
  assert.ok(planCss.split("{").length === planCss.split("}").length);
});

test("registration requires both current legal acknowledgements and preserves account recovery", () => {
  assert.ok(app.includes("termsAccepted: true"));
  assert.ok(app.includes("privacyAccepted: true"));
  assert.ok(app.includes('class="auth-consents auth-consents--registration"'));
  assert.ok(app.includes('class="auth-consent-row"'));
  assert.ok(app.includes('name="termsAccepted" type="checkbox" required'));
  assert.ok(app.includes('name="privacyAccepted" type="checkbox" required'));
  assert.ok(app.includes('After payment confirmation, your account will be created and governed by the Terms of Service.'));
  assert.ok(app.includes('Após a confirmação do pagamento, sua conta será criada e regida pelos Termos de Serviço.'));
  assert.ok(app.includes('id="auth-terms-consent" name="termsAccepted" type="checkbox" required aria-describedby="auth-consent-outcome"'));
  assert.ok(app.includes('id="auth-privacy-consent" name="privacyAccepted" type="checkbox" required aria-describedby="auth-consent-outcome"'));
  assert.ok(app.includes('class="auth-consents-required"'));
  assert.ok(app.includes('class="auth-consent-note-mark"'));
  assert.ok(app.includes('Li e concordo com os'));
  assert.ok(app.includes('Li e compreendo o'));
  assert.ok(!app.includes("termsConsentHint") && !app.includes("privacyConsentHint"));
  assert.ok(!app.includes('name="termsAccepted" type="checkbox" required checked'));
  assert.ok(!app.includes('name="privacyAccepted" type="checkbox" required checked'));
  assert.ok(css.includes(".auth-consent-row input:focus-visible"));
  assert.ok(css.includes("border-radius:50%"));
  assert.ok(css.includes(".auth-consent-row + .auth-consent-row"));
  assert.ok(css.includes(".auth-consent-outcome"));
  assert.doesNotMatch(css,/min-height:66px/);
  assert.ok(app.includes('api("/auth/recovery/reset"'));
  assert.ok(app.includes("recoveryCodeConfirmation"));
  assert.ok(app.includes("result.recoveryCode"));
  assert.ok(app.includes("/account/?mode=recover"));
});

test("auth Centralizer retains the physical handset composition in desktop-site mode", () => {
  assert.equal(resolveAuthPresentationProfile({ deviceClass: "handheld", width: 980, viewportRatio: 1.15 }), "handheld");
  assert.equal(resolveAuthPresentationProfile({ deviceClass: "tablet", width: 980, viewportRatio: 1.15 }), "tablet");
  assert.equal(resolveAuthPresentationProfile({ deviceClass: "computer", width: 1280, viewportRatio: 1.6 }), "wide");
  assert.equal(resolveAuthPresentationProfile({ deviceClass: "computer", width: 760, viewportRatio: 1.1 }), "tablet");
  assert.ok(centralizer.includes("root.dataset.deviceClass"));
  assert.ok(catalogue.includes("resolveAuthPresentationProfile"));
  assert.ok(centralizer.includes("createPresentationObserver"));
  assert.ok(css.includes('html[data-device-class="handheld"]'));
  assert.ok(css.includes("@media (max-width: 600px)"));
});


test("desktop-site handset sizing uses the physical viewport height without a blank scroll tail", () => {
  assert.ok(globalCompatibility.includes("effectiveViewportHeight = Math.max(1, Math.round(layoutHeight / uiScale))"));
  assert.ok(globalCompatibility.includes('"--adaptive-viewport-height", effectiveViewportHeight + "px"'));
  assert.ok(css.includes('html[data-mobile-browser-mode="handheld-stable"] body.auth-unified-page'));
  assert.ok(css.includes("min-height: var(--adaptive-viewport-height, var(--adaptive-screen-height, 100svh)) !important"));
  assert.ok(css.includes(".auth-unified-page [hidden]"));
  assert.ok(css.includes("display: none !important"));
  assert.ok(handheld.includes('html[data-auth-presentation-profile="handheld"] .auth-register-layout'));
  assert.ok(handheld.includes('.auth-register-panel--selected-plan'));
  assert.ok(handheld.includes('.auth-register-panel--form'));
  assert.ok(handheld.includes('.auth-register-panel--plan-picker .auth-plan-grid'));
  assert.ok(centralizer.includes("Math.min(layoutWidth, physicalWidth)"));
  assert.ok(catalogue.includes("auth-handheld.css?v=20261231-plan-editorial-r1"));
});

test("Family invitation acceptance verifies the invitation and records explicit legal consent", () => {
  assert.ok(app.includes("function familyInvitationConfirmation(profile, code)"));
  assert.ok(app.includes('api("/account/invitations/verify?code=" + encodeURIComponent(invitationCode)'));
  assert.ok(app.includes('id="family-invitation-retry"'));
  assert.ok(app.includes("async function verifyInvitation()"));
  assert.ok(app.includes("retryButton.hidden = false"));
  assert.ok(app.includes('api("/account/invitations/accept"'));
  assert.ok(app.includes("termsAccepted: true"));
  assert.ok(app.includes("privacyAccepted: true"));
  assert.ok(app.includes('await familyInvitationConfirmation(result.user, pendingInvitationCode)'));
  assert.ok(app.includes('await familyInvitationConfirmation(profile, pendingInvitationCode)'));
  assert.doesNotMatch(app, /body: JSON\.stringify\(\{ code: pendingInvitationCode \}\)/);
  assert.ok(app.includes('api("/account/invitations/verify?code=" + encodeURIComponent(invitation))'));
});

test("account bootstrap does not treat an identity-service failure as an anonymous account", () => {
  assert.ok(app.includes("if (error.status !== 401)"));
  assert.ok(app.includes("authUnavailable();"));
  assert.ok(app.includes('id="auth-retry"'));
  assert.ok(app.includes("!result?.user?.id"));
  assert.ok(app.includes("typeof result.user.username !== " + '"string"'));
});

test("recovery-code validation matches the server's URL-safe token format", () => {
  assert.ok(app.includes("!/^[A-Za-z0-9_-]{40,100}$/.test(recoveryCode)"));
});


test("guest registration can resume an invitation accepted by an earlier request without weakening backend validation",()=>{
  assert.ok(app.includes("if (verificationError.status !== 404) throw verificationError"));
  assert.ok(app.includes("The invitation may have been accepted during an earlier attempt"));
  assert.ok(app.includes('api("/account/invitations/register"'));
  assert.ok(app.includes("termsAccepted: true"));
  assert.ok(app.includes("privacyAccepted: true"));
});
