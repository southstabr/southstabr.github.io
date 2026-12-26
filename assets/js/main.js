import { hubRequest } from "./shared/hub-api.js";

const year = document.querySelector("#current-year");
if (year) year.textContent = String(new Date().getFullYear());

async function redirectSignedInVisitors() {
  try {
    const profile = await hubRequest("/auth/me");
    const accessStatus = profile.access?.status;
    const destination = accessStatus === "active"
      ? "/dashboard/"
      : accessStatus === "payment_pending"
        ? "/account/?payment=pending"
        : "/renewal/";

    window.location.replace(destination);
  } catch (error) {
    // The public showcase remains available to signed-out visitors.
    // A temporary HUB outage must not turn the public landing page into a dead end.
    if (error.status !== 401) {
      console.warn("[SOUTHSTABR] Could not check the existing session.", error.message);
    }
  }
}

void redirectSignedInVisitors();
