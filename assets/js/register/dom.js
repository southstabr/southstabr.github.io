export const elements = {
  form: document.querySelector("#register-form"),
  fields: document.querySelector("#register-fields"),
  planStep: document.querySelector("#registration-plans-step"),
  accountStep: document.querySelector("#registration-account-step"),
  planGrid: document.querySelector("#plan-grid"),
  previousPlanButton: document.querySelector("#previous-plan"),
  nextPlanButton: document.querySelector("#next-plan"),
  planPosition: document.querySelector("#plan-position"),
  planInput: document.querySelector("#register-plan"),
  continueButton: document.querySelector("#continue-to-account"),
  backButton: document.querySelector("#back-to-plans"),
  submitButton: document.querySelector("#register-submit"),
  message: document.querySelector("#register-message"),
  username: document.querySelector("#register-username"),
  password: document.querySelector("#register-password"),
  passwordConfirmation: document.querySelector("#register-password-confirmation"),
  preview: document.querySelector("#registration-plan-preview"),
  previewImage: document.querySelector("#registration-preview-image"),
  previewName: document.querySelector("#registration-preview-name"),
  previewPrice: document.querySelector("#registration-preview-price"),
  previewDescription: document.querySelector("#registration-preview-description"),
  previewFacts: document.querySelector("#registration-preview-facts"),
  year: document.querySelector("#year"),
};

export function setFormMessage(text, kind = "") {
  elements.message.textContent = text;
  elements.message.className = "form-message" + (kind ? " is-" + kind : "");
}

export function setInvalid(input, invalid) {
  input.classList.toggle("is-invalid", invalid);
  if (invalid) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

export function setRegistrationStep(step) {
  const account = step === "account";
  elements.planStep.hidden = account;
  elements.accountStep.hidden = !account;
  const headline = document.querySelector(".panel-topline span:first-child");
  if (headline) headline.textContent = account ? "02 / ACCOUNT DETAILS" : "01 / MEMBERSHIP SELECTION";
  if (account) {
    elements.submitButton.disabled = !elements.planInput.value;
    elements.username.focus({preventScroll:true});
  } else {
    elements.continueButton.focus({preventScroll:true});
  }
}

export function updateCopyrightYear() {
  if (elements.year) elements.year.textContent = String(new Date().getFullYear());
}

export function setSubmitting(isSubmitting) {
  elements.submitButton.disabled = isSubmitting || !elements.planInput.value;
  const label = elements.submitButton.querySelector(".submit-label");
  if (label) label.textContent = isSubmitting ? "Creating secure checkout…" : "Continue to secure payment";
}
