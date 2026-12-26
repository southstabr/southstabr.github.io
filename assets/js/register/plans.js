import { hubRequest, formatPlanPrice } from "./api.js";
import { elements, setFormMessage } from "./dom.js";

let selectedPlanId = "";
let detailsPopover = null;
let detailsName = null;
let detailsPrice = null;
let detailsDescription = null;
let detailsFacts = null;
let detailsClose = null;
let detailsAnchor = null;

function planDescription(plan) {
  const guests = Number(plan.family_seats || 0);
  return plan.description || (guests > 0
    ? "Includes " + guests + " invited guest account" + (guests === 1 ? "" : "s") + " in addition to the account owner."
    : "Includes the SOUTHSTAR products listed in your membership.");
}

function planFacts(plan) {
  const features = plan.features || {};
  return {
    totalAreas: Number(features["areas.total_limit"] || 0),
    exclusiveAreas: Number(features["areas.family_exclusive_limit"] || 0),
    guests: Number(plan.family_seats || 0)
  };
}

function closePlanDetails(returnFocus = true) {
  if (!detailsPopover || detailsPopover.hidden) return;
  detailsPopover.hidden = true;
  if (detailsAnchor?.isConnected) {
    detailsAnchor.setAttribute("aria-expanded","false");
    if (returnFocus) detailsAnchor.focus({preventScroll:true});
  }
  detailsAnchor = null;
}

function positionPlanDetails() {
  if (!detailsPopover || detailsPopover.hidden || !detailsAnchor?.isConnected) return;
  const anchor = detailsAnchor.getBoundingClientRect();
  const visual = window.visualViewport;
  const viewportLeft = visual?.offsetLeft || 0;
  const viewportTop = visual?.offsetTop || 0;
  const viewportWidth = visual?.width || document.documentElement.clientWidth || window.innerWidth;
  const viewportHeight = visual?.height || window.innerHeight;
  const width = Math.max(1,Math.min(360,viewportWidth - 24));
  detailsPopover.style.width = width + "px";
  detailsPopover.style.maxWidth = Math.max(1,viewportWidth - 24) + "px";
  detailsPopover.style.maxHeight = Math.max(1,Math.min(420,viewportHeight - 24)) + "px";
  const panel = detailsPopover.getBoundingClientRect();

  let left = anchor.right - width;
  if (left < viewportLeft + 12) left = anchor.left;
  left = Math.max(viewportLeft + 12,Math.min(left,viewportLeft + viewportWidth - width - 12));
  let top = anchor.bottom + 9;
  if (top + panel.height > viewportTop + viewportHeight - 12) top = anchor.top - panel.height - 9;
  if (top < viewportTop + 12) {
    top = Math.max(viewportTop + 12,Math.min(anchor.top,viewportTop + viewportHeight - panel.height - 12));
  }
  detailsPopover.style.left = left + "px";
  detailsPopover.style.top = top + "px";
}

function ensurePlanDetailsPopover() {
  if (detailsPopover) return detailsPopover;
  detailsPopover = document.createElement("section");
  detailsPopover.id = "plan-details-popover";
  detailsPopover.className = "plan-details-popover";
  detailsPopover.setAttribute("role","dialog");
  detailsPopover.setAttribute("aria-modal","false");
  detailsPopover.setAttribute("aria-labelledby","plan-details-title");
  detailsPopover.hidden = true;

  const heading = document.createElement("header");
  heading.className = "plan-details-heading";
  const title = document.createElement("h2");
  title.id = "plan-details-title";
  title.textContent = "Plan details";
  detailsClose = document.createElement("button");
  detailsClose.type = "button";
  detailsClose.className = "plan-details-close";
  detailsClose.textContent = "×";
  detailsClose.setAttribute("aria-label","Close");
  detailsClose.title = "Close";
  heading.append(title,detailsClose);

  const content = document.createElement("div");
  content.className = "plan-details-content";
  detailsName = document.createElement("strong");
  detailsName.className = "plan-details-name";
  detailsPrice = document.createElement("p");
  detailsPrice.className = "plan-details-price";
  detailsDescription = document.createElement("p");
  detailsDescription.className = "plan-details-description";
  detailsFacts = document.createElement("dl");
  detailsFacts.className = "plan-details-facts";
  content.append(detailsName,detailsPrice,detailsDescription,detailsFacts);
  detailsPopover.append(heading,content);
  document.body.append(detailsPopover);

  detailsClose.addEventListener("click",() => closePlanDetails(true));
  document.addEventListener("pointerdown",event => {
    if (!detailsPopover || detailsPopover.hidden) return;
    if (detailsPopover.contains(event.target) || detailsAnchor?.contains(event.target)) return;
    closePlanDetails(false);
  });
  document.addEventListener("keydown",event => {
    if (event.key === "Escape" && detailsPopover && !detailsPopover.hidden) {
      event.preventDefault();
      closePlanDetails(true);
    }
  });
  const closeOnViewportChange = () => closePlanDetails(false);
  window.addEventListener("resize",closeOnViewportChange,{passive:true});
  window.addEventListener("scroll",closeOnViewportChange,{passive:true,capture:true});
  window.visualViewport?.addEventListener("resize",closeOnViewportChange,{passive:true});
  return detailsPopover;
}

function addPlanFact(label,value) {
  const row = document.createElement("div");
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = String(value);
  row.append(term,description);
  detailsFacts.append(row);
}

function openPlanDetails(plan,button) {
  const popover = ensurePlanDetailsPopover();
  closePlanDetails(false);
  detailsAnchor = button;
  button.setAttribute("aria-expanded","true");
  detailsName.textContent = plan.name;
  detailsPrice.textContent = formatPlanPrice(plan.price_cents) + " · " + "per month";
  detailsDescription.textContent = planDescription(plan);
  detailsFacts.replaceChildren();

  const facts = planFacts(plan);
  if (facts.totalAreas > 0) addPlanFact("AREAS INCLUDED",facts.totalAreas);
  if (facts.exclusiveAreas > 0) addPlanFact("FAMILY-EXCLUSIVE",facts.exclusiveAreas);
  if (facts.guests > 0) addPlanFact("INVITED GUESTS",facts.guests);

  popover.hidden = false;
  positionPlanDetails();
  detailsClose.focus({preventScroll:true});
}

function createPlanCard(plan) {
  const facts = planFacts(plan);
  const article = document.createElement("article");
  article.className = "plan-card";
  if (facts.guests > 0) article.classList.add("is-family-plan");

  const top = document.createElement("div");
  top.className = "plan-card-top";
  const select = document.createElement("button");
  select.type = "button";
  select.className = "plan-select";
  select.setAttribute("aria-pressed","false");
  select.setAttribute("aria-label","Select " + plan.name + " monthly plan");

  const title = document.createElement("span");
  title.className = "plan-card-title";
  const name = document.createElement("strong");
  name.textContent = plan.name;
  const category = document.createElement("span");
  category.className = "plan-card-state";
  category.textContent = facts.guests > 0 ? "FAMILY MEMBERSHIP" :
    (plan.tier_code === "essential" ? "ESSENTIAL MEMBERSHIP" : "INDIVIDUAL MEMBERSHIP");
  title.append(name,category);

  const selectionLabel = document.createElement("span");
  selectionLabel.className = "plan-selection-label";
  selectionLabel.textContent = "SELECT PLAN";
  const indicator = document.createElement("span");
  indicator.className = "plan-selection-indicator";
  indicator.setAttribute("aria-hidden","true");
  select.append(title,selectionLabel,indicator);

  const help = document.createElement("button");
  help.type = "button";
  help.className = "plan-help-button";
  help.textContent = "?";
  help.setAttribute("aria-haspopup","dialog");
  help.setAttribute("aria-expanded","false");
  help.setAttribute("aria-label","More information: " + plan.name);
  help.title = "More information";
  help.addEventListener("click",() => openPlanDetails(plan,help));
  top.append(select,help);

  const price = document.createElement("div");
  price.className = "plan-card-price";
  const amount = document.createElement("strong");
  amount.textContent = formatPlanPrice(plan.price_cents);
  const cadence = document.createElement("small");
  cadence.textContent = "per month";
  price.append(amount,cadence);

  const details = document.createElement("div");
  details.className = "plan-card-details-inline";
  const description = document.createElement("p");
  description.className = "plan-card-desc";
  description.textContent = planDescription(plan);
  details.append(description);

  const capacity = document.createElement("p");
  capacity.className = "plan-card-meta";
  const capacityParts = [];
  if (facts.totalAreas > 0) capacityParts.push(facts.totalAreas + " " + "AREAS INCLUDED");
  if (facts.exclusiveAreas > 0) capacityParts.push(facts.exclusiveAreas + " " + "FAMILY-EXCLUSIVE");
  if (facts.guests > 0) capacityParts.push(facts.guests + " " + "INVITED GUESTS");
  capacity.textContent = capacityParts.join(" · ");
  if (capacityParts.length) details.append(capacity);

  const footer = document.createElement("div");
  footer.className = "plan-card-foot";
  const billing = document.createElement("span");
  billing.textContent = "MONTHLY MEMBERSHIP";
  const status = document.createElement("strong");
  status.textContent = "SELECT PLAN";
  footer.append(billing,status);

  article.append(top,price,details,footer);
  select.addEventListener("click",() => selectPlan(plan,select));
  return article;
}

function selectPlan(plan,selectedButton) {
  selectedPlanId = plan.id;
  elements.planInput.value = plan.id;
  for (const button of elements.planGrid.querySelectorAll(".plan-select")) {
    const selected = button === selectedButton;
    button.setAttribute("aria-pressed",String(selected));
    const card = button.closest(".plan-card");
    card?.classList.toggle("is-selected",selected);
    const label = button.querySelector(".plan-selection-label");
    if (label) label.textContent = selected ? "SELECTED" : "SELECT PLAN";
    const footer = card?.querySelector(".plan-card-foot strong");
    if (footer) footer.textContent = selected ? "SELECTED" : "SELECT PLAN";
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
      .filter(plan => plan.is_active && plan.billing_interval === "monthly")
      .sort((a,b) => Number(a.price_cents) - Number(b.price_cents));
    if (!plans.length) throw new Error("No memberships are available right now. Please try again later.");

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
    setFormMessage(error.message || "The monthly plans are unavailable.","error");
    throw error;
  }
}

export function getSelectedPlanId() {
  return selectedPlanId;
}
