import { elements, updateCopyrightYear } from "./dom.js";
import { bindPlanSteps, loadPlans } from "./plans.js";
import { bindRegistrationForm } from "./submit.js";

await window.SouthstarLanguage?.ready;

function startRegistrationPage() {
  updateCopyrightYear();
  bindPlanSteps();
  bindRegistrationForm();
  void loadPlans().catch(() => {
    // The plan module presents the actionable loading error inside the form.
  });
}

if (elements.form && elements.fields && elements.planGrid && elements.continueButton &&
    elements.accountStep && elements.previewImage && elements.backButton) {
  startRegistrationPage();
} else {
  console.error("[SOUTHSTAR HUB] Registration page markup is incomplete.");
}
