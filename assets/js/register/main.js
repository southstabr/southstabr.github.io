import { elements, updateCopyrightYear } from "./dom.js?v=southstar-registration-v5";
import { bindPlanSteps, loadPlans } from "./plans.js?v=southstar-registration-v5";
import { bindRegistrationForm } from "./submit.js?v=southstar-registration-v5";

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
    elements.previousPlanButton && elements.nextPlanButton && elements.planPosition &&
    elements.accountStep && elements.previewImage && elements.backButton) {
  startRegistrationPage();
} else {
  console.error("[SOUTHSTAR HUB] Registration page markup is incomplete.");
}
