import { hubRequest } from "./api.js";
import { elements, updateCopyrightYear, setFormMessage } from "./dom.js";
import { loadPlans } from "./plans.js";
import { bindRegistrationForm } from "./submit.js";

await window.SouthstarLanguage?.ready;
window.SouthstarLanguage?.setProduct("hub");

async function redirectExistingSession() {
  try {
    const profile = await hubRequest("/auth/me");
    const destination = profile.access?.status === "active" ? "/dashboard/" : "/renewal/";
    window.location.replace(destination);
    return true;
  } catch (error) {
    if (error.status === 401) return false;
    throw error;
  }
}

async function startRegistrationPage() {
  updateCopyrightYear();
  try {
    if (await redirectExistingSession()) return;
  } catch (error) {
    setFormMessage(error.message || "The HUB could not verify your account session.", "error");
    return;
  }

  bindRegistrationForm();
  try {
    await loadPlans();
  } catch {
    // The plan module presents the actionable loading error inside the form.
  }
}

if (elements.form && elements.fields && elements.planGrid) {
  void startRegistrationPage();
} else {
  console.error("[SOUTHSTAR HUB] Registration page markup is incomplete.");
}
