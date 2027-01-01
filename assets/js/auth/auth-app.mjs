import { coreRequest as api } from "../shared/core-api.js?v=southstabr-core-api-v7";

const root = document.querySelector("#auth-app");

function removePublicOwnerShortcut() {
  const removeMatches = node => {
    if (!(node instanceof Element)) return;
    const label = [node.textContent, node.getAttribute("aria-label"), node.getAttribute("title")]
      .filter(Boolean).join(" ").replace(/\\s+/g, " ").trim();
    if (/administrator\\s*\\??[\\s\\S]*open\\s+southstabr\\s+control/i.test(label) ||
        /open\\s+southstabr\\s+control/i.test(label)) {
      node.remove();
    }
  };
  document.querySelectorAll("a,button,[role='link']").forEach(removeMatches);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        removeMatches(node);
        node.querySelectorAll?.("a,button,[role='link']").forEach(removeMatches);
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}
removePublicOwnerShortcut();
const path = location.pathname.replace(/\/+$/, "") || "/";
const isAccountRoute = path === "/account";
const isRegisterRoute = path === "/register";
const params = new URLSearchParams(location.search);
let plan = null;
let purchasablePlans = [];
let poll = null;
let polling = false;
let paymentDone = false;
let pollDelay = 5000;
let pendingInvitationCode = params.get("code") || "";
let registrationLanguageListener = null;
function stopRegistrationLanguageUpdates() {
  if (!registrationLanguageListener) return;
  window.removeEventListener("southstar:languagechange", registrationLanguageListener);
  registrationLanguageListener = null;
}

const el = selector => root.querySelector(selector);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const money = (cents, currency = "BRL") => new Intl.NumberFormat(
  document.documentElement.lang || "en-CA",
  { style: "currency", currency }
).format(Number(cents || 0) / 100);
const safeLink = value => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ["buy.stripe.com", "checkout.stripe.com"].includes(url.hostname);
  } catch {
    return false;
  }
};

function setMessage(value = "", kind = "") {
  const node = el("[data-message]");
  if (!node) return;
  node.textContent = value;
  node.dataset.kind = kind;
}

function setSubmitting(form, active, label) {
  const button = form?.querySelector('button[type="submit"]');
  if (!button) return;
  button.disabled = active;
  if (label) button.querySelector("[data-button-label]")?.replaceChildren(document.createTextNode(label));
  if (label && !button.querySelector("[data-button-label]")) {
    const text = button.childNodes[0];
    if (text?.nodeType === Node.TEXT_NODE) text.textContent = label + " ";
  }
}

function stopPaymentPolling() {
  if (poll) {
    clearTimeout(poll);
    poll = null;
  }
}

function schedulePaymentCheck(delay = pollDelay) {
  stopPaymentPolling();
  if (paymentDone || !el("#payment-title") || document.visibilityState === "hidden") return;
  poll = setTimeout(() => {
    poll = null;
    void checkPayment();
  }, delay);
}

function handlePaymentVisibility() {
  if (paymentDone || !el("#payment-title")) return;
  if (document.visibilityState === "hidden") stopPaymentPolling();
  else if (!poll && !polling) schedulePaymentCheck(1000);
}

document.addEventListener("visibilitychange", handlePaymentVisibility);

function setAuthMode(mode) {
  const query = new URLSearchParams(location.search);
  if (mode) query.set("mode", mode);
  else query.delete("mode");
  const suffix = query.toString();
  history.replaceState(history.state, "", "/account/" + (suffix ? "?" + suffix : ""));
}

function shell(content) {
  if (!String(content).includes("auth-register-layout")) stopRegistrationLanguageUpdates();
  root.innerHTML =
    '<div class="auth-experience">' +
      '<section class="auth-stage">' + content + '</section>' +
    '</div>';

  root.querySelectorAll("[data-mode]").forEach(control => {
    control.addEventListener("click", event => {
      event.preventDefault();
      const mode = control.dataset.mode;
      if (!["login", "register", "guest", "recover"].includes(mode)) return;
      setAuthMode(mode);
      if (mode === "login") login();
      else if (mode === "register") register();
      else if (mode === "guest") guest();
      else if (mode === "recover") recover();
    });
  });
}

function consentFields() {
  return '<div class="auth-consents">' +
    '<label><input name="termsAccepted" type="checkbox" required><span>I agree to the <a href="/terms/" target="_blank" rel="noopener noreferrer">Terms of Service</a>.</span></label>' +
    '<label><input name="privacyAccepted" type="checkbox" required><span>I acknowledge the <a href="/privacy/" target="_blank" rel="noopener noreferrer">Privacy Notice</a>.</span></label>' +
  '</div>';
}

function credentialFields(confirmPassword, familyGuest = false) {
  const maxUsername = familyGuest || !confirmPassword ? 50 : 24;
  const maxPassword = familyGuest || !confirmPassword ? 128 : 64;
  return '' +
    '<label for="auth-username">Username</label>' +
    '<input id="auth-username" name="username" autocomplete="username" minlength="3" maxlength="' + maxUsername + '" required placeholder="3–' + maxUsername + ' letters, numbers, . _ -">' +
    '<label for="auth-password">Password</label>' +
    '<input id="auth-password" name="password" type="password" autocomplete="' + (confirmPassword ? "new-password" : "current-password") + '" minlength="' + (confirmPassword ? "10" : "1") + '" maxlength="' + maxPassword + '" required placeholder="' + (confirmPassword ? "At least 10 characters" : "Enter your password") + '">' +
    (confirmPassword
      ? '<label for="auth-confirmation">Confirm password</label><input id="auth-confirmation" name="passwordConfirmation" type="password" autocomplete="new-password" minlength="10" maxlength="' + maxPassword + '" required placeholder="Re-enter your password">'
      : "");
}

function navigate(destination, replace = false) {
  // Keep the startup layer in place while the browser transfers to a protected route.
  window.__southstabrNavigationPending = true;
  if (replace) location.replace(destination);
  else location.assign(destination);
}

function adminEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function adminMfaCopy() {
  const locale = String(document.documentElement.lang || "en-CA").toLowerCase();
  if (locale.startsWith("pt")) return {
    setupTitle: "Proteja o acesso do Administrador.",
    setupIntro: "Adicione esta chave a um aplicativo autenticador. A chave e os códigos de recuperação aparecem apenas durante esta configuração. Guarde ambos em local privado.",
    recoveryTitle: "Códigos de recuperação de uso único",
    recoveryIntro: "Guarde estes dez códigos separadamente. Cada código só pode ser usado uma vez para recuperar o acesso.",
    recoverySaved: "Salvei os códigos em um local seguro.",
    recoveryRequired: "Confirme que salvou os códigos antes de ativar o autenticador.",
    recoveryCopy: "Copiar códigos de recuperação",
    recoveryCopied: "Códigos copiados. Guarde-os em local privado.",
    setupLabel: "Chave de configuração",
    loginTitle: "Confirme sua identidade.",
    loginIntro: "Digite o código do aplicativo autenticador ou um código de recuperação de uso único.",
    codeLabel: "Código do autenticador ou de recuperação",
    submitSetup: "Ativar autenticação",
    submitLogin: "Verificar e entrar",
    checking: "Verificando…",
    invalid: "Digite um código válido do autenticador ou de recuperação.",
    copy: "Copiar chave",
    copied: "Chave copiada. Guarde-a em local privado.",
    copyFailed: "Não foi possível copiar. Selecione e copie a chave manualmente.",
    setupHelp: "Se o aplicativo oferecer importação por link, você também pode abrir o link de configuração abaixo.",
    setupLink: "Abrir configuração do autenticador",
    cancel: "Voltar para a conta"
  };
  if (locale.startsWith("es")) return {
    setupTitle: "Protegé el acceso del Administrador.",
    setupIntro: "Agregá esta clave a una aplicación autenticadora. La clave y los códigos de recuperación se muestran solo durante esta configuración. Guardá ambos en un lugar privado.",
    recoveryTitle: "Códigos de recuperación de un solo uso",
    recoveryIntro: "Guardá estos diez códigos por separado. Cada código puede usarse una sola vez para recuperar el acceso.",
    recoverySaved: "Guardé los códigos en un lugar seguro.",
    recoveryRequired: "Confirmá que guardaste los códigos antes de activar el autenticador.",
    recoveryCopy: "Copiar códigos de recuperación",
    recoveryCopied: "Códigos copiados. Guardalos en un lugar privado.",
    setupLabel: "Clave de configuración",
    loginTitle: "Confirmá tu identidad.",
    loginIntro: "Ingresá el código de tu aplicación autenticadora o un código de recuperación de un solo uso.",
    codeLabel: "Código del autenticador o de recuperación",
    submitSetup: "Activar autenticación",
    submitLogin: "Verificar e ingresar",
    checking: "Verificando…",
    invalid: "Ingresá un código válido del autenticador o de recuperación.",
    copy: "Copiar clave",
    copied: "Clave copiada. Guardala en un lugar privado.",
    copyFailed: "No se pudo copiar. Seleccioná y copiá la clave manualmente.",
    setupHelp: "Si tu aplicación permite importar enlaces, también podés abrir el enlace de configuración.",
    setupLink: "Abrir configuración del autenticador",
    cancel: "Volver a la cuenta"
  };
  return {
    setupTitle: "Protect Administrator access.",
    setupIntro: "Add this key to an authenticator app. The key and recovery codes are shown only during setup. Store both somewhere private.",
    recoveryTitle: "One-time recovery codes",
    recoveryIntro: "Store these ten codes separately. Each code can be used once to recover access.",
    recoverySaved: "I saved these codes somewhere secure.",
    recoveryRequired: "Confirm that you saved the codes before enabling the authenticator.",
    recoveryCopy: "Copy recovery codes",
    recoveryCopied: "Recovery codes copied. Store them somewhere private.",
    setupLabel: "Setup key",
    loginTitle: "Verify your identity.",
    loginIntro: "Enter an authenticator code or a one-time recovery code.",
    codeLabel: "Authenticator or recovery code",
    submitSetup: "Enable authentication",
    submitLogin: "Verify and sign in",
    checking: "Verifying…",
    invalid: "Enter a valid authenticator or recovery code.",
    copy: "Copy setup key",
    copied: "Setup key copied. Store it somewhere private.",
    copyFailed: "Copy failed. Select and copy the key manually.",
    setupHelp: "If your authenticator supports import links, you can also open the setup link below.",
    setupLink: "Open authenticator setup",
    cancel: "Return to account sign-in"
  };
}

function collectAdminMfa(username, password, setup = null) {
  const copy = adminMfaCopy();
  const enrolling = Boolean(setup?.secret && setup?.otpauthUri);
  const recoveryCodes = Array.isArray(setup?.recoveryCodes) ? setup.recoveryCodes : [];
  const secretMarkup = enrolling
    ? '<div class="auth-mfa-setup">' +
        '<p class="auth-intro">' + adminEscape(copy.setupIntro) + '</p>' +
        '<label for="admin-mfa-secret">' + adminEscape(copy.setupLabel) + '</label>' +
        '<input id="admin-mfa-secret" type="text" readonly spellcheck="false" autocomplete="off" value="' + adminEscape(setup.secret) + '">' +
        '<button class="auth-secondary" id="admin-mfa-copy" type="button">' + adminEscape(copy.copy) + '</button>' +
        '<p class="auth-footnote">' + adminEscape(copy.setupHelp) + ' <a href="' + adminEscape(setup.otpauthUri) + '">' + adminEscape(copy.setupLink) + '</a></p>' +
        '<div class="auth-mfa-recovery">' +
          '<h2>' + adminEscape(copy.recoveryTitle) + '</h2>' +
          '<p class="auth-footnote">' + adminEscape(copy.recoveryIntro) + '</p>' +
          '<ol>' + recoveryCodes.map(code => '<li><code>' + adminEscape(code) + '</code></li>').join('') + '</ol>' +
          '<button class="auth-secondary" id="admin-mfa-copy-recovery" type="button">' + adminEscape(copy.recoveryCopy) + '</button>' +
          '<label class="auth-checkbox" for="admin-mfa-recovery-saved"><input id="admin-mfa-recovery-saved" type="checkbox" required> ' + adminEscape(copy.recoverySaved) + '</label>' +
        '</div>' +
      '</div>'
    : '';
  shell(
    '<section class="auth-card auth-card--login auth-card--admin-mfa">' +
      '<div class="auth-kicker">SOUTHSTABR CONTROL / SECURITY</div>' +
      '<h1>' + adminEscape(enrolling ? copy.setupTitle : copy.loginTitle) + '</h1>' +
      (!enrolling ? '<p class="auth-intro">' + adminEscape(copy.loginIntro) + '</p>' : '') +
      secretMarkup +
      '<form id="admin-mfa-form" novalidate>' +
        '<label for="admin-mfa-code">' + adminEscape(copy.codeLabel) + '</label>' +
        '<input id="admin-mfa-code" name="code" type="text" inputmode="text" autocomplete="one-time-code" minlength="6" maxlength="64" required aria-describedby="admin-mfa-message" placeholder="123456">' +
        '<button class="auth-primary" type="submit"><span data-button-label>' + adminEscape(enrolling ? copy.submitSetup : copy.submitLogin) + '</span><span aria-hidden="true">→</span></button>' +
        '<p class="auth-message" id="admin-mfa-message" data-message role="status" aria-live="polite"></p>' +
      '</form>' +
      '<div class="auth-switch-row"><a class="auth-text-button" href="/account/">' + adminEscape(copy.cancel) + '</a></div>' +
    '</section>'
  );

  const form = el("#admin-mfa-form");
  const codeField = form.elements.code;
  if (enrolling) {
    el("#admin-mfa-copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(setup.secret);
        setMessage(copy.copied, "success");
      } catch {
        el("#admin-mfa-secret").select();
        setMessage(copy.copyFailed, "error");
      }
    });
    el("#admin-mfa-copy-recovery").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(recoveryCodes.join("\n"));
        setMessage(copy.recoveryCopied, "success");
      } catch {
        setMessage(copy.copyFailed, "error");
      }
    });
  }
  codeField.focus();
  return new Promise(resolve => {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const code = String(codeField.value || "").trim();
      const validAuthenticatorCode = /^\d{6}$/.test(code);
      const validRecoveryCode = /^[A-Za-z0-9_-]{32,64}$/.test(code);
      if (!validAuthenticatorCode && !validRecoveryCode) {
        setMessage(copy.invalid, "error");
        codeField.focus();
        return;
      }
      if (enrolling && !el("#admin-mfa-recovery-saved").checked) {
        setMessage(copy.recoveryRequired, "error");
        return;
      }
      setSubmitting(form, true, copy.checking);
      try {
        const result = await api(
          enrolling ? "/admin/auth/mfa/activate" : "/admin/auth/login",
          { method: "POST", body: JSON.stringify({ username, password, code }) }
        );
        if (result?.mfaVerified !== true || result?.user?.role !== "admin") {
          throw new Error("The Obsidian service did not confirm a verified ADMIN session.");
        }
        resolve(result);
      } catch (error) {
        codeField.value = "";
        setMessage(error.message || "The authenticator code could not be verified.", "error");
        codeField.focus();
      } finally {
        setSubmitting(form, false, enrolling ? copy.submitSetup : copy.submitLogin);
      }
    });
  });
}

async function establishAdminSession(username, password) {
  const state = await api("/admin/auth/status");
  if (state.ownerIdentityReady !== true) {
    throw new Error("A identidade ADMIN protegida não foi confirmada pelo Obsidian.");
  }
  if (state.ownerConfigured !== true) {
    if (state.setupAvailable !== true) {
      throw new Error("A configuração ADMIN ainda não está disponível. Nenhuma sessão foi criada.");
    }
    const setup = await api("/admin/auth/bootstrap", {
      method: "POST",
      body: JSON.stringify({ username, password })
    });
    if (setup.mfaSetupRequired !== true || typeof setup.secret !== "string" || typeof setup.otpauthUri !== "string" || !Array.isArray(setup.recoveryCodes) || setup.recoveryCodes.length !== 10) {
      throw new Error("O Obsidian não confirmou uma configuração segura de MFA.");
    }
    return collectAdminMfa(username, password, setup);
  }
  return collectAdminMfa(username, password);
}

function login() {
  shell(
    '<section class="auth-card auth-card--login">' +
      '<div class="auth-kicker">SOUTHSTABR CORE / ACCOUNT</div>' +
      '<h1>Welcome back.</h1>' +
      '<p class="auth-intro">Sign in to continue to your personal Southstabr space.</p>' +
      (pendingInvitationCode ? '<p class="auth-message auth-invitation-notice" role="status">A Family invitation is waiting. Sign in to review the invitation and confirm the required terms before joining.</p>' : '') +
      '<form id="login-form" novalidate>' +
        credentialFields(false) +
        '<button class="auth-primary" type="submit"><span data-button-label>Sign in</span><span aria-hidden="true">→</span></button>' +
        '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
      '</form>' +
      '<div class="auth-links">' +
        '<a class="auth-text-button" href="/account/?mode=recover" data-mode="recover">Forgot your password?</a>' +
        '<a class="auth-text-button" href="/account/?mode=guest" data-mode="guest">Join a Family account</a>' +
      '</div>' +
      '<div class="auth-switch-row"><span>New to Southstabr?</span><a class="auth-create-link" href="/register/" data-mode="register">Create an account <span aria-hidden="true">→</span></a></div>' +
    '</section>'
  );

  const form = el("#login-form");
  const usernameField = form.elements.username;
  const passwordField = form.elements.password;
  const usernameIsValid = () => /^[A-Za-z0-9._-]{3,50}$/.test(usernameField.value.trim());
  const passwordIsValid = () => passwordField.value.length >= 1 && passwordField.value.length <= 128;
  usernameField.addEventListener("input", () => usernameField.setAttribute("aria-invalid", String(!usernameIsValid())));
  passwordField.addEventListener("input", () => passwordField.setAttribute("aria-invalid", String(!passwordIsValid())));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const username = usernameField.value.trim();
    const password = passwordField.value;
    const validUsername = usernameIsValid();
    const validPassword = passwordIsValid();
    usernameField.setAttribute("aria-invalid", String(!validUsername));
    passwordField.setAttribute("aria-invalid", String(!validPassword));
    if (!validUsername || !validPassword) {
      setMessage("Check your username and password.", "error");
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    setMessage("");
    setSubmitting(form, true, "Signing in…");
    try {
      const result = await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      if (!result?.user?.id || typeof result.user.username !== "string" || !result.user.username.trim()) {
        throw new Error("Southstabr could not confirm the signed-in account. Please try again.");
      }

      const continueAfterLogin = async () => {
        // The administrator uses the same primary account identity, then completes
        // the separate ADMIN verification at /admin/. Keep the customer session
        // intact so the private admin session can be confirmed server-side.
        if (result.user.role === "admin") {
          passwordField.value = "";
          await establishAdminSession(username, password);
          navigate("/admin/", true);
          return;
        }
        if (pendingInvitationCode) {
          await familyInvitationConfirmation(result.user, pendingInvitationCode);
          return;
        }
        navigate("/dashboard/", true);
      };

      if (result.recoveryCode) {
        revealRecoveryCode(result.recoveryCode, continueAfterLogin);
        return;
      }
      await continueAfterLogin();
    } catch (error) {
      if (error.code === "admin_auth_required" || error.code === "owner_auth_required") {
        try {
          passwordField.value = "";
          await establishAdminSession(username, password);
          navigate("/admin/", true);
          return;
        } catch (adminError) {
          passwordField.value = "";
          setMessage(adminError.message || "A sessão administrativa não pôde ser confirmada.", "error");
          return;
        }
      }
      setMessage(error.message || "Your username or password is incorrect.", "error");
    } finally {
      setSubmitting(form, false, "Sign in");
    }
  });
}

function familyInvitationConfirmation(profile, code) {
  const username = profile?.user?.username || profile?.username || "your account";
  const invitationCode = String(code || "").trim();

  shell(
    '<section class="auth-card auth-card--family-confirmation">' +
      '<div class="auth-kicker">SOUTHSTABR CORE / FAMILY ACCESS</div>' +
      '<h1>Review your Family invitation.</h1>' +
      '<p class="auth-intro">You are signed in as <strong>' + escapeHTML(username) + '</strong>. Review the invitation details and explicitly accept the current legal documents before joining.</p>' +
      '<div class="auth-account-summary" id="family-invitation-details">' +
        '<span>INVITATION STATUS</span><strong>Checking invitation…</strong>' +
        '<p>We will confirm that the owner’s Family membership is active before linking your account.</p>' +
      '</div>' +
      '<form id="family-invitation-form" novalidate>' +
        consentFields() +
        '<button class="auth-primary" type="submit" disabled><span data-button-label>Accept Family invitation</span><span aria-hidden="true">→</span></button>' +
        '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
      '</form>' +
      '<button class="auth-secondary" type="button" id="family-invitation-retry" hidden>Retry invitation verification</button>' +
      '<div class="auth-switch-row"><a class="auth-create-link" href="/account/">Return to account</a></div>' +
      '<div class="auth-secondary-links"><a class="auth-text-button" href="/account/?mode=guest" data-mode="guest">Use a different invitation</a></div>' +
    '</section>'
  );

  const form = el("#family-invitation-form");
  const submitButton = form.querySelector('button[type="submit"]');
  const retryButton = el("#family-invitation-retry");
  const details = el("#family-invitation-details");
  let verifiedInvitation = null;

  async function verifyInvitation() {
    verifiedInvitation = null;
    submitButton.disabled = true;
    if (retryButton) retryButton.hidden = true;
    details.querySelector("strong").textContent = "Checking invitation…";
    details.querySelector("p").textContent = "We are checking the invitation and the owner’s current Family membership.";
    setMessage("Checking the invitation…");

    try {
      const result = await api("/account/invitations/verify?code=" + encodeURIComponent(invitationCode));
      if (result.valid !== true || !result.ownerUsername) {
        const error = new Error(result.message || "This Family invitation could not be verified.");
        error.status = 404;
        throw error;
      }
      verifiedInvitation = result;
      details.querySelector("strong").textContent = result.ownerUsername + "’s Family account";
      details.querySelector("p").textContent =
        (result.planName ? result.planName + " · " : "") +
        "Invitation expires " + new Date(result.expiresAt).toLocaleDateString(document.documentElement.lang || "en-CA") + ".";
      submitButton.disabled = false;
      setMessage("Invitation verified. Review and accept both documents to continue.", "success");
    } catch (error) {
      const retryable = !Number.isInteger(error.status) || error.status >= 500 || [408,425,429].includes(error.status);
      details.querySelector("strong").textContent = retryable
        ? "Verification service unavailable"
        : "Invitation unavailable";
      details.querySelector("p").textContent = retryable
        ? "We could not verify the invitation right now. Nothing has been accepted; retry the check before continuing."
        : "The invitation may have expired, been revoked or no longer have an active Family membership.";
      if (retryButton && retryable) retryButton.hidden = false;
      setMessage(error.message || "The Family invitation could not be verified.", "error");
    }
  }

  retryButton?.addEventListener("click", async () => {
    retryButton.disabled = true;
    await verifyInvitation();
    if (retryButton.isConnected) retryButton.disabled = false;
  });
  void verifyInvitation();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!verifiedInvitation) {
      setMessage("Verify a valid Family invitation before continuing.", "error");
      return;
    }
    if (!form.elements.termsAccepted.checked || !form.elements.privacyAccepted.checked) {
      setMessage("Accept both the Terms of Service and Privacy Notice before joining.", "error");
      return;
    }

    setSubmitting(form, true, "Joining Family account…");
    try {
      const result = await api("/account/invitations/accept", {
        method: "POST",
        body: JSON.stringify({
          code: invitationCode,
          termsAccepted: true,
          privacyAccepted: true
        })
      });
      if (result.ok !== true) throw new Error("The Family invitation could not be accepted.");
      pendingInvitationCode = "";
      navigate("/dashboard/", true);
    } catch (error) {
      setMessage(error.message || "The Family invitation could not be accepted.", "error");
      setSubmitting(form, false, "Accept Family invitation");
    }
  });
}

async function register() {
  stopRegistrationLanguageUpdates();
  let cataloguePlans = [];
  let catalogueLoaded = false;
  let selectedPlan = null;
  let activeGroup = "individual";
  let registrationView = "plans";

  let locale = ["pt-BR","es-AR","en-CA"].includes(document.documentElement.lang)
    ? document.documentElement.lang : "en-CA";
  const copies = {
    "en-CA": {
      membershipType:"Membership type", chooseKicker:"MEMBERSHIP / 01", chooseTitle:"A membership that fits your life.", chooseIntro:"Start with how you want to use Southstabr. You can review the exact terms before creating your account.", individualMode:"One person, one personal space.", familyMode:"One shared space for the people you invite.", plansLabel:"AVAILABLE MEMBERSHIPS", priceLabel:"PRICE / 30 DAYS", selectionLabel:"YOUR SELECTION", selectionPrompt:"Choose a membership to see your selection here.", checkoutError:"We couldn’t prepare secure checkout. No payment has been started.", title:"Choose your plan.", intro:"Select a membership to continue.",
      individual:"Individual", family:"Family", individualCount:"INDIVIDUAL PLANS",
      familyCount:"FAMILY PLANS", selected:"SELECTED PLAN", available:"AVAILABLE",
      unavailable:"NOT AVAILABLE YET", unavailableMessage:"This plan is not available for purchase yet.", morePlans:"More plans", noPurchasable:"No plans in this category are available for purchase yet.",
      continue:"Continue", loading:"Loading membership plans…", empty:"No membership plans are currently available.",
      catalogueError:"The membership catalogue could not be loaded. No payment has been started.",
      monthly:"per 30 days", term:"30 days · one-time payment · manual renewal",
      individualDescription:"Individual access to {areas} areas.",
      familyDescription:"Shared access to {areas} areas for the paying owner plus up to {guests} additional invited {guestWord}.",
      friendsDescription:"Includes friend requests and favourites, with up to 10 friends.",
      already:"Already have an account?", signIn:"Sign in", familyPrompt:"Joining a Family account?", invitation:"I have a Family invitation",
      createTitle:"Create your account.", change:"Change plan", username:"Username", usernameHint:"3–24 letters, numbers, . _ -",
      password:"Password", passwordHint:"10–64 characters", confirm:"Confirm password",
      confirmHint:"Re-enter your password", terms:"I have read and agree to the", termsLink:"Terms of Service",
      privacy:"I have read and understand the", privacyLink:"Privacy Notice",
      consentHeading:"Review & accept",
      consentRequired:"2 required",
      consentOutcome:"After payment confirmation, your account will be created and governed by the Terms of Service.",
      payment:"Continue to secure payment",
      chooseError:"Choose a plan before continuing.", unavailableError:"This plan is not available for purchase yet.",
      credentialsError:"Check your username and password requirements.",
      mismatch:"Your password confirmation does not match.",
      consentError:"Accept both legal documents to continue.",
      preparing:"Preparing secure checkout…", planError:"Choose an available membership again before continuing.",
      days:"30 DAYS", oneTime:"One-time payment · manual renewal"
    },
    "pt-BR": {
      membershipType:"Tipo de assinatura", chooseKicker:"ASSINATURA / 01", chooseTitle:"Um espaço que acompanha sua vida.", chooseIntro:"Comece escolhendo como você quer usar a Southstabr. Você poderá revisar as condições antes de criar sua conta.", individualMode:"Um espaço pessoal, só seu.", familyMode:"Um espaço compartilhado com quem você convidar.", plansLabel:"ASSINATURAS DISPONÍVEIS", priceLabel:"VALOR / 30 DIAS", selectionLabel:"SUA ESCOLHA", selectionPrompt:"Escolha uma assinatura para ver o resumo aqui.", checkoutError:"Não foi possível preparar o pagamento seguro. Nenhuma cobrança foi iniciada.", title:"Escolha seu plano.", intro:"Selecione uma assinatura para continuar.",
      individual:"Individual", family:"Família", individualCount:"PLANOS INDIVIDUAIS",
      familyCount:"PLANOS FAMILIARES", selected:"PLANO SELECIONADO", available:"DISPONÍVEL",
      unavailable:"AINDA INDISPONÍVEL", unavailableMessage:"Este plano ainda não está disponível para contratação.", morePlans:"Mais planos", noPurchasable:"Ainda não há planos desta categoria disponíveis para contratação.",
      continue:"Continuar", loading:"Carregando planos…", empty:"Nenhum plano está disponível no momento.",
      catalogueError:"Não foi possível carregar os planos. Nenhum pagamento foi iniciado.",
      monthly:"a cada 30 dias", term:"30 dias · pagamento único · renovação manual",
      individualDescription:"Acesso individual a {areas} áreas.",
      familyDescription:"Acesso compartilhado a {areas} áreas para a pessoa titular pagante e até {guests} {guestWord} adicionais.",
      friendsDescription:"Inclui solicitações de amizade e favoritos, com limite de 10 amigos.",
      already:"Já possui uma conta?", signIn:"Entrar", familyPrompt:"Vai entrar em uma Família?", invitation:"Tenho um convite Família",
      createTitle:"Crie sua conta.", change:"Alterar plano", username:"Nome de usuário", usernameHint:"3–24 letras, números, . _ -",
      password:"Senha", passwordHint:"De 10 a 64 caracteres", confirm:"Confirmar senha",
      confirmHint:"Digite sua senha novamente", terms:"Li e concordo com os", termsLink:"Termos de Serviço",
      privacy:"Li e compreendo o", privacyLink:"Aviso de Privacidade",
      consentHeading:"Leia e aceite",
      consentRequired:"2 obrigatórios",
      consentOutcome:"Após a confirmação do pagamento, sua conta será criada e regida pelos Termos de Serviço.",
      payment:"Continuar para o pagamento seguro",
      chooseError:"Escolha um plano antes de continuar.", unavailableError:"Este plano ainda não está disponível para contratação.",
      credentialsError:"Verifique os requisitos do nome de usuário e da senha.",
      mismatch:"A confirmação da senha não corresponde.",
      consentError:"Aceite os dois documentos legais para continuar.",
      preparing:"Preparando o checkout seguro…", planError:"Escolha novamente um plano disponível para continuar.",
      days:"30 DIAS", oneTime:"Pagamento único · renovação manual"
    },
    "es-AR": {
      membershipType:"Tipo de membresía", chooseKicker:"MEMBRESÍA / 01", chooseTitle:"Un espacio que acompaña tu vida.", chooseIntro:"Empezá eligiendo cómo querés usar Southstabr. Podrás revisar las condiciones antes de crear tu cuenta.", individualMode:"Un espacio personal, solo tuyo.", familyMode:"Un espacio compartido con quienes invites.", plansLabel:"MEMBRESÍAS DISPONIBLES", priceLabel:"VALOR / 30 DÍAS", selectionLabel:"TU ELECCIÓN", selectionPrompt:"Elegí una membresía para ver el resumen acá.", checkoutError:"No pudimos preparar el pago seguro. No se inició ningún cobro.", title:"Elegí tu plan.", intro:"Elegí una membresía para continuar.",
      individual:"Individual", family:"Familia", individualCount:"PLANES INDIVIDUALES",
      familyCount:"PLANES FAMILIARES", selected:"PLAN SELECCIONADO", available:"DISPONIBLE",
      unavailable:"AÚN NO DISPONIBLE", unavailableMessage:"Este plan todavía no está disponible para contratar.", morePlans:"Más planes", noPurchasable:"Todavía no hay planes de esta categoría disponibles para contratar.",
      continue:"Continuar", loading:"Cargando planes…", empty:"No hay planes disponibles en este momento.",
      catalogueError:"No se pudo cargar el catálogo. No se inició ningún pago.",
      monthly:"cada 30 días", term:"30 días · pago único · renovación manual",
      individualDescription:"Acceso individual a {areas} áreas.",
      familyDescription:"Acceso compartido a {areas} áreas para la persona titular que paga y hasta {guests} {guestWord} adicionales.",
      friendsDescription:"Incluye solicitudes de amistad y favoritos, con un límite de 10 amigos.",
      already:"¿Ya tenés una cuenta?", signIn:"Iniciar sesión", familyPrompt:"¿Te sumás a una Familia?", invitation:"Tengo una invitación familiar",
      createTitle:"Creá tu cuenta.", change:"Cambiar plan", username:"Nombre de usuario", usernameHint:"3–24 letras, números, . _ -",
      password:"Contraseña", passwordHint:"De 10 a 64 caracteres", confirm:"Confirmar contraseña",
      confirmHint:"Volvé a ingresar tu contraseña", terms:"Leí y acepto los", termsLink:"Términos del Servicio",
      privacy:"Leí y comprendo el", privacyLink:"Aviso de Privacidad",
      consentHeading:"Leé y aceptá",
      consentRequired:"2 obligatorios",
      consentOutcome:"Una vez confirmado el pago, se creará tu cuenta y se regirá por los Términos del Servicio.",
      payment:"Continuar al pago seguro",
      chooseError:"Elegí un plan antes de continuar.", unavailableError:"Este plan todavía no está disponible para contratar.",
      credentialsError:"Revisá los requisitos del nombre de usuario y la contraseña.",
      mismatch:"La confirmación de contraseña no coincide.",
      consentError:"Aceptá ambos documentos legales para continuar.",
      preparing:"Preparando el pago seguro…", planError:"Volvé a elegir un plan disponible para continuar.",
      days:"30 DÍAS", oneTime:"Pago único · renovación manual"
    }
  };
  let copy = copies[locale] || copies["en-CA"];
  const t = key => copy[key] || key;
  const format = (key, values) => Object.keys(values).reduce(
    (value, name) => value.replace("{" + name + "}", String(values[name])), t(key)
  );
  const familyPlan = item => Number(item.family_seats || 0) > 0;
  const purchasable = item => item && item.is_active === true && item.is_purchasable === true &&
    Number.isSafeInteger(Number(item.price_cents)) && Number(item.price_cents) >= 100 &&
    item.currency === "BRL" && item.billing_interval === "monthly";
  const featureNumber = (item, key, fallback) => {
    const value = item.features && item.features[key];
    const number = Number(value && typeof value === "object" && "value" in value ? value.value : value);
    return Number.isFinite(number) && number >= 0 ? number : fallback;
  };
  const planName = item => item.localized_names?.[locale] || item.name;
  const planDescription = item => {
    const areas = featureNumber(item, "areas.total_limit",
      featureNumber(item, "areas.individual_limit", Array.isArray(item.system_codes) ? item.system_codes.length : 0));
    const base = familyPlan(item)
      ? (() => {
          const guests = Math.max(0, Number(item.family_seats) || 0);
          const guestWord = locale === "pt-BR"
            ? (guests === 1 ? "convidado" : "convidados")
            : locale === "es-AR"
              ? (guests === 1 ? "invitado" : "invitados")
              : (guests === 1 ? "guest" : "guests");
          return format("familyDescription", { areas: areas || "—", guests, guestWord });
        })()
      : format("individualDescription", { areas: areas || "—" });
    return item.features?.["social.friends"] === true
      ? base + " " + t("friendsDescription")
      : base;
  };

  function renderPlanCards() {
    const visiblePlans = cataloguePlans.filter(item => familyPlan(item) === (activeGroup === "family"));
    const container = el("#auth-plan-options");
    if (!container) return;

    const planCard = item => {
      const isSelected = selectedPlan?.id === item.id;
      const isAvailable = purchasable(item);
      const index = String(visiblePlans.indexOf(item) + 1).padStart(2, "0");
      return '<label class="auth-plan-choice' + (isSelected ? ' is-selected' : '') +
        (isAvailable ? ' is-available' : ' is-unavailable') + '"' +
        (!isAvailable ? ' aria-disabled="true"' : '') + '>' +
        '<input type="radio" name="planChoice" value="' + escapeHTML(item.id) + '" ' +
          (isSelected ? 'checked ' : '') + (!isAvailable ? 'disabled ' : '') +
          'aria-label="' + escapeHTML(planName(item)) + '">' +
        '<span class="auth-plan-number" aria-hidden="true">' + index + '</span>' +
        '<span class="auth-plan-choice-copy">' +
          '<span class="auth-plan-choice-topline"><strong>' + escapeHTML(planName(item)) + '</strong>' +
            (!isAvailable ? '<span class="auth-plan-status">' + escapeHTML(t("unavailable")) + '</span>' : '') +
          '</span>' +
          '<small class="auth-plan-description">' + escapeHTML(planDescription(item)) + '</small>' +
        '</span>' +
        '<span class="auth-plan-price">' + escapeHTML(money(item.price_cents, item.currency)) +
          '<small>' + escapeHTML(t("monthly")) + '</small></span>' +
        '<span class="auth-plan-check" aria-hidden="true">↗</span>' +
      '</label>';
    };
    const availablePlans = visiblePlans.filter(purchasable);
    const unavailablePlans = visiblePlans.filter(item => !purchasable(item));
    const availableMarkup = availablePlans.length
      ? '<div class="auth-plan-grid">' + availablePlans.map(planCard).join("") + '</div>'
      : '<p class="auth-plan-empty">' + escapeHTML(t("noPurchasable")) + '</p>';
    const unavailableMarkup = unavailablePlans.length
      ? '<details class="auth-plan-unavailable"><summary><span>' + escapeHTML(t("morePlans")) +
        '</span><b>' + unavailablePlans.length + '</b></summary>' +
        '<div class="auth-plan-grid auth-plan-grid--unavailable">' +
          unavailablePlans.map(planCard).join("") +
        '</div></details>'
      : '';
    container.innerHTML = availableMarkup + unavailableMarkup;

    const selectionName = el("[data-selected-name]");
    const selectionPrice = el("[data-selected-price]");
    const selectionHint = el("[data-selection-hint]");
    const continueButton = el('#plan-select-form button[type="submit"]');
    const message = el("[data-message]");
    const syncSelection = () => {
      const validSelection = Boolean(selectedPlan && purchasable(selectedPlan));
      if (selectionName) selectionName.textContent = validSelection ? planName(selectedPlan) : "";
      if (selectionPrice) selectionPrice.textContent = validSelection
        ? money(selectedPlan.price_cents, selectedPlan.currency) : "";
      if (selectionHint) selectionHint.textContent = validSelection ? t("oneTime") : t("selectionPrompt");
      if (continueButton) continueButton.disabled = !purchasable(selectedPlan);
      if (message) {
        message.textContent = selectedPlan && !validSelection ? t("unavailableMessage") : "";
        message.dataset.kind = selectedPlan && !validSelection ? "info" : "";
      }
    };
    syncSelection();

    container.querySelectorAll('input[name="planChoice"]').forEach(input => {
      input.addEventListener("change", () => {
        selectedPlan = cataloguePlans.find(item => item.id === input.value) || null;
        container.querySelectorAll(".auth-plan-choice").forEach(choice => {
          const choiceInput = choice.querySelector('input[name="planChoice"]');
          choice.classList.toggle("is-selected", Boolean(choiceInput?.checked));
        });
        syncSelection();
      });
    });
  }

  function registrationAccessLinks() {
    return '<nav class="auth-access-links" aria-label="Account access">' +
      '<div class="auth-access-item">' +
        '<span>' + escapeHTML(t("already")) + '</span>' +
        '<a href="/account/" data-mode="login">' + escapeHTML(t("signIn")) + '</a>' +
      '</div>' +
      '<div class="auth-access-item">' +
        '<span>' + escapeHTML(t("familyPrompt")) + '</span>' +
        '<a href="/account/?mode=guest" data-mode="guest">' + escapeHTML(t("invitation")) + '</a>' +
      '</div>' +
    '</nav>';
  }

  function showPlanSelection(loading = false, message = "") {
    registrationView = "plans";
    shell(
      '<div class="auth-register-layout auth-register-layout--plans">' +
        '<section class="auth-register-panel auth-register-panel--plan-picker">' +
          '<div class="auth-plan-masthead">' +
            '<div class="auth-plan-index"><span>' + escapeHTML(t("chooseKicker")) + '</span><span aria-hidden="true">✳</span></div>' +
            '<div class="auth-plan-intro">' +
              '<h1>' + escapeHTML(t("chooseTitle")) + '</h1>' +
              '<p>' + escapeHTML(t("chooseIntro")) + '</p>' +
            '</div>' +
            '<div class="auth-plan-emblem" aria-hidden="true"><span></span><i></i></div>' +
          '</div>' +
          '<form id="plan-select-form" novalidate>' +
            '<div class="auth-plan-switcher">' +
              '<span class="auth-plan-switcher-label">' + escapeHTML(t("membershipType")) + '</span>' +
              '<div class="auth-plan-tabs" role="group" aria-label="' + escapeHTML(t("membershipType")) + '">' +
                '<button type="button" aria-pressed="' + (activeGroup === "individual") +
                  '" class="auth-plan-tab' + (activeGroup === "individual" ? ' is-active' : '') +
                  '" data-plan-group="individual"><span class="auth-plan-tab-title">' + escapeHTML(t("individual")) +
                  '</span><small>' + escapeHTML(t("individualMode")) + '</small><span class="auth-plan-tab-arrow" aria-hidden="true">↗</span></button>' +
                '<button type="button" aria-pressed="' + (activeGroup === "family") +
                  '" class="auth-plan-tab' + (activeGroup === "family" ? ' is-active' : '') +
                  '" data-plan-group="family"><span class="auth-plan-tab-title">' + escapeHTML(t("family")) +
                  '</span><small>' + escapeHTML(t("familyMode")) + '</small><span class="auth-plan-tab-arrow" aria-hidden="true">↗</span></button>' +
              '</div>' +
            '</div>' +
            '<div class="auth-plan-list-heading"><span>' + escapeHTML(t("plansLabel")) + '</span><span>' + escapeHTML(t("priceLabel")) + '</span></div>' +
            '<div class="auth-plan-options" id="auth-plan-options" role="region" aria-label="' + escapeHTML(t("plansLabel")) + '" aria-live="polite">' +
              (loading ? '<p class="auth-loading">' + escapeHTML(t("loading")) + '</p>' : '') +
            '</div>' +
            '<div class="auth-plan-actions">' +
              '<div class="auth-plan-selection" aria-live="polite">' +
                '<span class="auth-plan-selection-label">' + escapeHTML(t("selectionLabel")) + '</span>' +
                '<strong data-selected-name></strong>' +
                '<small data-selection-hint>' + escapeHTML(t("selectionPrompt")) + '</small>' +
                '<span class="auth-plan-selection-price" data-selected-price></span>' +
              '</div>' +
              '<div class="auth-plan-action-side">' +
                '<span class="auth-billing-note">' + escapeHTML(t("term")) + '</span>' +
                '<button class="auth-primary" type="submit" disabled><span data-button-label>' +
                  escapeHTML(t("continue")) + '</span><span aria-hidden="true">→</span></button>' +
              '</div>' +
            '</div>' +
            '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
          '</form>' +
        '</section>' +
        '<section class="auth-register-panel auth-register-panel--alternatives">' +
          registrationAccessLinks() +
        '</section>' +
      '</div>'
    );

    if (loading) return;
    if (!cataloguePlans.length) {
      const container = el("#auth-plan-options");
      if (container) container.innerHTML = '<p class="auth-plan-empty">' + escapeHTML(t("empty")) + '</p>';
      setMessage(message || t("catalogueError"), "error");
      return;
    }

    renderPlanCards();
    el("#plan-select-form")?.querySelectorAll("[data-plan-group]").forEach(button => {
      button.addEventListener("click", () => {
        activeGroup = button.dataset.planGroup;
        selectedPlan = null;
        showPlanSelection();
      });
    });

    const form = el("#plan-select-form");
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!selectedPlan) {
        setMessage(t("chooseError"), "error");
        return;
      }
      if (!purchasable(selectedPlan)) {
        setMessage(t("unavailableError"), "error");
        return;
      }
      plan = selectedPlan;
      showRegistrationDetails();
    });
    if (message) setMessage(message, "error");
  }

  function registrationCredentials() {
    return '<div class="auth-field">' +
      '<label for="auth-username">' + escapeHTML(t("username")) + '</label>' +
      '<input id="auth-username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="24" pattern="[A-Za-z0-9._-]{3,24}" required placeholder="' + escapeHTML(t("usernameHint")) + '">' +
      '</div>' +
      '<div class="auth-field">' +
      '<label for="auth-password">' + escapeHTML(t("password")) + '</label>' +
      '<input id="auth-password" name="password" type="password" autocomplete="new-password" minlength="10" maxlength="64" required placeholder="' + escapeHTML(t("passwordHint")) + '">' +
      '</div>' +
      '<div class="auth-field">' +
      '<label for="auth-confirmation">' + escapeHTML(t("confirm")) + '</label>' +
      '<input id="auth-confirmation" name="passwordConfirmation" type="password" autocomplete="new-password" minlength="10" maxlength="64" required placeholder="' + escapeHTML(t("confirmHint")) + '">' +
      '</div>';
  }

  function registrationConsents() {
    return '<fieldset class="auth-consents auth-consents--registration">' +
      '<legend class="auth-consents-legend">' +
        '<span>' + escapeHTML(t("consentHeading")) + '</span>' +
        '<span class="auth-consents-required">' + escapeHTML(t("consentRequired")) + '</span>' +
      '</legend>' +
      '<label class="auth-consent-row">' +
        '<input id="auth-terms-consent" name="termsAccepted" type="checkbox" required aria-describedby="auth-consent-outcome">' +
        '<span class="auth-consent-copy">' + escapeHTML(t("terms")) +
          ' <a href="/terms/" target="_blank" rel="noopener noreferrer">' + escapeHTML(t("termsLink")) + '</a>.</span>' +
      '</label>' +
      '<label class="auth-consent-row">' +
        '<input id="auth-privacy-consent" name="privacyAccepted" type="checkbox" required aria-describedby="auth-consent-outcome">' +
        '<span class="auth-consent-copy">' + escapeHTML(t("privacy")) +
          ' <a href="/privacy/" target="_blank" rel="noopener noreferrer">' + escapeHTML(t("privacyLink")) + '</a>.</span>' +
      '</label>' +
      '<p id="auth-consent-outcome" class="auth-consent-outcome">' +
        '<span class="auth-consent-note-mark" aria-hidden="true"></span>' +
        '<span>' + escapeHTML(t("consentOutcome")) + '</span>' +
      '</p>' +
    '</fieldset>';
  }

  function showRegistrationDetails(draft = null) {
    registrationView = "details";
    shell(
      '<div class="auth-register-layout auth-register-layout--details">' +
        '<section id="auth-plan" class="auth-register-panel auth-register-panel--selected-plan">' +
          '<div class="auth-selected-plan-heading">' +
            '<h1 class="auth-register-heading">' + escapeHTML(t("createTitle")) + '</h1>' +
            '<button class="auth-text-button auth-plan-change" type="button" id="back-to-plans">' + escapeHTML(t("change")) + '</button>' +
          '</div>' +
          '<div class="auth-selected-plan-copy">' +
            '<span class="auth-selected-plan-label">' + escapeHTML(t("selected")) + '</span>' +
            '<strong class="auth-plan-summary-name">' + escapeHTML(planName(plan)) + '</strong>' +
            '<b class="auth-plan-summary-price">' + escapeHTML(money(plan.price_cents, plan.currency)) + '</b>' +
            '<small>' + escapeHTML(t("term")) + '</small>' +
          '</div>' +
        '</section>' +
        '<form id="register-form" class="auth-register-panel auth-register-panel--form" novalidate>' +
          '<div class="auth-credentials">' + registrationCredentials() + '</div>' +
          registrationConsents() +
          '<button class="auth-primary" type="submit"><span data-button-label>' + escapeHTML(t("payment")) +
            '</span><span aria-hidden="true">→</span></button>' +
          '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
          registrationAccessLinks() +
        '</form>' +
      '</div>'
    );

    el("#back-to-plans")?.addEventListener("click", () => {
      selectedPlan = plan;
      activeGroup = familyPlan(plan) ? "family" : "individual";
      showPlanSelection();
    });

    const form = el("#register-form");
    if (draft) {
      form.elements.username.value = draft.username;
      form.elements.password.value = draft.password;
      form.elements.passwordConfirmation.value = draft.passwordConfirmation;
      form.elements.termsAccepted.checked = draft.termsAccepted;
      form.elements.privacyAccepted.checked = draft.privacyAccepted;
      if (draft.submitDisabled) setSubmitting(form, true, t("preparing"));
    }
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const username = form.elements.username.value.trim();
      let password = form.elements.password.value;
      const confirmation = form.elements.passwordConfirmation.value;

      if (!plan || !cataloguePlans.some(item => item.id === plan.id && purchasable(item))) {
        setMessage(t("planError"), "error");
        return;
      }
      if (!/^[A-Za-z0-9._-]{3,24}$/.test(username) ||
          password.length < 10 || password.length > 64 || password !== confirmation) {
        setMessage(password !== confirmation ? t("mismatch") : t("credentialsError"), "error");
        return;
      }
      if (!form.elements.termsAccepted.checked || !form.elements.privacyAccepted.checked) {
        setMessage(t("consentError"), "error");
        return;
      }

      setMessage("");
      setSubmitting(form, true, t("preparing"));
      try {
        const result = await api("/checkout/create", {
          method: "POST",
          body: JSON.stringify({
            username,
            password,
            passwordConfirmation: confirmation,
            planId: plan.id,
            termsAccepted: true,
            privacyAccepted: true,
            termsVersion: "legal-20261230-r5",
            privacyVersion: "legal-20261230-r5"
          })
        });
        if (result.status !== "awaiting_payment") {
          throw new Error("The payment session could not be prepared.");
        }
        payment();
      } catch (error) {
        setMessage(t("checkoutError"), "error");
        setSubmitting(el("#register-form") || form, false, t("payment"));
      }
    });
  }

  function captureRegistrationDraft() {
    const form = el("#register-form");
    if (!form) return null;
    return {
      username: form.elements.username.value,
      password: form.elements.password.value,
      passwordConfirmation: form.elements.passwordConfirmation.value,
      termsAccepted: Boolean(form.elements.termsAccepted.checked),
      privacyAccepted: Boolean(form.elements.privacyAccepted.checked),
      submitDisabled: Boolean(form.querySelector('button[type="submit"]')?.disabled)
    };
  }

  registrationLanguageListener = () => {
    const nextLocale = ["pt-BR","es-AR","en-CA"].includes(document.documentElement.lang)
      ? document.documentElement.lang : "en-CA";
    if (!copies[nextLocale] || nextLocale === locale) return;
    const draft = registrationView === "details" ? captureRegistrationDraft() : null;
    locale = nextLocale;
    copy = copies[locale];
    if (!catalogueLoaded) return;
    if (registrationView === "details" && plan) showRegistrationDetails(draft);
    else showPlanSelection();
  };
  window.addEventListener("southstar:languagechange", registrationLanguageListener);

  showPlanSelection(true);
  api("/plans").then(result => {
    cataloguePlans = (result.plans || [])
      .filter(item => item && item.is_active === true &&
        typeof item.id === "string" && item.id.length > 0 &&
        Number.isSafeInteger(Number(item.price_cents)) && Number(item.price_cents) >= 100 &&
        item.currency === "BRL" && item.billing_interval === "monthly")
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
    catalogueLoaded = true;
    showPlanSelection();
  }).catch(error => {
    cataloguePlans = [];
    catalogueLoaded = true;
    showPlanSelection(false, t("catalogueError"));
  });
}
function guest() {
  const code = params.get("code") || "";
  shell(
    '<section class="auth-card auth-card--guest">' +
      '<div class="auth-kicker">SOUTHSTABR CORE / FAMILY ACCESS</div>' +
      '<h1>Join a Family account.</h1>' +
      '<p class="auth-intro">A guest account must be linked to an active Family membership. It cannot be created as a separate individual account.</p>' +
      '<form id="guest-form" novalidate>' +
        '<label for="invite-code">Invitation code</label>' +
        '<input id="invite-code" name="code" required minlength="32" maxlength="128" value="' + escapeHTML(code) + '" placeholder="Paste your Family invitation code">' +
        '<p class="auth-message" id="guest-invitation-status" role="status" aria-live="polite">The invitation is checked before a guest account is created.</p>' +
        credentialFields(true, true) +
        consentFields() +
        '<button class="auth-primary" type="submit"><span data-button-label>Create guest account</span><span aria-hidden="true">→</span></button>' +
        '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
      '</form>' +
      '<div class="auth-switch-row"><span>Not joining a family?</span><a class="auth-create-link" href="/account/?mode=register" data-mode="register">Create an individual account</a></div>' +
      '<div class="auth-secondary-links"><a class="auth-text-button" id="guest-signin-link" href="/account/" data-mode="login">Already have an account? Sign in to accept the invitation</a></div>' +
    '</section>'
  );

  const form = el("#guest-form");
  const invitationInput = form.elements.code;
  const signInLink = el("#guest-signin-link");
  const updateSignInLink = () => {
    const value = invitationInput.value.trim();
    signInLink.href = value
      ? "/account/?code=" + encodeURIComponent(value)
      : "/account/";
  };
  invitationInput.addEventListener("input", updateSignInLink);
  updateSignInLink();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const invitation = invitationInput.value.trim();
    const username = form.elements.username.value.trim();
    const password = form.elements.password.value;
    const confirmation = form.elements.passwordConfirmation.value;

    if (invitation.length < 32 || invitation.length > 128 ||
        !/^[A-Za-z0-9._-]{3,50}$/.test(username) ||
        password.length < 10 || password.length > 128 || password !== confirmation) {
      setMessage("Check the invitation code and account details.", "error");
      return;
    }
    if (!form.elements.termsAccepted.checked || !form.elements.privacyAccepted.checked) {
      setMessage("Accept both legal documents before joining.", "error");
      return;
    }

    setMessage("");
    setSubmitting(form, true, "Checking invitation…");
    try {
      try {
        const verification = await api("/account/invitations/verify?code=" + encodeURIComponent(invitation));
        if (verification.valid !== true) {
          const error = new Error(verification.message || "This invitation is no longer available.");
          error.status = 404;
          throw error;
        }
        const invitationStatus = el("#guest-invitation-status");
        if (invitationStatus) {
          invitationStatus.textContent = "Invitation from " + verification.ownerUsername + " verified. Creating your guest account…";
        }
      } catch (verificationError) {
        if (verificationError.status !== 404) throw verificationError;
        const invitationStatus = el("#guest-invitation-status");
        if (invitationStatus) {
          invitationStatus.textContent = "The invitation may have been accepted during an earlier attempt. The secure account service will verify it before creating or resuming the guest account.";
        }
      }
      setSubmitting(form, true, "Creating guest account…");
      const result = await api("/account/invitations/register", {
        method: "POST",
        body: JSON.stringify({
          code: invitation,
          username,
          password,
          passwordConfirmation: confirmation,
          termsAccepted: true,
          privacyAccepted: true
        })
      });
      if (result.status !== "active" || result.ok !== true) {
        throw new Error("The guest account could not be confirmed.");
      }
      pendingInvitationCode = "";
      navigate("/dashboard/", true);
    } catch (error) {
      setMessage(error.message || "The Family invitation could not be accepted.", "error");
      setSubmitting(form, false, "Create guest account");
    }
  });
}

function recoveryCodeConfirmation(recoveryCode) {
  let oneTimeCode = recoveryCode;
  const locale = document.documentElement.lang || "en-CA";
  const copy = locale === "pt-BR" ? {
    title: "Salve seu novo código de recuperação.",
    intro: "Este código substitui o que você acabou de usar. Ele será exibido apenas uma vez. Guarde-o em um local privado e offline; não será salvo neste navegador.",
    label: "Novo código de recuperação",
    copy: "Copiar código",
    copied: "Código copiado. Guarde-o em um local privado e offline.",
    fallback: "Selecione e copie o código manualmente.",
    continue: "Salvei meu código",
    after: "Sua senha principal foi redefinida. Entre com a nova senha; o acesso administrativo usará essa mesma senha."
  } : locale === "es-AR" ? {
    title: "Guardá tu nuevo código de recuperación.",
    intro: "Este código reemplaza al que acabás de usar. Se mostrará una sola vez. Guardalo en un lugar privado y sin conexión; no se almacenará en este navegador.",
    label: "Nuevo código de recuperación",
    copy: "Copiar código",
    copied: "Código copiado. Guardalo en un lugar privado y sin conexión.",
    fallback: "Seleccioná y copiá el código manualmente.",
    continue: "Guardé mi código",
    after: "Tu contraseña principal fue restablecida. Ingresá con la nueva contraseña; el acceso administrativo usará esa misma contraseña."
  } : {
    title: "Save your new recovery code.",
    intro: "This code replaces the one you just used. It is shown only once. Keep it somewhere private and offline; it is not stored in this browser.",
    label: "New recovery code",
    copy: "Copy recovery code",
    copied: "Recovery code copied. Store it somewhere private and offline.",
    fallback: "Select and copy the recovery code manually.",
    continue: "I saved my recovery code",
    after: "Your primary password was reset. Sign in with the new password; ADMIN access will use that same account password."
  };
  shell(
    '<section class="auth-card auth-card--login">' +
      '<div class="auth-kicker">ACCOUNT RECOVERY / ONE-TIME CODE</div>' +
      '<h1>' + escapeHTML(copy.title) + '</h1>' +
      '<p class="auth-intro">' + escapeHTML(copy.intro) + '</p>' +
      '<label for="replacement-recovery-code">' + escapeHTML(copy.label) + '</label>' +
      '<input id="replacement-recovery-code" type="text" readonly spellcheck="false" autocomplete="off" value="' + escapeHTML(oneTimeCode) + '">' +
      '<button class="auth-primary" id="copy-recovery-code" type="button"><span>' + escapeHTML(copy.copy) + '</span><span aria-hidden="true">↗</span></button>' +
      '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
      '<button class="auth-text-button" id="continue-after-recovery" type="button">' + escapeHTML(copy.continue) + '</button>' +
    '</section>'
  );
  const field = el("#replacement-recovery-code");
  el("#copy-recovery-code").addEventListener("click", async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(oneTimeCode);
      } else {
        field.select();
        document.execCommand("copy");
      }
      setMessage(copy.copied, "success");
    } catch {
      field.select();
      setMessage(copy.fallback, "error");
    }
  });
  el("#continue-after-recovery").addEventListener("click", () => {
    oneTimeCode = "";
    field.value = "";
    setAuthMode("login");
    login();
    setMessage(copy.after, "success");
  });
}

function recover() {
  shell(
    '<section class="auth-card auth-card--recovery">' +
      '<div class="auth-kicker">ACCOUNT SECURITY / RECOVERY</div>' +
      '<h1>Recover your account.</h1>' +
      '<p class="auth-intro">Use the one-time recovery code you saved when signing in. A successful reset signs out every active session.</p>' +
      '<form id="recovery-form" novalidate>' +
        '<label for="recovery-username">Username</label>' +
        '<input id="recovery-username" name="username" autocomplete="username" required minlength="3" maxlength="50" placeholder="Your username">' +
        '<label for="recovery-code">Recovery code</label>' +
        '<input id="recovery-code" name="recoveryCode" autocomplete="off" required maxlength="100" spellcheck="false" placeholder="Paste your recovery code">' +
        '<label for="recovery-password">New password</label>' +
        '<input id="recovery-password" name="password" type="password" autocomplete="new-password" minlength="10" maxlength="128" required placeholder="At least 10 characters">' +
        '<label for="recovery-confirmation">Confirm new password</label>' +
        '<input id="recovery-confirmation" name="passwordConfirmation" type="password" autocomplete="new-password" minlength="10" maxlength="128" required placeholder="Re-enter your password">' +
        '<button class="auth-primary" type="submit"><span data-button-label>Reset password</span><span aria-hidden="true">→</span></button>' +
        '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
      '</form>' +
      '<div class="auth-switch-row"><span>Remembered your password?</span><a class="auth-create-link" href="/account/" data-mode="login">Back to sign in</a></div>' +
    '</section>'
  );

  const form = el("#recovery-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const username = form.elements.username.value.trim();
    const recoveryCode = form.elements.recoveryCode.value.trim();
    const password = form.elements.password.value;
    const confirmation = form.elements.passwordConfirmation.value;

    if (!/^[A-Za-z0-9._-]{3,50}$/.test(username) ||
        !/^[A-Za-z0-9_-]{40,100}$/.test(recoveryCode) ||
        password.length < 10 || password.length > 128 || password !== confirmation) {
      setMessage("Check the recovery details and password confirmation.", "error");
      return;
    }

    setMessage("");
    setSubmitting(form, true, "Resetting password…");
    try {
      const result = await api("/auth/recovery/reset", {
        method: "POST",
        body: JSON.stringify({ username, recoveryCode, password, passwordConfirmation: confirmation })
      });
      if (typeof result.recoveryCode === "string" && result.recoveryCode.length >= 40) {
        recoveryCodeConfirmation(result.recoveryCode);
        return;
      }
      throw new Error("The password was reset, but the replacement recovery code was not confirmed. Contact the owner before continuing.");
    } catch (error) {
      setMessage(error.message || "The recovery code could not be verified.", "error");
      setSubmitting(form, false, "Reset password");
    }
  });
}

function payment() {
  stopPaymentPolling();
  paymentDone = false;
  shell(
    '<section class="auth-card auth-card--payment">' +
      '<div class="auth-kicker">SECURE CHECKOUT / MEMBERSHIP</div>' +
      '<h1 id="payment-title">Complete your payment.</h1>' +
      '<p class="auth-intro" id="payment-copy">Your one-time ' + escapeHTML(plan?.name || "membership") + ' payment grants ' + (Number(plan?.access_days) > 0 ? Number(plan.access_days) : 30) + ' days of access.</p>' +
      '<div class="auth-plan">' +
        '<span>AMOUNT DUE</span>' +
        '<strong id="payment-amount">R$ 15,00</strong>' +
        '<small>30 days · manual renewal</small>' +
      '</div>' +
      '<a id="checkout-link" class="auth-primary auth-checkout" href="#" target="_blank" rel="noopener noreferrer" hidden>Open Stripe checkout <span aria-hidden="true">↗</span></a>' +
      '<button class="auth-secondary" type="button" id="check-payment">Check payment status</button>' +
      '<p class="auth-message" data-message role="status" aria-live="polite">Waiting for Stripe confirmation…</p>' +
      '<p class="auth-footnote">Southstabr activates access only after its backend verifies Stripe’s signed payment confirmation. Opening Checkout is not proof of payment.</p>' +
      '<div class="auth-switch-row"><a class="auth-text-button" href="/account/">Return to sign in</a></div>' +
    '</section>'
  );

  pollDelay = 5000;
  el("#check-payment").addEventListener("click", () => {
    stopPaymentPolling();
    pollDelay = 5000;
    void checkPayment();
  });
  void checkPayment();
}

async function checkPayment() {
  if (polling || paymentDone || document.visibilityState === "hidden") return;
  polling = true;
  try {
    const result = await api("/payments/current");
    if (el("#payment-amount")) {
      el("#payment-amount").textContent = money(result.amountCents, result.currency);
    }

    if (result.status === "approved") {
      paymentDone = true;
      stopPaymentPolling();
      el("#payment-title").textContent = "Payment confirmed.";
      el("#payment-copy").textContent = "Your " + (plan?.name || "membership") + " membership is active for " + (Number(plan?.access_days) > 0 ? Number(plan.access_days) : 30) + " days.";
      try {
        const recovery = await api("/auth/recovery/create", { method: "POST", body: "{}" });
        if (recovery.recoveryCode) {
          revealRecoveryCode(recovery.recoveryCode, () => navigate("/dashboard/", true));
          return;
        }
      } catch {
        // Recovery codes are optional to successful payment activation.
      }
      navigate("/dashboard/", true);
      return;
    }

    if (result.status === "pending" && safeLink(result.checkoutUrl)) {
      const link = el("#checkout-link");
      link.href = result.checkoutUrl;
      link.hidden = false;
      setMessage("Stripe checkout is ready. Complete payment in the secure Stripe window.");
    } else if (result.status === "preparing") {
      setMessage("Your Stripe checkout is being prepared. This page will keep checking.");
    } else if (result.status === "expired" || result.status === "unavailable") {
      paymentDone = true;
      stopPaymentPolling();
      setMessage("This payment is no longer awaiting confirmation. Return to membership registration.", "error");
    } else if (result.status === "pending") {
      setMessage("The checkout address could not be validated. Do not enter payment details on an unverified page.", "error");
    }
  } catch (error) {
    if (error.status === 401) {
      paymentDone = true;
      stopPaymentPolling();
      setMessage("Your payment session expired. Sign in to check your account.", "error");
    } else if (error.status === 404) {
      paymentDone = true;
      stopPaymentPolling();
      setMessage("No pending payment could be found for this registration. Return to account creation.", "error");
    } else {
      setMessage("Connection interrupted. Southstabr will keep checking.", "error");
    }
  } finally {
    polling = false;
    if (!paymentDone && el("#payment-title") && document.visibilityState !== "hidden") {
      pollDelay = Math.min(Math.round(pollDelay * 1.7), 60000);
      schedulePaymentCheck(pollDelay);
    }
  }
}

function revealRecoveryCode(code, next) {
  stopPaymentPolling();
  shell(
    '<section class="auth-card auth-card--recovery-code">' +
      '<div class="auth-kicker">IMPORTANT / ACCOUNT RECOVERY</div>' +
      '<h1>Save your recovery code.</h1>' +
      '<p class="auth-intro">This code is shown only once. Keep it somewhere private and separate from your password. Anyone with the code can reset your password.</p>' +
      '<div class="recovery-code" id="recovery-code-value"></div>' +
      '<button class="auth-secondary" type="button" id="copy-recovery">Copy recovery code</button>' +
      '<p class="auth-message" data-message role="status" aria-live="polite">Your recovery code is ready.</p>' +
      '<button class="auth-primary" type="button" id="recovery-continue"><span data-button-label>I have saved it</span><span aria-hidden="true">→</span></button>' +
    '</section>'
  );
  el("#recovery-code-value").textContent = code;
  el("#copy-recovery").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Recovery code copied.", "success");
    } catch {
      setMessage("Copy is unavailable. Select and copy the code manually.", "error");
    }
  });
  el("#recovery-continue").addEventListener("click", async event => {
    event.currentTarget.disabled = true;
    try {
      await next();
    } catch (error) {
      setMessage(error.message || "The next account step could not be completed.", "error");
      event.currentTarget.disabled = false;
    }
  });
}

function dashboard() {
  stopPaymentPolling();
  navigate("/dashboard/");
}

async function signedIn(profile) {
  const account = profile.account || {};
  const type = account.type || profile.user?.accountType || "individual";
  const label = type === "family_owner"
    ? "Family account owner"
    : type === "family_guest"
      ? "Family guest account"
      : "Individual account";
  const relation = type === "family_guest"
    ? (account.owner?.username ? "Linked to " + escapeHTML(account.owner.username) + "’s Family account." : "Linked to a Family membership.")
    : type === "family_owner"
      ? (account.guestCount || 0) + " of " + (account.guestLimit || 0) + " guest places in use."
      : "No Family relationship is attached to this account.";

  shell(
    '<section class="auth-card auth-card--signed-in">' +
      '<div class="auth-kicker">ACCOUNT / VERIFIED SESSION</div>' +
      '<h1>Signed in.</h1>' +
      '<p class="auth-intro">Welcome back, <strong>' + escapeHTML(profile.user?.username || "member") + '</strong>.</p>' +
      '<div class="auth-account-summary">' +
        '<span>ACCOUNT TYPE</span><strong>' + label + '</strong><p>' + relation + '</p>' +
        '<span>MEMBERSHIP</span><strong>' + escapeHTML(profile.subscription?.plan_name || "No active plan") + '</strong>' +
        '<p>' + escapeHTML(profile.access?.status || "Access status unavailable") + '</p>' +
      '</div>' +
      '<button class="auth-primary" type="button" id="open-dashboard"><span data-button-label>Open dashboard</span><span aria-hidden="true">→</span></button>' +
      '<button class="auth-secondary" type="button" id="create-recovery">Generate a new recovery code</button>' +
      '<button class="auth-text-button auth-signout" type="button" id="signout">Sign out and use another account</button>' +
      '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
    '</section>'
  );

  el("#open-dashboard").addEventListener("click", dashboard);
  el("#create-recovery").addEventListener("click", async event => {
    event.currentTarget.disabled = true;
    try {
      const result = await api("/auth/recovery/create", { method: "POST", body: "{}" });
      revealRecoveryCode(result.recoveryCode, () => signedIn(profile));
    } catch (error) {
      setMessage(error.message || "A recovery code could not be created.", "error");
      event.currentTarget.disabled = false;
    }
  });
  el("#signout").addEventListener("click", async event => {
    event.currentTarget.disabled = true;
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      navigate("/account/", true);
    } catch (error) {
      setMessage(error.message || "Your session could not be ended. Try again.", "error");
      event.currentTarget.disabled = false;
    }
  });
}

function authUnavailable() {
  shell(
    '<section class="auth-card auth-card--unavailable">' +
      '<div class="auth-kicker">SOUTHSTABR CORE / CONNECTION</div>' +
      '<h1>Secure access is temporarily unavailable.</h1>' +
      '<p class="auth-intro">We could not verify your account session. Your account will not be treated as signed out until the identity service responds.</p>' +
      '<button class="auth-primary" type="button" id="auth-retry"><span data-button-label>Try again</span><span aria-hidden="true">↻</span></button>' +
      '<p class="auth-message" data-message role="status" aria-live="polite">Your account data has not been changed. Check your connection and retry.</p>' +
      '<div class="auth-switch-row"><a class="auth-create-link" href="/">Return to Southstabr</a></div>' +
    '</section>'
  );
  el("#auth-retry").addEventListener("click", async event => {
    event.currentTarget.disabled = true;
    event.currentTarget.querySelector("[data-button-label]")?.replaceChildren(document.createTextNode("Checking connection…"));
    await boot();
  });
}

function forwardLegacyRoutes() {
  // /register remains a compatibility entry point, but every authentication
  // state is rendered by the single /account page after this initial redirect.
  if (!isRegisterRoute) return false;
  const query = new URLSearchParams(location.search);
  if (!query.has("mode") && !query.has("payment") && !query.has("code")) {
    query.set("mode", "register");
  }
  navigate("/account/" + (query.toString() ? "?" + query.toString() : ""), true);
  return true;
}

async function redirectActiveAdminSession() {
  try {
    const adminSession = await api("/admin/auth/me");
    if (adminSession?.ok === true && adminSession?.user?.role === "admin") {
      navigate("/admin/", true);
      return true;
    }
    authUnavailable();
    return true;
  } catch (error) {
    if (Number(error?.status) === 401) return false;
    authUnavailable();
    return true;
  }
}

async function boot() {
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  if (!isAccountRoute && !isRegisterRoute) {
    navigate("/", true);
    return;
  }
  // The ADMIN cookie is separate from customer authentication. Check it first
  // so an administrator can never be left on a customer login/register screen.
  if (await redirectActiveAdminSession()) return;
  if (forwardLegacyRoutes()) return;

  if (["pending", "return"].includes(params.get("payment"))) {
    payment();
    return;
  }

  let profile = null;
  let expiredSessionMessage = "";
  try {
    profile = await api("/auth/me");
  } catch (error) {
    if (error.status !== 401) {
      authUnavailable();
      return;
    }
    if (error.code === "session_expired") {
      expiredSessionMessage = "Your previous session has expired. Sign in again to continue.";
    }
  }

  if (profile && (
    !profile.user ||
    typeof profile.user !== "object" ||
    !profile.user.id ||
    typeof profile.user.username !== "string" ||
    !profile.user.username.trim()
  )) {
    authUnavailable();
    return;
  }

  if (profile?.user) {
    if (pendingInvitationCode) {
      await familyInvitationConfirmation(profile, pendingInvitationCode);
      return;
    }

    if (profile.access?.status === "active") {
      navigate("/dashboard/", true);
      return;
    }
    await signedIn(profile);
    return;
  }

  const requestedMode = params.get("mode");
  if (requestedMode === "guest" || (!requestedMode && params.has("code"))) {
    guest();
  } else if (requestedMode === "recover") {
    recover();
  } else if (requestedMode === "register") {
    register();
  } else {
    login();
    if (params.get("reset") === "complete") {
      setMessage("Password reset. Sign in with your new password.", "success");
    } else if (expiredSessionMessage) {
      setMessage(expiredSessionMessage, "error");
    }
  }
}

void boot().finally(() => {
  if (window.__southstabrNavigationPending !== true) {
    window.__southstabrReleasePreloader?.();
  }
});
