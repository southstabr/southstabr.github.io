import { hubRequest, formatPlanPrice } from "./api.js?v=southstar-registration-v4";
import { elements, setFormMessage, setRegistrationStep } from "./dom.js?v=southstar-registration-v4";

let selectedPlanId = "";
let selectedPlan = null;
let loadedPlans = [];
let selectedIndex = -1;
let isTransitioning = false;
let transitionTimers = [];

const TRANSITION = Object.freeze({ exit: 310, comet: 1120, complete: 1530 });
const PLAN_ART = Object.freeze({
  "essential-monthly": "/assets/plans/essential.svg",
  "start-monthly": "/assets/plans/start.svg",
  "professional-monthly": "/assets/plans/professional.svg",
  "family-essential-monthly": "/assets/plans/family-essential.svg",
  "family-advanced-monthly": "/assets/plans/family-advanced.svg",
  "family-ultimate-monthly": "/assets/plans/family-ultimate.svg",
});

const SPACE_POINTS = Object.freeze([
  [7,18,1.6,.42],[15,72,1.2,.48],[21,36,2.2,.34],[29,84,1.1,.45],
  [34,13,1.4,.48],[41,77,1.8,.38],[47,23,1.1,.42],[54,88,1.4,.36],
  [61,15,1.8,.4],[68,70,1.2,.46],[75,33,2.1,.34],[82,82,1.3,.43],
  [88,18,1.1,.48],[94,56,1.7,.35],[11,48,.9,.37],[91,91,.9,.34],
]);

const STAR_POSITIONS = Object.freeze([
  [[50,50]],
  [[44,51],[56,49]],
  [[39,52],[50,43],[61,52]],
  [[36,48],[45,57],[55,43],[64,52]],
  [[32,49],[41,57],[50,43],[59,57],[68,49]],
  [[29,50],[37,60],[45,43],[55,43],[63,60],[71,50]],
]);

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

function renderRankStars(container, index, reveal = false) {
  const count = Math.min(6, Math.max(1, index + 1));
  const positions = STAR_POSITIONS[count - 1];
  container.classList.remove("is-dimming");
  container.replaceChildren(...positions.map((position, starIndex) =>
    createRankStar(starIndex, position, reveal)
  ));
  container.dataset.starCount = String(count);
  container.setAttribute("aria-label", "Plan star level");
}

function createSpaceField() {
  const space = createElement("div", "plan-space");
  space.setAttribute("aria-hidden", "true");
  const depth = createElement("div", "space-depth");
  const distant = createElement("div", "space-distant-glow");
  space.append(depth, distant);
  createAmbientField(space);
  const ranks = createElement("div", "rank-stars");
  ranks.dataset.starCount = "1";
  space.append(ranks);
  renderRankStars(ranks, 0, false);
  return {space, ranks};
}

function createCometSvg() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 1000 320");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("class", "space-comet");
  svg.setAttribute("aria-hidden", "true");
  svg.dataset.cometActive = "true";

  const defs = document.createElementNS(svg.namespaceURI, "defs");
  const gradient = document.createElementNS(svg.namespaceURI, "linearGradient");
  gradient.id = "plan-comet-tail";
  gradient.setAttribute("x1", "0");
  gradient.setAttribute("y1", "0");
  gradient.setAttribute("x2", "1");
  gradient.setAttribute("y2", "0");
  [["0%","0"],["48%","0.2"],["78%","0.72"],["100%","1"]].forEach(([offset, opacity]) => {
    const stop = document.createElementNS(svg.namespaceURI, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", "currentColor");
    stop.setAttribute("stop-opacity", opacity);
    gradient.append(stop);
  });
  defs.append(gradient);
  svg.append(defs);

  const flight = document.createElementNS(svg.namespaceURI, "g");
  flight.setAttribute("class", "comet-flight");
  const glowTail = document.createElementNS(svg.namespaceURI, "path");
  glowTail.setAttribute("class", "comet-tail comet-tail--glow");
  glowTail.setAttribute("d", "M-218 1 C-165 -25 -105 -10 -58 -2 C-32 3 -14 1 0 0 C-55 30 -141 31 -218 1Z");
  const bodyTail = document.createElementNS(svg.namespaceURI, "path");
  bodyTail.setAttribute("class", "comet-tail comet-tail--body");
  bodyTail.setAttribute("d", "M-204 0 C-152 -12 -103 4 -58 -3 C-36 -5 -16 -2 0 0 C-66 17 -132 16 -204 0Z");
  const filament = document.createElementNS(svg.namespaceURI, "path");
  filament.setAttribute("class", "comet-filament");
  filament.setAttribute("d", "M-190 4 C-139 -4 -102 12 -52 2 C-32 -2 -13 0 0 0");
  const ember = document.createElementNS(svg.namespaceURI, "path");
  ember.setAttribute("class", "comet-ember");
  ember.setAttribute("d", "M-160 -7 C-123 -16 -82 -4 -45 -1 C-23 1 -9 0 0 0");
  const nucleusGlow = document.createElementNS(svg.namespaceURI, "circle");
  nucleusGlow.setAttribute("class", "comet-nucleus-glow");
  nucleusGlow.setAttribute("r", "11");
  const nucleus = document.createElementNS(svg.namespaceURI, "circle");
  nucleus.setAttribute("class", "comet-nucleus");
  nucleus.setAttribute("r", "4.8");
  flight.append(glowTail,bodyTail,filament,ember,nucleusGlow,nucleus);

  const motion = document.createElementNS(svg.namespaceURI, "animateMotion");
  motion.setAttribute("dur", "1.12s");
  motion.setAttribute("fill", "freeze");
  motion.setAttribute("rotate", "auto");
  motion.setAttribute("path", "M -180 255 C 86 36, 350 290, 610 126 S 930 30, 1180 148");
  motion.setAttribute("begin", "indefinite");
  flight.append(motion);
  svg.append(flight);
  return {svg,motion};
}

function addPlanFacts(container, plan) {
  const facts = planFacts(plan);
  const areaCount = createElement("strong", "", String(facts.totalAreas));
  const areaLabel = createElement("span", "", " AREAS INCLUDED");
  container.append(areaCount, areaLabel);
  if (facts.guests > 0) {
    const guests = createElement("strong", "", String(facts.guests));
    const guestLabel = createElement("span", "", " INVITED GUESTS");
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
  const {space,ranks} = createSpaceField();
  artFrame.append(space);

  const content = createElement("div", "plan-card-content");
  const category = createElement("span", "plan-card-state");
  const name = createElement("strong", "plan-card-title");
  const price = createElement("span", "plan-card-price");
  const amount = createElement("strong");
  const cadence = createElement("small", "", "per month");
  price.append(amount,cadence);
  const description = createElement("span", "plan-card-desc");
  const facts = createElement("span", "plan-card-meta");
  const footer = createElement("span", "plan-card-foot");
  const step = createElement("span", "plan-current-step");
  const starCount = createElement("strong", "plan-star-count");
  const starLabel = createElement("span", "plan-star-label", "STARS");
  footer.append(step,starCount,starLabel);
  content.append(category,name,price,description,facts,footer);
  layout.append(artFrame,content);
  article.append(layout);
  updatePlanCard(article,plan,index,{reveal:false,ranks});
  return article;
}

function updatePlanCard(article, plan, index, {reveal=false,ranks=article.querySelector(".rank-stars")}={}) {
  const facts = planFacts(plan);
  article.dataset.planCode = plan.code || "";
  article.dataset.planId = plan.id;
  article.dataset.planIndex = String(index);
  article.classList.toggle("is-family-plan",facts.guests>0);
  article.querySelector(".plan-card-state").textContent = facts.guests>0 ? "FAMILY MEMBERSHIP" : ({
    essential:"ESSENTIAL MEMBERSHIP",
    start:"START MEMBERSHIP",
    professional:"PROFESSIONAL MEMBERSHIP",
  }[plan.tier_code] || "INDIVIDUAL MEMBERSHIP");
  article.querySelector(".plan-card-title").textContent = plan.name;
  article.querySelector(".plan-card-price strong").textContent = formatPlanPrice(plan.price_cents);
  article.querySelector(".plan-card-desc").textContent = planDescription(plan);
  const meta = article.querySelector(".plan-card-meta");
  meta.replaceChildren();
  addPlanFacts(meta,plan);
  article.querySelector(".plan-current-step").textContent = "PLAN";
  article.querySelector(".plan-star-count").textContent = String(index+1).padStart(2,"0") + " / 06";
  if (ranks) renderRankStars(ranks,index,reveal);
}

function updateNavigationState() {
  const lastIndex = loadedPlans.length - 1;
  elements.previousPlanButton.disabled = isTransitioning || selectedIndex <= 0;
  elements.nextPlanButton.disabled = isTransitioning || selectedIndex < 0 || selectedIndex >= lastIndex;
  elements.continueButton.disabled = isTransitioning || !selectedPlan;
  const position = String(Math.max(0,selectedIndex+1)).padStart(2,"0") + " / " +
    String(loadedPlans.length || 6).padStart(2,"0");
  elements.planPosition.textContent = position;
  const count = elements.planStep?.querySelector(".plan-step-count");
  if (count) count.textContent = position;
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
  selectedPlanId = plan.id;
  selectedIndex = index;
  elements.planInput.value = plan.id;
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
  const previousRanks = card.querySelector(".rank-stars");
  previousRanks?.classList.add("is-dimming");

  const exitDelay = reduced ? 90 : TRANSITION.exit;
  const completeDelay = reduced ? 190 : TRANSITION.complete;
  if (!reduced) {
    const space = card.querySelector(".plan-space");
    const {svg,motion} = createCometSvg();
    space.append(svg);
    schedule(() => {
      try {
        motion.beginElement();
      } catch {
        svg.classList.add("is-css-fallback");
      }
    },exitDelay);
    schedule(() => {
      svg.dataset.cometActive = "false";
      svg.remove();
    },exitDelay+TRANSITION.comet+100);
  }
  schedule(() => {
    setSelectedPlan(nextPlan,index);
    updatePlanCard(card,nextPlan,index,{reveal:!reduced});
  },exitDelay);

  schedule(() => {
    isTransitioning = false;
    card.classList.remove("is-transitioning");
    elements.planGrid.removeAttribute("aria-busy");
    updateNavigationState();
  },completeDelay);
}

function continueToAccount() {
  if (!selectedPlan || isTransitioning) {
    setFormMessage("Choose a monthly plan before continuing.","error");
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
    const result = await hubRequest("/plans");
    loadedPlans = (Array.isArray(result.plans) ? result.plans : [])
      .filter(plan => plan.is_active && plan.billing_interval === "monthly")
      .sort((a,b) => Number(a.price_cents) - Number(b.price_cents));
    if (loadedPlans.length !== 6) {
      throw new Error("The membership catalogue is incomplete. Please try again later.");
    }
    const uniqueIds = new Set(loadedPlans.map(plan => plan.id));
    const uniqueCodes = new Set(loadedPlans.map(plan => plan.code));
    if (uniqueIds.size !== 6 || uniqueCodes.size !== 6 ||
        loadedPlans.some(plan => typeof plan.id !== "string" || !plan.id || !PLAN_ART[plan.code])) {
      throw new Error("The membership catalogue contains an invalid plan record. Please try again later.");
    }

    selectedIndex = 0;
    const firstPlan = loadedPlans[0];
    selectedPlan = firstPlan;
    selectedPlanId = firstPlan.id;
    elements.planInput.value = firstPlan.id;
    elements.planGrid.replaceChildren(createPlanCard(firstPlan,0));
    renderPreview(firstPlan);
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
    setFormMessage(error.message || "The monthly plans are unavailable.","error");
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
