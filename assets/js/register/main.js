import { elements, updateCopyrightYear } from "./dom.js";
import { loadPlans } from "./plans.js";
import { bindRegistrationForm } from "./submit.js";

await window.SouthstarLanguage?.ready;

function startRegistrationPage() {
  updateCopyrightYear();
  bindRegistrationForm();
  void loadPlans().catch(() => {
    // The plan module presents the actionable loading error inside the form.
  });
}

if (elements.form && elements.fields && elements.planGrid) {
  startRegistrationPage();
} else {
  console.error("[SOUTHSTAR HUB] Registration page markup is incomplete.");
}
