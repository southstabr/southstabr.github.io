import { coreRequest as api } from "./shared/core-api.js?v=southstabr-core-api-v19";
await window.SouthstarLanguage?.ready;

const params = new URLSearchParams(window.location.search);
const status = document.querySelector("#service-status");
const statusText = document.querySelector("#service-status-text");
const planPicker = document.querySelector("#plan-picker");
const paymentResult = document.querySelector("#payment-result");
const pendingPanel = document.querySelector("#pending-payment");
const renewButton = document.querySelector("#renew-button");
const locale = () => window.SouthstarLanguage?.getLanguage() || document.documentElement.lang || "en-CA";
const money = value => new Intl.NumberFormat(locale(), { style:"currency", currency:"BRL" }).format(Number(value) / 100);
const date = value => {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "Not recorded" :
    new Intl.DateTimeFormat(locale(), { dateStyle:"medium", timeZone:"America/Fortaleza" }).format(parsed);
};
const isStripeCheckout = value => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      ["buy.stripe.com","checkout.stripe.com"].includes(url.hostname.toLowerCase());
  } catch { return false; }
};
let profile = null;
let plans = [];
let selectedPlanId = "";

function setStatus(message, kind = "") {
  statusText.textContent = message;
  status.classList.remove("is-online", "is-error");
  if (kind) status.classList.add("is-" + kind);
}
function setMessage(title, description, kind = "") {
  document.querySelector("#result-title").textContent = title;
  document.querySelector("#result-description").textContent = description;
  paymentResult.hidden = false;
  paymentResult.classList.toggle("is-success", kind === "success");
  document.querySelector("#result-symbol").textContent = kind === "success" ? "✓" : "◷";
}
function selectPlan(plan, button) {
  if (plan.is_purchasable !== true || plan.is_active !== true) return;
  selectedPlanId = plan.id;
  document.querySelectorAll(".plan-card").forEach(card => card.setAttribute("aria-pressed", "false"));
  button.setAttribute("aria-pressed", "true");
  renewButton.disabled = false;
}
function areaCopy(plan) {
  const areas = Array.isArray(plan.systems) ? plan.systems : [];
  if (!areas.length) return "The plan's exact area entitlements will be confirmed by Southstabr Core.";
  return areas.map(area => {
    const name = area.name || area.code || "Area";
    return name + (area.implemented === false ? " (not implemented yet)" : " (included)");
  }).join(" · ");
}
function renderPlans() {
  const grid = document.querySelector("#plan-grid");
  grid.replaceChildren();
  const accountType = profile?.user?.accountType || profile?.account?.type || "individual";
  if (accountType === "family_guest") {
    planPicker.hidden = true;
    setMessage("Your family membership belongs to its owner", "Ask the Family owner to renew the shared membership. Guest accounts cannot purchase a separate renewal.");
    setStatus("Renewal must be completed by the Family owner.", "error");
    return;
  }
  const isFamily = accountType === "family_owner";
  const available = plans.filter(plan =>
    plan.is_active === true &&
    plan.is_purchasable === true &&
    plan.billing_interval === "monthly" &&
    (Number(plan.family_seats || 0) > 0) === isFamily
  );
  if (!available.length) throw new Error("No purchasable plans are configured for this account type.");
  available.forEach(plan => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "plan-card";
    card.setAttribute("aria-pressed", "false");
    const top = document.createElement("span");
    top.className = "plan-card-top";
    const name = document.createElement("strong");
    name.textContent = plan.localized_names?.[locale()] || plan.name;
    const tier = document.createElement("small");
    tier.textContent = isFamily ? "FAMILY MEMBERSHIP" : "INDIVIDUAL MEMBERSHIP";
    top.append(name, tier);
    const price = document.createElement("span");
    price.className = "plan-card-price";
    price.textContent = money(plan.price_cents);
    const cadence = document.createElement("small");
    cadence.textContent = " · 30 days · one-time payment";
    price.append(cadence);
    const copy = document.createElement("p");
    copy.className = "plan-card-copy";
    copy.textContent = plan.description || (isFamily
      ? "Shared access for a Family owner and invited guests. Renewal is manual."
      : "Individual Southstabr access. Renewal is manual.");
    const meta = document.createElement("small");
    meta.className = "plan-card-meta";
    meta.textContent = areaCopy(plan);
    const bottom = document.createElement("span");
    bottom.className = "plan-card-bottom";
    const period = document.createElement("span");
    period.textContent = "30 DAYS";
    const label = document.createElement("strong");
    label.textContent = "CHOOSE";
    bottom.append(period, label);
    card.append(top, price, copy, meta, bottom);
    card.addEventListener("click", () => selectPlan(plan, card));
    grid.append(card);
  });
  renewButton.disabled = true;
}
function showPendingCheckout(payment = {}) {
  planPicker.hidden = true;
  pendingPanel.hidden = false;
  const plan = payment.plan_name || payment.planName || profile?.pendingCheckout?.plan_name || "Selected membership";
  document.querySelector("#pending-plan").textContent = plan + (payment.amount_cents || payment.amountCents
    ? " · " + money(payment.amount_cents || payment.amountCents) : "");
  const resume = document.querySelector("#resume-payment");
  const checkoutUrl = payment.checkout_url || payment.checkoutUrl || profile?.pendingCheckout?.checkout_url;
  if (isStripeCheckout(checkoutUrl)) {
    resume.href = checkoutUrl;
    resume.hidden = false;
    resume.setAttribute("aria-disabled", "false");
  } else {
    resume.removeAttribute("href");
    resume.hidden = true;
    resume.setAttribute("aria-disabled", "true");
  }
  setStatus(checkoutUrl ? "A secure Stripe checkout is waiting for you." : "Your payment is being prepared. Check again shortly.", "error");
}
async function refreshPayment() {
  try {
    const result = await api("/payments/current");
    if (result.status === "approved") {
      setMessage("Payment confirmed", "Stripe has confirmed your payment. The membership period has been updated.", "success");
      setStatus("Payment verified by Southstabr Core.", "online");
      window.setTimeout(() => window.location.replace("/dashboard/"), 900);
      return;
    }
    if (result.status === "pending" || result.status === "preparing") {
      showPendingCheckout(result);
      return;
    }
    setMessage("Payment not confirmed yet", "Southstabr Core is still waiting for Stripe’s signed confirmation.");
    setStatus("Access follows the verified membership period.", "error");
    document.querySelector("#retry-verification").hidden = false;
  } catch (error) {
    setMessage("Payment status unavailable", error.message || "Sign in again to check your payment.");
    setStatus("The payment status could not be loaded.", "error");
    document.querySelector("#retry-verification").hidden = false;
  }
}
async function renew() {
  if (!selectedPlanId) return;
  renewButton.disabled = true;
  setStatus("Creating your Stripe renewal checkout…");
  try {
    const result = await api("/subscriptions/renew", {
      method:"POST",
      body:JSON.stringify({ planId:selectedPlanId })
    });
    if (result.status !== "awaiting_payment" || !result.ok || !isStripeCheckout(result.checkoutUrl)) {
      throw new Error(result.message || "Southstabr Core did not prepare a verified Stripe checkout.");
    }
    setStatus("Opening secure Stripe checkout…", "online");
    window.location.assign(result.checkoutUrl);
  } catch (error) {
    setStatus(error.message || "The renewal could not be prepared.", "error");
    renewButton.disabled = false;
  }
}

renewButton.addEventListener("click", renew);
document.querySelector("#retry-verification").addEventListener("click", refreshPayment);
document.querySelector("#signout-button")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  button.textContent = "Signing out…";
  try {
    await api("/auth/logout", { method:"POST" });
    window.location.replace("/");
  } catch {
    button.disabled = false;
    button.textContent = "Sign out";
    setStatus("Could not end your session. Try again.", "error");
  }
});

await (async () => {
  document.querySelector("#year")?.replaceChildren(document.createTextNode(String(new Date().getFullYear())));
  setStatus("Checking your membership…");
  try {
    profile = await api("/auth/me");
    const accountType = profile?.user?.accountType || profile?.account?.type || "individual";
    const periodEnd = Date.parse(profile?.subscription?.current_period_end || "");
    const daysUntilEnd = Number.isFinite(periodEnd) ? periodEnd - Date.now() : Number.POSITIVE_INFINITY;
    const nearExpiry = daysUntilEnd > 0 && daysUntilEnd <= 7 * 86400000;
    if (profile.access?.status === "active" && !nearExpiry) {
      window.location.replace("/dashboard/");
      return;
    }
    document.querySelector("#renewal-username").textContent = (profile.user?.username || "YOUR MEMBERSHIP").toUpperCase();
    document.querySelector("#previous-plan").textContent = profile.subscription?.plan_name || "No previous plan";
    document.querySelector("#previous-end").textContent = date(profile.subscription?.current_period_end);
    if (accountType === "family_guest") {
      renderPlans();
      return;
    }
    if (params.get("payment") === "return") {
      await refreshPayment();
      return;
    }
    if (profile.pendingCheckout?.checkout_url) {
      showPendingCheckout(profile.pendingCheckout);
      return;
    }
    setStatus(nearExpiry
      ? "Your membership is in its final seven days. You can renew now without losing the remaining time."
      : "Your 30-day membership needs renewal.", nearExpiry ? "online" : "error");
    const data = await api("/plans");
    plans = Array.isArray(data.plans) ? data.plans : [];
    renderPlans();
  } catch (error) {
    setStatus(error.message || "We could not verify your membership.", "error");
    planPicker.hidden = true;
  }
})();

window.__southstabrReleasePreloader?.();
