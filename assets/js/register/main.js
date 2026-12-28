import { elements, updateCopyrightYear } from "./dom.js?v=southstar-registration-v7";
import { bindPlanSteps, loadPlans } from "./plans.js?v=southstar-registration-v7";
import { bindRegistrationForm } from "./submit.js?v=southstar-registration-v7";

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
  console.error("[Southstabr Core] Registration page markup is incomplete.");
}
