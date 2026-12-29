import { createCentralizer } from "../centralizer/centralizer.mjs?v=20261228-centralizer-v18";
import { registerHomePresentation } from "./home-presentation.mjs?v=20261228-neutral-black-v2";
import { coreRequest, clearCoreIdentitySnapshot } from "../shared/core-api.js?v=southstabr-session-routing-v7";
import { hasAuthenticatedProfile } from "../shared/auth-routing.js?v=southstabr-session-routing-v7";

const page = document.querySelector(".home-page");
if (page) {
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduceMotion = () => reduceMotionQuery.matches;

  // Public home content stays available. Account actions are shown only
  // after Core has identified the current browser session.
  const accountActions = page.querySelector(".hero-actions");
  const registerAction = accountActions?.querySelector('[data-home-auth-action="register"]');
  const signInAction = accountActions?.querySelector('[data-home-auth-action="signin"]');
  let dashboardAction = accountActions?.querySelector('[data-home-auth-action="dashboard"]');
  let authRefresh = null;
  let authRefreshAgain = false;
  let authChannel = null;

  function setHomeAuthState(state) {
    if (!accountActions) return;
    accountActions.dataset.authState = state;
    const guest = state === "unauthenticated";
    const expired = state === "expired";
    const authenticated = state === "authenticated";
    if (registerAction) registerAction.hidden = !guest;
    if (signInAction) {
      signInAction.hidden = !(guest || expired);
      signInAction.textContent = expired
        ? (document.documentElement.lang.startsWith("pt") ? "Entrar novamente" :
          document.documentElement.lang.startsWith("es") ? "Volver a iniciar sesión" : "Sign in again")
        : (document.documentElement.lang.startsWith("pt") ? "Entrar" :
          document.documentElement.lang.startsWith("es") ? "Iniciar sesión" : "Sign in");
    }
    if (authenticated && !dashboardAction) {
      dashboardAction = document.createElement("a");
      dashboardAction.className = "button-text";
      dashboardAction.href = "/dashboard/";
      dashboardAction.dataset.homeAuthAction = "dashboard";
      accountActions.append(dashboardAction);
    }
    if (dashboardAction) {
      dashboardAction.hidden = !authenticated;
      dashboardAction.textContent = document.documentElement.lang.startsWith("pt") ? "Abrir painel" :
        document.documentElement.lang.startsWith("es") ? "Abrir panel" : "Open dashboard";
    }
    let status = accountActions.querySelector("[data-home-auth-status]");
    if (!status) {
      status = document.createElement("span");
      status.dataset.homeAuthStatus = "";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      accountActions.append(status);
    }
    status.hidden = !["checking", "unavailable"].includes(state);
    status.textContent = state === "checking"
      ? (document.documentElement.lang.startsWith("pt") ? "Verificando sua sessão…" :
        document.documentElement.lang.startsWith("es") ? "Verificando tu sesión…" : "Checking your session…")
      : state === "unavailable"
        ? (document.documentElement.lang.startsWith("pt") ? "Não foi possível verificar sua sessão." :
          document.documentElement.lang.startsWith("es") ? "No pudimos verificar tu sesión." : "Your account status could not be checked.")
        : "";
  }

  function refreshHomeAuth(force = false) {
    if (authRefresh) {
      authRefreshAgain = authRefreshAgain || force;
      return authRefresh;
    }
    if (force) clearCoreIdentitySnapshot();
    setHomeAuthState("checking");
    authRefresh = coreRequest("/auth/me").then(profile => {
      setHomeAuthState(hasAuthenticatedProfile(profile) ? "authenticated" : "unavailable");
    }).catch(error => {
      setHomeAuthState(Number(error?.status) === 401 ? (error?.data?.error === "session_expired" ? "expired" : "unauthenticated") : "unavailable");
    }).finally(() => {
      authRefresh = null;
      if (authRefreshAgain) {
        authRefreshAgain = false;
        void refreshHomeAuth(true);
      }
    });
    return authRefresh;
  }

  function connectAuthChannel() {
    if (typeof BroadcastChannel !== "function" || authChannel) return;
    try {
      authChannel = new BroadcastChannel("southstar-auth");
      authChannel.addEventListener("message", event => {
        if (event.data?.type === "session-changed") void refreshHomeAuth(true);
      });
    } catch {
      authChannel = null;
    }
  }

  void refreshHomeAuth();
  window.addEventListener("southstar:auth-change", () => { void refreshHomeAuth(true); });
  window.addEventListener("storage", event => {
    if (event.key === "southstar.auth-event.v1") void refreshHomeAuth(true);
  });
  connectAuthChannel();
  window.addEventListener("pagehide", () => {
    authChannel?.close();
    authChannel = null;
  });
  window.addEventListener("pageshow", event => {
    connectAuthChannel();
    if (event.persisted) void refreshHomeAuth(true);
  });
  window.addEventListener("focus", () => { void refreshHomeAuth(true); });
  window.addEventListener("southstar:languagechange", () => {
    if (accountActions?.dataset.authState) setHomeAuthState(accountActions.dataset.authState);
  });

  page.querySelectorAll("[data-scroll-to]").forEach(control => {
    control.addEventListener("click", event => {
      const requestedId = control.dataset.scrollTo;
      const target = requestedId === "product-showcase"
        ? page.querySelector(page.dataset.productShowcase === "preview" ? ".preview-wrap" : ".home-products")
        : document.getElementById(requestedId);
      if (!target || target.hidden) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
    });
  });

  const tabs = Array.from(page.querySelectorAll("[data-preview-tab]"));
  const panels = Array.from(page.querySelectorAll("[data-preview-panel]"));
  let preferredPreviewName = tabs.find(tab => tab.getAttribute("aria-selected") === "true")?.dataset.previewTab || "dictionary";

  function activatePreview(name, moveFocus = false, rememberChoice = true) {
    const selected = tabs.find(tab => tab.dataset.previewTab === name);
    if (!selected || selected.hidden || getComputedStyle(selected).display === "none") return;
    if (rememberChoice) preferredPreviewName = name;

    tabs.forEach(tab => {
      const active = tab === selected;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach(panel => {
      const active = panel.dataset.previewPanel === name;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    if (moveFocus) selected.focus();
  }

  tabs.forEach(tab => {
    tab.addEventListener("click", () => activatePreview(tab.dataset.previewTab));
    tab.addEventListener("keydown", event => {
      const visibleTabs = tabs.filter(item => !item.hidden && getComputedStyle(item).display !== "none");
      const currentIndex = visibleTabs.indexOf(tab);
      if (currentIndex < 0) return;
      let nextIndex = currentIndex;
      if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % visibleTabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + visibleTabs.length) % visibleTabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = visibleTabs.length - 1;
      else return;
      event.preventDefault();
      activatePreview(visibleTabs[nextIndex].dataset.previewTab, true);
    });
  });

  const preview = page.querySelector(".preview-window");
  const previewWrap = preview?.closest(".preview-wrap");
  const directory = page.querySelector(".home-products");

  function restoreEssentialDirectory(reason = "runtime-initialisation-failed") {
    if (previewWrap) previewWrap.hidden = true;
    if (directory) {
      directory.hidden = false;
      directory.dataset.contentMode = "compact";
      delete directory.dataset.extensionActive;
    }
    page.dataset.productShowcase = "directory";
    page.dataset.centralizerFallback = reason;
    page.dataset.centralizerState = "fallback";
  }

  page.addEventListener("southstar:centralizerchange", event => {
    const active = new Set(event.detail?.activeExtensions || []);
    const hasSecondaryTabs = active.has("C1");
    const mode = hasSecondaryTabs ? "complete" : "compact";
    if (preview) preview.dataset.contentMode = mode;
    if (previewWrap) previewWrap.dataset.contentMode = mode;
    if (directory) directory.dataset.contentMode = mode;

    if (!hasSecondaryTabs) {
      const activeTab = tabs.find(tab => tab.getAttribute("aria-selected") === "true");
      if (activeTab?.hidden) activatePreview("dictionary", document.activeElement === activeTab, false);
    } else if (preferredPreviewName) {
      activatePreview(preferredPreviewName, false, false);
    }
  });

  try {
    const centralizer = createCentralizer({ page, region: page.querySelector(".home-hero") });
    registerHomePresentation(centralizer);
    centralizer.start();
  } catch (error) {
    restoreEssentialDirectory();
    window.console?.error?.("SOUTHSTABR homepage presentation engine could not start.", error);
  }

  // Pointer lighting is supplementary and never makes layout decisions.
  if (preview && window.matchMedia("(pointer:fine)").matches && !reduceMotion()) {
    preview.addEventListener("pointermove", event => {
      const bounds = preview.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100));
      const y = Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100));
      preview.style.setProperty("--pointer-x", x + "%");
      preview.style.setProperty("--pointer-y", y + "%");
    }, { passive: true });
    preview.addEventListener("pointerleave", () => {
      preview.style.setProperty("--pointer-x", "68%");
      preview.style.setProperty("--pointer-y", "22%");
    }, { passive: true });
  }


}
