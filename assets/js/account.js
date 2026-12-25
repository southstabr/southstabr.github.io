const API_BASE = "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
const TOKEN_KEY = "southstar_hub_session";
const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

const serviceStatus = document.querySelector("#service-status");
const serviceStatusText = document.querySelector("#service-status-text");
const registerFields = document.querySelector("#register-fields");
const registerPlan = document.querySelector("#register-plan");
const paymentNotice = document.querySelector("#payment-notice");
const signInMessage = document.querySelector("#signin-message");
const registerMessage = document.querySelector("#register-message");
const accountResult = document.querySelector("#account-result");
const accountResultTitle = document.querySelector("#account-result-title");
const accountResultCopy = document.querySelector("#account-result-copy");
const systemAccess = document.querySelector("#system-access");

function setMessage(element, message, type = "") {
  element.textContent = message;
  element.className = "form-message" + (type ? " is-" + type : "");
}
async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body) headers.set("Content-Type", "application/json");
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(API_BASE + path, {
    ...options, headers, mode: "cors", cache: "no-store", credentials: "omit"
  });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) {
    const error = new Error(data.message || "The request could not be completed.");
    error.code = data.error || "request_failed";
    error.status = response.status;
    throw error;
  }
  return data;
}
function showAccount(data) {
  accountResult.hidden = false;
  accountResultTitle.textContent = "Welcome, " + data.user.username;
  const systems = Array.isArray(data.systems) ? data.systems : [];
  accountResultCopy.textContent = systems.length
    ? "Your account is active. These systems are currently included in your approved subscription:"
    : "Your account is active, but no system access is currently assigned to its subscription.";
  systemAccess.replaceChildren();
  for (const system of systems) {
    const chip = document.createElement("span");
    chip.className = "system-chip";
    chip.textContent = system.name || system.code;
    systemAccess.append(chip);
  }
  document.querySelector("#sign-in").hidden = true;
  document.querySelector("#create-account").hidden = true;
  paymentNotice.hidden = true;
}
async function loadPlans() {
  try {
    const result = await api("/plans");
    registerPlan.replaceChildren();
    if (!result.plans.length) {
      registerPlan.add(new Option("No subscription plans are available yet", ""));
      registerFields.disabled = true;
      serviceStatus.classList.add("is-online");
      serviceStatusText.textContent = "HUB is connected, but no subscription plans have been published yet.";
      return;
    }
    registerPlan.add(new Option("Choose a plan", ""));
    for (const plan of result.plans) {
      const price = (Number(plan.price_cents) / 100).toLocaleString("en-CA", {
        style: "currency", currency: plan.currency || "BRL"
      });
      const interval = plan.billing_interval === "yearly" ? "year" : "month";
      registerPlan.add(new Option(plan.name + " · " + price + " / " + interval, plan.id));
    }
    registerFields.disabled = false;
    paymentNotice.hidden = true;
    serviceStatus.classList.add("is-online");
    serviceStatusText.textContent = "Connected to HUB account services.";
  } catch (error) {
    registerFields.disabled = true;
    serviceStatus.classList.add("is-error");
    serviceStatusText.textContent = error.message || "HUB account service is currently unavailable.";
  }
}
document.querySelector("#signin-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(signInMessage, "");
  const form = new FormData(event.currentTarget);
  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const result = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: form.get("username"), password: form.get("password") })
    });
    sessionStorage.setItem(TOKEN_KEY, result.accessToken);
    const profile = await api("/auth/me");
    showAccount(profile);
  } catch (error) {
    if (error.code === "account_pending") setMessage(signInMessage, error.message, "error");
    else setMessage(signInMessage, error.message, "error");
    if (error.status === 401) sessionStorage.removeItem(TOKEN_KEY);
  } finally { button.disabled = false; }
});
document.querySelector("#register-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(registerMessage, "");
  if (registerFields.disabled) return;
  const form = new FormData(event.currentTarget);
  const button = document.querySelector("#register-submit");
  button.disabled = true;
  try {
    const result = await api("/checkout/create", {
      method: "POST",
      body: JSON.stringify({
        username: form.get("username"),
        password: form.get("password"),
        planId: form.get("planId")
      })
    });
    if (!result.checkoutUrl) throw new Error("The payment service did not return a checkout link.");
    setMessage(registerMessage, "Your secure checkout is ready. Redirecting to InfinitePay…", "success");
    window.location.assign(result.checkoutUrl);
  } catch (error) {
    setMessage(registerMessage, error.message, "error");
  } finally { button.disabled = false; }
});
document.querySelector("#signout-button").addEventListener("click", async () => {
  try { await api("/auth/logout", { method: "POST" }); } catch {}
  sessionStorage.removeItem(TOKEN_KEY);
  accountResult.hidden = true;
  document.querySelector("#sign-in").hidden = false;
  document.querySelector("#create-account").hidden = false;
  paymentNotice.hidden = false;
});
const mode = new URLSearchParams(window.location.search).get("mode");
const target = mode === "register" ? document.querySelector("#create-account") : document.querySelector("#sign-in");
if (target) target.scrollIntoView({ block: "nearest", behavior: "smooth" });


async function verifyCheckoutReturn() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("payment") !== "return") return;
  const order_nsu = params.get("order_nsu") || "";
  const transaction_nsu = params.get("transaction_nsu") || "";
  const slug = params.get("slug") || "";
  const receipt_url = params.get("receipt_url") || "";
  const capture_method = params.get("capture_method") || "";
  serviceStatus.classList.remove("is-error");
  serviceStatusText.textContent = "Checking your payment directly with InfinitePay…";
  try {
    const result = await api("/payments/verify", {
      method: "POST",
      body: JSON.stringify({ order_nsu, transaction_nsu, slug, receipt_url, capture_method })
    });
    serviceStatus.classList.add("is-online");
    serviceStatusText.textContent = result.message || "Payment confirmed. You can now sign in.";
    setMessage(registerMessage, result.message || "Payment confirmed. You can now sign in.", "success");
  } catch (error) {
    serviceStatus.classList.add("is-error");
    serviceStatusText.textContent = error.message || "Payment is not confirmed yet. The HUB will update automatically when InfinitePay confirms it.";
  } finally {
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

(async () => {
  await loadPlans();
  await verifyCheckoutReturn();
  if (sessionStorage.getItem(TOKEN_KEY)) {
    try { showAccount(await api("/auth/me")); }
    catch { sessionStorage.removeItem(TOKEN_KEY); }
  }
})();
