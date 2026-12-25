export const elements = {
  form: document.querySelector("#register-form"),
  fields: document.querySelector("#register-fields"),
  planGrid: document.querySelector("#plan-grid"),
  planInput: document.querySelector("#register-plan"),
  submitButton: document.querySelector("#register-submit"),
  message: document.querySelector("#register-message"),
  username: document.querySelector("#register-username"),
  password: document.querySelector("#register-password"),
  passwordConfirmation: document.querySelector("#register-password-confirmation"),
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

export function updateCopyrightYear() {
  if (elements.year) elements.year.textContent = String(new Date().getFullYear());
}

export function setSubmitting(isSubmitting) {
  elements.submitButton.disabled = isSubmitting || !elements.planInput.value;
  const label = elements.submitButton.querySelector(".submit-label");
  if (label) label.textContent = isSubmitting ? "Creating secure checkout…" : "Continue to secure payment";
}
