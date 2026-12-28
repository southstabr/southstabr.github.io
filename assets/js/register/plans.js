import { coreRequest, formatPlanPrice } from "./api.js?v=southstabr-registration-v8-core";
import { elements, setFormMessage, setRegistrationStep } from "./dom.js?v=southstabr-registration-v8-core";

let selectedPlanId = "";
let selectedPlan = null;
let loadedPlans = [];
let selectedIndex = -1;
let isTransitioning = false;
let transitionTimers = [];

const TRANSITION = Object.freeze({ update: 420, complete: 1450 });
const PLAN_ART = Object.freeze({
  "essential-monthly": "/assets/plans/essential.svg",
  "plus-monthly": "/assets/plans/start.svg",
  "premium-monthly": "/assets/plans/professional.svg",
  "family-premium-monthly": "/assets/plans/family-essential.svg",
  "family-advanced-monthly": "/assets/plans/family-advanced.svg",
});
const PLAN_PRICES = Object.freeze({
  "essential-monthly": 1500,
  "plus-monthly": 2500,
  "premium-monthly": 4000,
  "family-premium-monthly": 5500,
  "family-advanced-monthly": 7000,
});
const PUBLIC_PLAN_CODES = Object.freeze(Object.keys(PLAN_ART));

const SPACE_POINTS = Object.freeze([
  [7,18,1.6,.42],[15,72,1.2,.48],[21,36,2.2,.34],[29,84,1.1,.45],
  [34,13,1.4,.48],[41,77,1.8,.38],[47,23,1.1,.42],[54,88,1.4,.36],
  [61,15,1.8,.4],[68,70,1.2,.46],[75,33,2.1,.34],[82,82,1.3,.43],
  [88,18,1.1,.48],[94,56,1.7,.35],[11,48,.9,.37],[91,91,.9,.34],
]);

const STAR_POSITIONS = Object.freeze([
  [[50,50]],
  [[43,53],[57,47]],
  [[38,55],[50,42],[62,55]],
]);
const INDIVIDUAL_SIGNAL_SIZES = Object.freeze([72,116,160]);
const SIGNAL_LEVELS = Object.freeze(["I","II","III"]);

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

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
  elements.previewImage.src = PLAN_ART[plan.code] || PLAN_ART["essential-monthly"];
  elements.previewImage.alt = "";
  elements.previewName.textContent = plan.name;
  elements.previewPrice.textContent = formatPlanPrice(plan.price_cents);
  elements.previewDescription.textContent = planDescription(plan);
  elements.preview.classList.toggle("is-family-plan", facts.guests > 0);
  elements.preview.classList.toggle("is-individual-plan", facts.guests === 0);
  elements.preview.classList.toggle("is-locked", plan.is_purchasable !== true);
  const previewNote = elements.preview.querySelector(".preview-note span:last-child");
  if (previewNote) previewNote.textContent = plan.is_purchasable === true
    ? "No payment has been made. Checkout opens after you submit your account details."
    : "This plan is not available for purchase yet. Essential is currently the only membership available.";
  elements.previewFacts.replaceChildren();
  addFact(elements.previewFacts, "TOTAL AREAS", facts.totalAreas);
  if (facts.guests > 0) {
    addFact(elements.previewFacts, "INDIVIDUAL AREAS", facts.individualAreas);
    addFact(elements.previewFacts, "FAMILY-EXCLUSIVE", facts.exclusiveAreas);
    addFact(elements.previewFacts, "TOTAL PEOPLE", facts.guests + 1);
  }
  const trail = elements.preview.querySelector(".family-energy-trail");
  if (trail) trail.hidden = facts.guests === 0;
}

function createElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createAmbientField(space) {
  const points = createElement("div", "space-points");
  points.setAttribute("aria-hidden", "true");
  SPACE_POINTS.forEach(([x,y,size,opacity], index) => {
    const point = createElement("i", "space-point");
    point.style.setProperty("--space-x", x + "%");
    point.style.setProperty("--space-y", y + "%");
    point.style.setProperty("--space-size", size + "px");
    point.style.setProperty("--space-opacity", String(opacity));
    point.style.setProperty("--space-delay", (index % 7) * -0.7 + "s");
    points.append(point);
  });
  space.append(points);
}

function createRankStar(index, position, isReveal) {
  const star = createElement("span", "rank-star");
  star.style.left = position[0] + "%";
  star.style.top = position[1] + "%";
  star.style.setProperty("--star-order", String(index));
  star.setAttribute("aria-hidden", "true");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "-20 -20 40 40");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M0 -18 L4.4 -5.2 L18 0 L4.4 5.2 L0 18 L-4.4 5.2 L-18 0 L-4.4 -5.2Z");
  svg.append(path);
  star.append(svg);
  if (isReveal) star.classList.add("is-materialising");
  return star;
}

function getPlanGroup(plan) {
  return planFacts(plan).guests > 0 ? "family" : "individual";
}

function getPlanGroupRank(plan) {
  const group = getPlanGroup(plan);
  const groupPlans = loadedPlans.filter(candidate => getPlanGroup(candidate) === group);
  const rank = groupPlans.findIndex(candidate => candidate.id === plan.id);
  return Math.max(0, rank) + 1;
}

function renderRankStars(container, group, groupRank, reveal = false) {
  const count = group === "family" ? Math.min(3, Math.max(1, groupRank)) : 1;
  const positions = STAR_POSITIONS[count - 1];
  container.classList.remove("is-dimming");
  container.classList.toggle("is-family-constellation", group === "family");
  container.classList.toggle("is-individual-core", group === "individual");
  container.replaceChildren(...positions.map((position, starIndex) =>
    createRankStar(starIndex, position, reveal)
  ));
  container.dataset.starCount = String(count);
  container.setAttribute("aria-label",
    group === "family" ? "Family constellation, " + count + (count === 1 ? " star" : " stars")
      : "Individual membership star marker"
  );
}

function renderIndividualSignals(container, groupRank, reveal = false, active = true) {
  container.classList.remove("is-dimming");
  container.hidden = !active;
  container.replaceChildren();
  if (!active) return;

  const count = Math.min(3, Math.max(1, groupRank));
  INDIVIDUAL_SIGNAL_SIZES.slice(0, count).forEach((size, index) => {
    const ring = createElement("span", "individual-signal-ring");
    ring.style.setProperty("--signal-order", String(index));
    ring.style.setProperty("--signal-size", size + "px");
    if (reveal) ring.classList.add("is-materialising");
    container.append(ring);
  });
  container.dataset.signalLevel = String(count);
}

function createSpaceField() {
  const space = createElement("div", "plan-space");
  space.setAttribute("aria-hidden", "true");
  const depth = createElement("div", "space-depth");
  const distant = createElement("div", "space-distant-glow");
  space.append(depth, distant);
  createAmbientField(space);

  const signals = createElement("div", "individual-signals");
  signals.hidden = true;
  const ranks = createElement("div", "rank-stars is-individual-core");
  ranks.dataset.starCount = "1";
  space.append(signals, ranks);
  renderIndividualSignals(signals, 0, false, false);
  renderRankStars(ranks, "individual", 1, false);
  return {space, ranks, signals};
}
function addPlanFacts(container, plan) {
  const facts = planFacts(plan);
  const areaCount = createElement("strong", "", String(facts.totalAreas));
  const areaLabel = createElement("span", "", " AREAS INCLUDED");
  container.append(areaCount, areaLabel);
  if (facts.guests > 0) {
    const guests = createElement("strong", "", String(facts.guests + 1));
    const guestLabel = createElement("span", "", " TOTAL PEOPLE");
    container.append(document.createTextNode(" · "), guests, guestLabel);
  }
}

function createPlanCard(plan, index) {
  const article = createElement("article", "plan-card is-selected");
  article.dataset.planCode = plan.code || "";
  article.dataset.planId = plan.id;
  article.dataset.planIndex = String(index);
  const layout = createElement("div", "plan-select");
  const artFrame = createElement("div", "plan-art-frame");
  const {space,ranks,signals} = createSpaceField();
  artFrame.append(space);

  const content = createElement("div", "plan-card-content");
  const category = createElement("span", "plan-card-state");
  const name = createElement("strong", "plan-card-title");
  const price = createElement("span", "plan-card-price");
  const amount = createElement("strong");
  const cadence = createElement("small", "", "30 days · one-time payment");
  price.append(amount,cadence);
  const description = createElement("span", "plan-card-desc");
  const facts = createElement("span", "plan-card-meta");
  const footer = createElement("span", "plan-card-foot");
  const groupLabel = createElement("span", "plan-group-label");
  const signalLabel = createElement("strong", "plan-signal-label");
  footer.append(groupLabel,signalLabel);
  content.append(category,name,price,description,facts,footer);
  layout.append(artFrame,content);
  article.append(layout);
  updatePlanCard(article,plan,index,{reveal:false,ranks,signals});
  return article;
}
function updatePlanCard(article, plan, index, {
  reveal=false,
  ranks=article.querySelector(".rank-stars"),
  signals=article.querySelector(".individual-signals")
}={}) {
  const facts = planFacts(plan);
  const group = getPlanGroup(plan);
  const groupRank = getPlanGroupRank(plan);
  article.dataset.planCode = plan.code || "";
  article.dataset.planId = plan.id;
  article.dataset.planIndex = String(index);
  article.dataset.planGroup = group;
  article.classList.toggle("is-family-plan",group === "family");
  article.classList.toggle("is-individual-plan",group === "individual");
  const purchasable = plan.is_purchasable === true;
  article.classList.toggle("is-locked", !purchasable);
  article.setAttribute("aria-label", plan.name + (purchasable ? " — available for purchase" : " — not available for purchase yet"));
  article.querySelector(".plan-card-state").textContent = !purchasable ? "NOT AVAILABLE YET" : (group === "family" ? "FAMILY MEMBERSHIP" : ({
    essential:"ESSENTIAL MEMBERSHIP",
    plus:"PLUS MEMBERSHIP",
    premium:"PREMIUM MEMBERSHIP",
  }[plan.tier_code] || "INDIVIDUAL MEMBERSHIP"));
  article.querySelector(".plan-card-title").textContent = plan.name;
  article.querySelector(".plan-card-price strong").textContent = formatPlanPrice(plan.price_cents);
  article.querySelector(".plan-card-desc").textContent = planDescription(plan);
  const meta = article.querySelector(".plan-card-meta");
  meta.replaceChildren();
  addPlanFacts(meta,plan);

  article.querySelector(".plan-group-label").textContent = group === "family" ? "FAMILY" : "INDIVIDUAL";
  article.querySelector(".plan-signal-label").textContent = !purchasable ? "NOT AVAILABLE" : (group === "family"
    ? groupRank + (groupRank === 1 ? " STAR" : " STARS")
    : "SIGNAL " + (SIGNAL_LEVELS[Math.min(groupRank,3)-1] || String(groupRank)));

  if (ranks) renderRankStars(ranks,group,groupRank,reveal);
  if (signals) renderIndividualSignals(signals,groupRank,reveal,group === "individual");
}
function updateNavigationState() {
  const lastIndex = loadedPlans.length - 1;
  elements.previousPlanButton.disabled = isTransitioning || selectedIndex <= 0;
  elements.nextPlanButton.disabled = isTransitioning || selectedIndex < 0 || selectedIndex >= lastIndex;
  elements.continueButton.disabled = isTransitioning || !selectedPlan || selectedPlan.is_purchasable !== true;
  const position = String(Math.max(0,selectedIndex+1)).padStart(2,"0") + " / " +
    String(loadedPlans.length || 5).padStart(2,"0");
  elements.planPosition.textContent = position;
}

function clearTransitionTimers() {
  transitionTimers.forEach(timer => window.clearTimeout(timer));
  transitionTimers = [];
}

function schedule(callback, delay) {
  transitionTimers.push(window.setTimeout(callback,delay));
}

function setSelectedPlan(plan,index) {
  selectedPlan = plan;
  selectedPlanId = plan.is_purchasable === true ? plan.id : "";
  selectedIndex = index;
  elements.planInput.value = selectedPlanId;
  renderPreview(plan);
  updateNavigationState();
}

function navigateTo(index) {
  if (isTransitioning || index < 0 || index >= loadedPlans.length || index === selectedIndex) return;
  const reduced = prefersReducedMotion();
  const nextPlan = loadedPlans[index];
  const card = elements.planGrid.querySelector(".plan-card");
  if (!card) return;

  clearTransitionTimers();
  isTransitioning = true;
  updateNavigationState();
  elements.planGrid.setAttribute("aria-busy","true");
  card.classList.add("is-transitioning");
  const direction = index > selectedIndex ? "next" : "previous";
  if (!reduced) card.classList.add("is-sweeping-" + direction);
  const previousRanks = card.querySelector(".rank-stars");
  previousRanks?.classList.add("is-dimming");
  const previousSignals = card.querySelector(".individual-signals");
  previousSignals?.classList.add("is-dimming");

  const updateDelay = reduced ? 80 : TRANSITION.update;
  const completeDelay = reduced ? 190 : TRANSITION.complete;
  schedule(() => {
    setSelectedPlan(nextPlan,index);
    updatePlanCard(card,nextPlan,index,{reveal:!reduced});
  },updateDelay);

  schedule(() => {
    isTransitioning = false;
    card.classList.remove("is-transitioning","is-sweeping-next","is-sweeping-previous");
    elements.planGrid.removeAttribute("aria-busy");
    updateNavigationState();
  },completeDelay);
}

function continueToAccount() {
  if (!selectedPlan || isTransitioning) {
    setFormMessage("Choose a plan that is currently available for purchase.","error");
    return;
  }
  if (selectedPlan.is_purchasable !== true) {
    setFormMessage("This plan is not available for purchase yet. Essential is currently the only available plan.","error");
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
  elements.previousPlanButton.disabled = true;
  elements.nextPlanButton.disabled = true;
  elements.submitButton.disabled = true;
  elements.planGrid.replaceChildren();

  const loading = createElement("p","plans-loading","Loading available memberships…");
  elements.planGrid.append(loading);

  try {
    const result = await coreRequest("/plans");
    loadedPlans = (Array.isArray(result.plans) ? result.plans : [])
      .filter(plan => plan.is_active === true && plan.billing_interval === "monthly")
      .sort((a,b) => Number(a.price_cents) - Number(b.price_cents));
    if (loadedPlans.length !== 5) {
      throw new Error("The membership catalogue is incomplete. Please try again later.");
    }
    const purchasablePlans = loadedPlans.filter(plan => plan.is_purchasable === true);
    const essential = loadedPlans.find(plan => plan.code === "essential-monthly");
    if (purchasablePlans.length !== 1 || !essential || essential.is_purchasable !== true ||
        loadedPlans.some(plan => plan.code !== "essential-monthly" && plan.is_purchasable !== false)) {
      throw new Error("Only Essential is currently available for purchase.");
    }
    const uniqueIds = new Set(loadedPlans.map(plan => plan.id));
    const uniqueCodes = new Set(loadedPlans.map(plan => plan.code));
    if (uniqueIds.size !== 5 || uniqueCodes.size !== 5 ||
        PUBLIC_PLAN_CODES.some(code => !uniqueCodes.has(code)) ||
        loadedPlans.some(plan => typeof plan.id !== "string" || !plan.id || !PLAN_ART[plan.code] ||
          typeof plan.is_purchasable !== "boolean" || plan.currency !== "BRL" ||
          Number(plan.price_cents) !== PLAN_PRICES[plan.code])) {
      throw new Error("The membership catalogue contains an invalid plan record. Please try again later.");
    }

    selectedIndex = loadedPlans.findIndex(plan => plan.code === "essential-monthly");
    if (selectedIndex < 0) throw new Error("Essential is not available in the current membership catalogue.");
    setSelectedPlan(essential, selectedIndex);
    elements.planGrid.replaceChildren(createPlanCard(essential, selectedIndex));
    elements.fields.disabled = false;
    updateNavigationState();
    setFormMessage("");
    return loadedPlans;
  } catch (error) {
    selectedIndex = -1;
    selectedPlan = null;
    selectedPlanId = "";
    elements.planInput.value = "";
    elements.planGrid.replaceChildren();
    const unavailable = createElement("p","plans-loading",
      "Memberships could not be loaded. Check your connection and try again.");
    elements.planGrid.append(unavailable);
    updateNavigationState();
    setFormMessage(error.message || "The membership catalogue is unavailable.","error");
    throw error;
  }
}

export function bindPlanSteps() {
  elements.previousPlanButton.addEventListener("click",() => navigateTo(selectedIndex-1));
  elements.nextPlanButton.addEventListener("click",() => navigateTo(selectedIndex+1));
  elements.continueButton.addEventListener("click",continueToAccount);
  elements.backButton.addEventListener("click",backToPlans);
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
