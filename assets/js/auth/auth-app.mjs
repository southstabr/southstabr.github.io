import { coreRequest as api } from "../shared/core-api.js?v=southstabr-core-api-v3";

const root = document.querySelector("#auth-app");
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

const el = selector => root.querySelector(selector);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const money = (cents, currency = "BRL") => new Intl.NumberFormat(
  currency === "BRL" ? "pt-BR" : (document.documentElement.lang || "en-CA"),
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

function shell(content) {
  root.innerHTML =
    '<div class="auth-experience">' +
      '<section class="auth-stage">' + content + '</section>' +
    '</div>';

  root.querySelectorAll("[data-mode]").forEach(button => {
    const mode = button.dataset.mode;
    const allowed = isAccountRoute ? mode === "recover" : mode === "guest";
    if (!allowed) {
      button.removeAttribute("data-mode");
      return;
    }
    button.addEventListener("click", () => {
      if (mode === "recover" && isAccountRoute) recover();
      else if (mode === "guest" && isRegisterRoute) guest();
    });
  });
}

function consentFields() {
  return '<div class="auth-consents">' +
    '<label><input name="termsAccepted" type="checkbox" required><span>I agree to the <a href="/terms/" target="_blank" rel="noopener noreferrer">Terms of Service</a>.</span></label>' +
    '<label><input name="privacyAccepted" type="checkbox" required><span>I acknowledge the <a href="/privacy/" target="_blank" rel="noopener noreferrer">Privacy Notice</a>.</span></label>' +
  '</div>';
}

function credentialFields(confirmPassword) {
  return '' +
    '<label for="auth-username">Username</label>' +
    '<input id="auth-username" name="username" autocomplete="username" minlength="3" maxlength="50" required placeholder="3–50 letters, numbers, . _ -">' +
    '<label for="auth-password">Password</label>' +
    '<input id="auth-password" name="password" type="password" autocomplete="' + (confirmPassword ? "new-password" : "current-password") + '" minlength="' + (confirmPassword ? "10" : "1") + '" maxlength="128" required placeholder="' + (confirmPassword ? "At least 10 characters" : "Enter your password") + '">' +
    (confirmPassword
      ? '<label for="auth-confirmation">Confirm password</label><input id="auth-confirmation" name="passwordConfirmation" type="password" autocomplete="new-password" minlength="10" maxlength="128" required placeholder="Re-enter your password">'
      : "");
}

function navigate(destination, replace = false) {
  if (replace) location.replace(destination);
  else location.assign(destination);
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
        '<a class="auth-text-button" href="/account/?mode=recover">Forgot your password?</a>' +
        '<a class="auth-text-button" href="/register/?mode=guest">Join a Family account</a>' +
      '</div>' +
      '<div class="auth-switch-row"><span>New to Southstabr?</span><a class="auth-create-link" href="/register/">Create an account <span aria-hidden="true">→</span></a></div>' +
    '</section>'
  );

  const form = el("#login-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const username = form.elements.username.value.trim();
    const password = form.elements.password.value;
    if (!/^[A-Za-z0-9._-]{3,50}$/.test(username) || password.length < 1 || password.length > 128) {
      setMessage("Check your username and password.", "error");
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
      '<div class="auth-secondary-links"><a class="auth-text-button" href="/register/?mode=guest">Use a different invitation</a></div>' +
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
  purchasablePlans = [];
  plan = null;

  function showPlanSelection(loading = false, message = "") {
    shell(
      '<section class="auth-card auth-card--register auth-card--plan-step">' +
        '<div class="auth-kicker">SOUTHSTABR CORE / MEMBERSHIP · STEP 1 OF 2</div>' +
        '<h1>Choose your plan.</h1>' +
        '<p class="auth-intro">Choose an available membership. Every plan is a one-time payment for 30 days, with manual renewal.</p>' +
        '<form id="plan-select-form" novalidate>' +
          '<div class="auth-plan-options" id="auth-plan-options"><p class="auth-loading">Loading available memberships…</p></div>' +
          '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
          '<button class="auth-primary" type="submit" ' + (loading ? 'disabled' : '') + '><span data-button-label>Continue</span><span aria-hidden="true">→</span></button>' +
        '</form>' +
        '<div class="auth-switch-row"><span>Already have an account?</span><a class="auth-create-link" href="/account/">Sign in <span aria-hidden="true">→</span></a></div>' +
        '<div class="auth-secondary-links"><a class="auth-text-button" href="/register/?mode=guest">I have a Family invitation</a></div>' +
      '</section>'
    );

    const container = el("#auth-plan-options");
    if (!container) return;
    if (loading) return;
    if (!purchasablePlans.length) {
      container.innerHTML = '<p class="auth-plan-empty">No memberships are currently available for purchase.</p>';
      const button = el('#plan-select-form button[type="submit"]');
      if (button) button.disabled = true;
      setMessage(message || "The membership catalogue is unavailable. No payment has been started.", "error");
      return;
    }

    container.innerHTML = purchasablePlans.map((item, index) => {
      const days = Number(item.access_days) > 0 ? Number(item.access_days) : 30;
      const description = item.description || days + " days · one-time payment · manual renewal";
      return '<label class="auth-plan-choice">' +
        '<input type="radio" name="planChoice" value="' + escapeHTML(item.id) + '" ' + (index === 0 ? 'checked' : '') + '>' +
        '<span class="auth-plan-choice-copy">' +
          '<span class="auth-plan-choice-heading"><strong>' + escapeHTML(item.name) + '</strong><b>' + escapeHTML(money(item.price_cents, item.currency)) + '</b></span>' +
          '<small>' + escapeHTML(description) + '</small>' +
          '<span class="auth-plan-choice-term">' + days + ' days · one-time payment · manual renewal</span>' +
        '</span>' +
      '</label>';
    }).join("");

    const form = el("#plan-select-form");
    form.addEventListener("submit", event => {
      event.preventDefault();
      const selected = form.elements.planChoice?.value || "";
      plan = purchasablePlans.find(item => item.id === selected) || null;
      if (!plan) {
        setMessage("Choose an available membership before continuing.", "error");
        return;
      }
      showRegistrationDetails();
    });
    if (message) setMessage(message, "error");
  }

  function showRegistrationDetails() {
    const days = Number(plan?.access_days) > 0 ? Number(plan.access_days) : 30;
    shell(
      '<section class="auth-card auth-card--register auth-card--details-step">' +
        '<button class="auth-text-button auth-back-link" type="button" id="back-to-plans">← Back to plans</button>' +
        '<div class="auth-kicker">SOUTHSTABR CORE / MEMBERSHIP · STEP 2 OF 2</div>' +
        '<h1>Create your account.</h1>' +
        '<p class="auth-intro">Enter your details to prepare secure payment for ' + escapeHTML(plan.name) + '. Access begins only after Stripe confirms payment.</p>' +
        '<div class="auth-plan" id="auth-plan">' +
          '<span>' + escapeHTML(plan.name) + ' / ' + days + ' DAYS</span>' +
          '<strong>' + escapeHTML(money(plan.price_cents, plan.currency)) + '</strong>' +
          '<small>One-time payment · manual renewal</small>' +
        '</div>' +
        '<form id="register-form" novalidate>' +
          credentialFields(true) +
          consentFields() +
          '<button class="auth-primary" type="submit"><span data-button-label>Continue to secure payment</span><span aria-hidden="true">→</span></button>' +
          '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
        '</form>' +
        '<div class="auth-switch-row"><span>Already have an account?</span><a class="auth-create-link" href="/account/">Sign in <span aria-hidden="true">→</span></a></div>' +
        '<div class="auth-secondary-links"><a class="auth-text-button" href="/register/?mode=guest">I have a Family invitation</a></div>' +
      '</section>'
    );

    el("#back-to-plans")?.addEventListener("click", () => showPlanSelection());
    const form = el("#register-form");
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const username = form.elements.username.value.trim();
      const password = form.elements.password.value;
      const confirmation = form.elements.passwordConfirmation.value;

      if (!plan || !purchasablePlans.some(item => item.id === plan.id)) {
        setMessage("Choose an available membership again before continuing.", "error");
        return;
      }
      if (!/^[A-Za-z0-9._-]{3,50}$/.test(username) ||
          password.length < 10 || password.length > 128 || password !== confirmation) {
        setMessage(
          password !== confirmation
            ? "Your password confirmation does not match."
            : "Check your username and password requirements.",
          "error"
        );
        return;
      }
      if (!form.elements.termsAccepted.checked || !form.elements.privacyAccepted.checked) {
        setMessage("Accept both legal documents to continue.", "error");
        return;
      }

      setMessage("");
      setSubmitting(form, true, "Preparing secure checkout…");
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
            termsVersion: "legal-20261229-r3",
            privacyVersion: "legal-20261229-r3"
          })
        });
        if (result.status !== "awaiting_payment") {
          throw new Error("The payment session could not be prepared.");
        }
        payment();
      } catch (error) {
        setMessage(error.message || "Your account request could not be created.", "error");
        setSubmitting(form, false, "Continue to secure payment");
      }
    });
  }

  showPlanSelection(true);
  api("/plans").then(result => {
    purchasablePlans = (result.plans || [])
      .filter(item => item.is_active === true && item.is_purchasable === true &&
        Number.isSafeInteger(Number(item.price_cents)) && Number(item.price_cents) >= 100 &&
        item.currency === "BRL" && item.billing_interval === "monthly")
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
    showPlanSelection();
  }).catch(error => {
    purchasablePlans = [];
    showPlanSelection(false, error.message || "The membership catalogue could not be loaded.");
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
        credentialFields(true) +
        consentFields() +
        '<button class="auth-primary" type="submit"><span data-button-label>Create guest account</span><span aria-hidden="true">→</span></button>' +
        '<p class="auth-message" data-message role="status" aria-live="polite"></p>' +
      '</form>' +
      '<div class="auth-switch-row"><span>Not joining a family?</span><a class="auth-create-link" href="/register/">Create an individual account</a></div>' +
      '<div class="auth-secondary-links"><a class="auth-text-button" id="guest-signin-link" href="/account/">Already have an account? Sign in to accept the invitation</a></div>' +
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
      '<div class="auth-switch-row"><span>Remembered your password?</span><a class="auth-create-link" href="/account/">Back to sign in</a></div>' +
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
      await api("/auth/recovery/reset", {
        method: "POST",
        body: JSON.stringify({ username, recoveryCode, password, passwordConfirmation: confirmation })
      });
      navigate("/account/?reset=complete", true);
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
  if (isAccountRoute) {
    if (["pending", "return"].includes(params.get("payment"))) {
      navigate("/register/" + location.search, true);
      return true;
    }
    if (params.get("mode") === "register") {
      navigate("/register/", true);
      return true;
    }
    if (params.get("mode") === "guest") {
      const query = new URLSearchParams({ mode: "guest" });
      if (pendingInvitationCode) query.set("code", pendingInvitationCode);
      navigate("/register/?" + query.toString(), true);
      return true;
    }
    return false;
  }

  if (isRegisterRoute && ["login", "recover"].includes(params.get("mode"))) {
    navigate(params.get("mode") === "recover" ? "/account/?mode=recover" : "/account/", true);
    return true;
  }
  return false;
}

async function boot() {
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  if (!isAccountRoute && !isRegisterRoute) {
    navigate("/", true);
    return;
  }
  if (forwardLegacyRoutes()) return;

  if (isRegisterRoute && ["pending", "return"].includes(params.get("payment"))) {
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

    if (isRegisterRoute || profile.access?.status === "active") {
      navigate("/dashboard/", true);
      return;
    }
    await signedIn(profile);
    return;
  }

  if (isRegisterRoute) {
    if (params.get("mode") === "guest" || params.has("code")) guest();
    else register();
    return;
  }

  if (params.get("reset") === "complete") {
    login();
    setMessage("Password reset. Sign in with your new password.", "success");
  } else if (params.get("mode") === "recover") {
    recover();
  } else {
    login();
    if (expiredSessionMessage) setMessage(expiredSessionMessage, "error");
  }
}

void boot();
