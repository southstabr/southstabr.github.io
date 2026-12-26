import { hubRequest, formatPlanPrice } from "./api.js";
import { elements, setFormMessage } from "./dom.js";

let selectedPlanId = "";

function createPlanCard(plan) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "plan-card";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", "Select " + plan.name + " monthly plan");
  if(Number(plan.family_seats||0)>0)button.classList.add("is-family-plan");

  const header = document.createElement("span");
  header.className = "plan-card-title";

  const name = document.createElement("strong");
  name.textContent = plan.name;

  const marker = document.createElement("span");
  marker.className = "plan-card-state";
  marker.textContent = Number(plan.family_seats||0)>0 ? "FAMILY MEMBERSHIP" : (plan.tier_code === "essential" ? "ESSENTIAL MEMBERSHIP" : "INDIVIDUAL MEMBERSHIP");
  header.append(name, marker);

  const price = document.createElement("span");
  price.className = "plan-card-price";
  price.textContent = formatPlanPrice(plan.price_cents);

  const cadence = document.createElement("small");
  cadence.textContent = " / month";
  price.append(cadence);

  const description = document.createElement("span");
  description.className = "plan-card-desc";
  const guestSeats=Number(plan.family_seats||0);
  description.textContent = plan.description || (guestSeats>0
    ? ("Includes "+guestSeats+" invited guest account"+(guestSeats===1?"":"s")+" in addition to the account owner.")
    : "Includes the SOUTHSTAR products listed in your membership.");

  const features = plan.features || {};
  const totalAreas = Number(features["areas.total_limit"] || 0);
  const exclusiveAreas = Number(features["areas.family_exclusive_limit"] || 0);
  const capacity = document.createElement("span");
  capacity.className = "plan-card-meta";
  const capacityDetails = [];
  if (totalAreas > 0) capacityDetails.push(totalAreas + " AREAS INCLUDED");
  if (exclusiveAreas > 0) capacityDetails.push(exclusiveAreas + " FAMILY-EXCLUSIVE");
  if (guestSeats > 0) capacityDetails.push(guestSeats + " INVITED GUEST" + (guestSeats === 1 ? "" : "S"));
  capacity.textContent = capacityDetails.join(" · ");

  const footer = document.createElement("span");
  footer.className = "plan-card-foot";

  const billing = document.createElement("span");
  billing.textContent = "MONTHLY MEMBERSHIP";

  const selection = document.createElement("strong");
  selection.textContent = "SELECT PLAN";

  footer.append(billing, selection);
  button.append(header, price, description, capacity, footer);

  button.addEventListener("click", () => selectPlan(plan, button));
  return button;
}

function selectPlan(plan, selectedButton) {
  selectedPlanId = plan.id;
  elements.planInput.value = plan.id;

  for (const button of elements.planGrid.querySelectorAll(".plan-card")) {
    button.setAttribute("aria-pressed", String(button === selectedButton));
  }

  selectedButton.querySelector(".plan-card-foot strong").textContent = "SELECTED";
  for (const button of elements.planGrid.querySelectorAll(".plan-card")) {
    if (button !== selectedButton) {
      button.querySelector(".plan-card-foot strong").textContent = "SELECT PLAN";
    }
  }

  elements.submitButton.disabled = false;
}

export async function loadPlans() {
  elements.fields.disabled = true;
  elements.submitButton.disabled = true;
  elements.planGrid.replaceChildren();

  const loading = document.createElement("p");
  loading.className = "plans-loading";
  loading.textContent = "Loading available memberships…";
  elements.planGrid.append(loading);

  try {
    const result = await hubRequest("/plans");
    const plans = (Array.isArray(result.plans) ? result.plans : [])
      .filter((plan) => plan.is_active && plan.billing_interval === "monthly")
      .sort((a, b) => Number(a.price_cents) - Number(b.price_cents));

    if (!plans.length) {
      throw new Error("No memberships are available right now. Please try again later.");
    }

    elements.planGrid.replaceChildren(...plans.map(createPlanCard));
    elements.fields.disabled = false;
    setFormMessage("");
    return plans;
  } catch (error) {
    elements.planGrid.replaceChildren();
    const unavailable = document.createElement("p");
    unavailable.className = "plans-loading";
    unavailable.textContent = "Memberships could not be loaded. Check your connection and try again.";
    elements.planGrid.append(unavailable);
    setFormMessage(error.message || "The monthly plans are unavailable.", "error");
    throw error;
  }
}

export function getSelectedPlanId() {
  return selectedPlanId;
}
