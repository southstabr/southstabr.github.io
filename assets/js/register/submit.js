import { hubRequest } from "./api.js?v=southstar-registration-v3";
import { elements, setFormMessage, setInvalid, setSubmitting } from "./dom.js?v=southstar-registration-v4";
import { getSelectedPlanId } from "./plans.js?v=southstar-registration-v4";

function validateCredentials() {
  const username = elements.username.value.trim();
  const password = elements.password.value;
  const usernameValid = /^[A-Za-z0-9._-]{3,50}$/.test(username);
  const passwordValid = password.length >= 10 && password.length <= 128;
  const confirmationValid = elements.passwordConfirmation.value === password;
  const planValid = Boolean(getSelectedPlanId());
  const termsValid = elements.form.elements.termsAccepted?.checked === true;

  setInvalid(elements.username, !usernameValid);
  setInvalid(elements.password, !passwordValid);
  setInvalid(elements.passwordConfirmation, !confirmationValid);

  if (!planValid) {
    setFormMessage("Choose one of the monthly plans to continue.", "error");
    elements.planGrid.querySelector(".plan-select")?.focus();
    return null;
  }

  if (!termsValid) {
    setFormMessage("Please read and accept the Terms of Service and Privacy Notice to continue.", "error");
    elements.form.elements.termsAccepted?.focus();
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
        termsAccepted: true,
        termsVersion: "2026-12-26",
        privacyVersion: "2026-12-26",
      }),
    });

    if (result.status !== "awaiting_payment") {
      throw new Error("The payment session could not be prepared. Please try again.");
    }

    setFormMessage("Your account request is saved. Preparing your payment…", "success");
    window.location.assign("/account/?payment=pending");
  } catch (error) {
    const message = error.message || "Your account could not be created. Please try again.";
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
