import { hubRequest } from "./api.js";
import { elements, setFormMessage, setInvalid, setSubmitting } from "./dom.js";
import { getSelectedPlanId } from "./plans.js";

function validateCredentials() {
  const username = elements.username.value.trim();
  const password = elements.password.value;
  const usernameValid = /^[A-Za-z0-9._-]{3,50}$/.test(username);
  const passwordValid = password.length >= 10 && password.length <= 128;
  const confirmationValid = elements.passwordConfirmation.value === password;
  const planValid = Boolean(getSelectedPlanId());

  setInvalid(elements.username, !usernameValid);
  setInvalid(elements.password, !passwordValid);
  setInvalid(elements.passwordConfirmation, !confirmationValid);

  if (!planValid) {
    setFormMessage("Choose one of the monthly plans to continue.", "error");
    elements.planGrid.querySelector(".plan-card")?.focus();
    return null;
  }

  if (!usernameValid || !passwordValid || !confirmationValid) {
    setFormMessage(
      !usernameValid
        ? "Use 3–50 letters, numbers, full stops, underscores or hyphens for your username."
        : !passwordValid
          ? "Your password must contain 10–128 characters."
          : "Your password confirmation does not match.",
      "error",
    );
    (!usernameValid ? elements.username : !passwordValid ? elements.password : elements.passwordConfirmation).focus();
    return null;
  }

  return { username, password, passwordConfirmation: elements.passwordConfirmation.value };
}

function isTrustedCheckoutUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase();
    const trustedHost =
      host === "infinitepay.com.br" ||
      host.endsWith(".infinitepay.com.br") ||
      host === "infinitepay.io" ||
      host.endsWith(".infinitepay.io");
    return url.protocol === "https:" && trustedHost;
  } catch {
    return false;
  }
}

async function submitRegistration() {
  setFormMessage("");
  const credentials = validateCredentials();
  if (!credentials) return;

  setSubmitting(true);
  try {
    const result = await hubRequest("/checkout/create", {
      method: "POST",
      body: JSON.stringify({
        ...credentials,
        planId: getSelectedPlanId(),
      }),
    });

    if (!isTrustedCheckoutUrl(result.checkoutUrl)) {
      throw new Error("The payment service returned an invalid checkout address. Please contact support.");
    }

    setFormMessage("Your account request is saved. Opening secure payment…", "success");
    window.location.assign(result.checkoutUrl);
  } catch (error) {
    const message = error.code === "username_taken"
      ? "That username is already in use. Choose another one."
      : error.message || "Your account could not be created. Please try again.";
    setFormMessage(message, "error");
    setSubmitting(false);
  }
}

export function bindRegistrationForm() {
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitRegistration();
  });

  for (const input of [elements.username, elements.password, elements.passwordConfirmation]) {
    input.addEventListener("input", () => setInvalid(input, false));
  }
}
