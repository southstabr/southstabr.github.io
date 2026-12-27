import { hubRequest, formatPlanPrice } from "./api.js?v=southstar-registration-v3";
import { elements, setFormMessage, setRegistrationStep } from "./dom.js?v=southstar-registration-v3";

let selectedPlanId = "";
let selectedPlan = null;
let loadedPlans = [];

const PLAN_ART = Object.freeze({
  "essential-monthly": "/assets/plans/essential.svg",
  "start-monthly": "/assets/plans/start.svg",
  "professional-monthly": "/assets/plans/professional.svg",
  "family-essential-monthly": "/assets/plans/family-essential.svg",
  "family-advanced-monthly": "/assets/plans/family-advanced.svg",
  "family-ultimate-monthly": "/assets/plans/family-ultimate.svg",
});

function planDescription(plan) {
  if (typeof plan.description === "string" && plan.description.trim()) return plan.description.trim();
  const facts = planFacts(plan);
  if (facts.guests > 0) {
    return facts.totalAreas + " SOUTHSTAR areas, including " + facts.exclusiveAreas +
      " Family-exclusive areas, for the owner and " + facts.guests +
      " invited guest account" + (facts.guests === 1 ? "." : "s.");
  }
  return "Access to " + facts.totalAreas + " SOUTHSTAR areas with the tools included in your membership.";
}

function planFacts(plan) {
  const features = plan.features || {};
  return {
    totalAreas: Number(features["areas.total_limit"] || 0),
    individualAreas: Number(features["areas.individual_limit"] || 0),
    exclusiveAreas: Number(features["areas.family_exclusive_limit"] || 0),
    guests: Number(plan.family_seats || 0),
  };
}

function addFact(container, label, value) {
  const row = document.createElement("div");
  row.className = "plan-fact";
  const term = document.createElement("span");
  term.textContent = label;
  const amount = document.createElement("strong");
  amount.textContent = String(value);
  row.append(term, amount);
  container.append(row);
}

function renderPreview(plan) {
  const facts = planFacts(plan);
  const art = PLAN_ART[plan.code] || PLAN_ART["essential-monthly"];
  elements.previewImage.src = art;
  elements.previewImage.alt = "";
  elements.previewName.textContent = plan.name;
  elements.previewPrice.textContent = formatPlanPrice(plan.price_cents);
  elements.previewDescription.textContent = planDescription(plan);
  elements.preview.classList.toggle("is-family-plan", facts.guests > 0);
  elements.preview.classList.toggle("is-individual-plan", facts.guests === 0);
  elements.previewFacts.replaceChildren();
  addFact(elements.previewFacts, "TOTAL AREAS", facts.totalAreas);
  if (facts.guests > 0) {
    addFact(elements.previewFacts, "INDIVIDUAL AREAS", facts.individualAreas);
    addFact(elements.previewFacts, "FAMILY-EXCLUSIVE", facts.exclusiveAreas);
    addFact(elements.previewFacts, "INVITED GUESTS", facts.guests);
  }
  const trail = elements.preview.querySelector(".family-energy-trail");
  if (trail) trail.hidden = facts.guests === 0;
}

function createPlanCard(plan) {
  const facts = planFacts(plan);
  const article = document.createElement("article");
  article.className = "plan-card";
  article.dataset.planCode = plan.code || "";
  if (facts.guests > 0) article.classList.add("is-family-plan");

  const button = document.createElement("button");
  button.type = "button";
  button.className = "plan-select";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", "Select " + plan.name + ", " + formatPlanPrice(plan.price_cents) + " per month");

  const artFrame = document.createElement("span");
  artFrame.className = "plan-art-frame";
  const art = document.createElement("img");
  art.className = "plan-art";
  art.src = PLAN_ART[plan.code] || PLAN_ART["essential-monthly"];
  art.alt = "";
  art.loading = "lazy";
  art.decoding = "async";
  artFrame.append(art);

  const content = document.createElement("span");
  content.className = "plan-card-content";
  const category = document.createElement("span");
  category.className = "plan-card-state";
  category.textContent = facts.guests > 0 ? "FAMILY MEMBERSHIP" : ({
    essential:"ESSENTIAL MEMBERSHIP",
    start:"START MEMBERSHIP",
    professional:"PROFESSIONAL MEMBERSHIP",
  }[plan.tier_code] || "INDIVIDUAL MEMBERSHIP");

  const name = document.createElement("strong");
  name.className = "plan-card-title";
  name.textContent = plan.name;

  const price = document.createElement("span");
  price.className = "plan-card-price";
  const amount = document.createElement("strong");
  amount.textContent = formatPlanPrice(plan.price_cents);
  const cadence = document.createElement("small");
  cadence.textContent = "per month";
  price.append(amount, cadence);

  const description = document.createElement("span");
  description.className = "plan-card-desc";
  description.textContent = planDescription(plan);

  const factsLine = document.createElement("span");
  factsLine.className = "plan-card-meta";
  const areaCount = document.createElement("strong");
  areaCount.textContent = String(facts.totalAreas);
  const areaLabel = document.createElement("span");
  areaLabel.textContent = " AREAS INCLUDED";
  factsLine.append(areaCount,areaLabel);
  if (facts.guests > 0) {
    const guestCount = document.createElement("strong");
    guestCount.textContent = String(facts.guests);
    const guestLabel = document.createElement("span");
    guestLabel.textContent = " INVITED GUESTS";
    factsLine.append(document.createTextNode(" · "),guestCount,guestLabel);
  }

  const footer = document.createElement("span");
  footer.className = "plan-card-foot";
  const action = document.createElement("span");
  action.className = "plan-selection-label";
  action.textContent = "SELECT MEMBERSHIP";
  const indicator = document.createElement("span");
  indicator.className = "plan-selection-indicator";
  indicator.setAttribute("aria-hidden", "true");
  footer.append(action, indicator);
  content.append(category, name, price, description, factsLine, footer);
  button.append(artFrame, content);
  article.append(button);

  if (facts.guests > 0) {
    const trail = document.createElement("span");
    trail.className = "family-energy-trail";
    trail.setAttribute("aria-hidden", "true");
    trail.innerHTML = "<i></i><i></i><i></i>";
    article.append(trail);
  }

  button.addEventListener("click", () => selectPlan(plan, button));
  return article;
}

function selectPlan(plan, selectedButton) {
  selectedPlanId = plan.id;
  selectedPlan = plan;
  elements.planInput.value = plan.id;
  for (const button of elements.planGrid.querySelectorAll(".plan-select")) {
    const selected = button === selectedButton;
    button.setAttribute("aria-pressed", String(selected));
    button.closest(".plan-card")?.classList.toggle("is-selected", selected);
    const label = button.querySelector(".plan-selection-label");
    if (label) label.textContent = selected ? "SELECTED" : "SELECT MEMBERSHIP";
  }
  elements.continueButton.disabled = false;
  elements.continueButton.setAttribute("aria-label", "Continue with " + plan.name);
  renderPreview(plan);
  setFormMessage("");
}

function continueToAccount() {
  if (!selectedPlan) {
    setFormMessage("Choose one of the monthly plans before continuing.", "error");
    return;
  }
  setRegistrationStep("account");
  setFormMessage("");
}

function backToPlans() {
  setRegistrationStep("plans");
  setFormMessage("");
}

export async function loadPlans() {
  elements.fields.disabled = true;
  elements.continueButton.disabled = true;
  elements.submitButton.disabled = true;
  elements.planGrid.replaceChildren();

  const loading = document.createElement("p");
  loading.className = "plans-loading";
  loading.textContent = "Loading available memberships…";
  elements.planGrid.append(loading);

  try {
    const result = await hubRequest("/plans");
    loadedPlans = (Array.isArray(result.plans) ? result.plans : [])
      .filter(plan => plan.is_active && plan.billing_interval === "monthly")
      .sort((a,b) => Number(a.price_cents) - Number(b.price_cents));
    if (loadedPlans.length !== 6) {
      throw new Error("The membership catalogue is incomplete. Please try again later.");
    }
    const unsupported = loadedPlans.find(plan => !PLAN_ART[plan.code]);
    if (unsupported) throw new Error("A membership illustration is not configured for " + unsupported.name + ".");

    elements.planGrid.replaceChildren(...loadedPlans.map(createPlanCard));
    elements.fields.disabled = false;
    setFormMessage("");
    return loadedPlans;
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

export function bindPlanSteps() {
  elements.continueButton.addEventListener("click", continueToAccount);
  elements.backButton.addEventListener("click", backToPlans);
}

export function getSelectedPlanId() {
  return selectedPlanId;
}

export function getSelectedPlan() {
  return selectedPlan;
}

export function getAvailablePlans() {
  return [...loadedPlans];
}
