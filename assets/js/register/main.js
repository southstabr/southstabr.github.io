import { HUB_SESSION_KEY } from "./config.js";
import { hubRequest } from "./api.js";
import { elements, updateCopyrightYear, setFormMessage } from "./dom.js";
import { loadPlans } from "./plans.js";
import { bindRegistrationForm } from "./submit.js";

async function redirectExistingSession() {
  if (!sessionStorage.getItem(HUB_SESSION_KEY)) return false;

  try {
    const profile = await hubRequest("/auth/me");
    const destination = profile.access?.status === "active" ? "/dashboard/" : "/renewal/";
    window.location.replace(destination);
    return true;
  } catch {
    sessionStorage.removeItem(HUB_SESSION_KEY);
    return false;
  }
}

async function startRegistrationPage() {
  updateCopyrightYear();
  if (await redirectExistingSession()) return;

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
