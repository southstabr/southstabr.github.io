export const elements = {
  form: document.querySelector("#register-form"),
  fields: document.querySelector("#register-fields"),
  planGrid: document.querySelector("#plan-grid"),
  planInput: document.querySelector("#register-plan"),
  submitButton: document.querySelector("#register-submit"),
  message: document.querySelector("#register-message"),
  username: document.querySelector("#register-username"),
  password: document.querySelector("#register-password"),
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
  elements.submitButton.dataset.originalLabel ||= elements.submitButton.textContent.trim();
  elements.submitButton.firstChild.textContent = isSubmitting
    ? "Creating secure checkout… "
    : elements.submitButton.dataset.originalLabel + " ";
}
