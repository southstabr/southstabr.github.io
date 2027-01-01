import { createCentralizer } from "../centralizer/centralizer.mjs?v=20261231-essential-content-r2";
import { registerHomePresentation } from "./home-presentation.mjs?v=20261231-essential-directory-r3";
import { coreRequest, clearCoreIdentitySnapshot } from "../shared/core-api.js?v=southstabr-session-routing-v7";
import { getSessionState } from "../shared/auth-routing.js?v=southstabr-session-routing-v7";

const page = document.querySelector(".home-page");
if (page) {
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduceMotion = () => reduceMotionQuery.matches;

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

  // Keep the public homepage public, but let its account actions reflect
  // the verified Core session. The page itself is never redirected.
  const authActions = page.querySelector(".hero-actions");
  const registerAction = authActions?.querySelector('[data-home-auth-action="register"]');
  const signInAction = authActions?.querySelector('[data-home-auth-action="signin"]');
  const dashboardAction = authActions?.querySelector('[data-home-auth-action="dashboard"]');
  const authStatus = authActions?.querySelector("[data-home-auth-status]");
  const unavailableCopy = {
    "pt-BR": "O acesso à conta está temporariamente indisponível. Tente novamente em instantes.",
    "es-AR": "El acceso a la cuenta no está disponible temporalmente. Inténtalo de nuevo en unos minutos.",
    "en-CA": "Account access is temporarily unavailable. Please try again shortly."
  };
  let identityRequest = null;
  let identityRefreshQueued = false;
  let identityRefreshNeedsFresh = false;

  function applyHomeAuthState(state) {
    if (!authActions) return;
    const authenticated = state === "authenticated";
    const expired = state === "expired";

    authActions.dataset.authState = state;
    if (state === "pending") authActions.setAttribute("aria-busy", "true");
    else authActions.removeAttribute("aria-busy");

    // Keep public registration and sign-in navigation available during a
    // Core outage. The destination owns its fail-closed response; hiding both
    // links here would strand visitors and turn a temporary outage into a
    // navigation dead end. Only the authenticated dashboard action is hidden.
    if (state === "pending") return;
    if (["unavailable", "network-error", "timeout"].includes(state)) {
      if (registerAction) registerAction.hidden = false;
      if (signInAction) signInAction.hidden = false;
      if (dashboardAction) dashboardAction.hidden = true;
      const message = unavailableCopy[document.documentElement.lang] || unavailableCopy["en-CA"];
      if (authStatus) {
        authStatus.textContent = message;
        authStatus.hidden = false;
      }
      authActions.setAttribute("aria-label", message);
      return;
    }

    if (authStatus) {
      authStatus.hidden = true;
      authStatus.textContent = "";
    }
    authActions.setAttribute("aria-label", "Account access");
    if (registerAction) registerAction.hidden = authenticated || expired;
    if (signInAction) signInAction.hidden = authenticated;
    if (dashboardAction) dashboardAction.hidden = !authenticated;
  }

  function requestHomeAuthRefresh(forceFresh = false) {
    if (!authActions) return;
    if (forceFresh) identityRefreshNeedsFresh = true;

    if (identityRequest) {
      identityRefreshQueued = true;
      return;
    }

    identityRequest = (async () => {
      try {
        do {
          identityRefreshQueued = false;
          const refreshIdentity = identityRefreshNeedsFresh;
          identityRefreshNeedsFresh = false;
          if (refreshIdentity) clearCoreIdentitySnapshot();

          // Keep the last stable presentation during refresh. On first load the
          // register/sign-in links are already visible in the static HTML.
          applyHomeAuthState("pending");
          let state = "unavailable";
          try {
            state = await getSessionState(coreRequest);
          } catch {
            state = "unavailable";
          }

          if (!identityRefreshQueued) applyHomeAuthState(state);
        } while (identityRefreshQueued);
      } finally {
        identityRequest = null;
        if (identityRefreshQueued) requestHomeAuthRefresh();
      }
    })();
  }

  // Only actual session changes invalidate the shared identity snapshot.
  // Focus/visibility checks may reuse Core's short-lived cache instead of
  // repeatedly generating network requests that can stall for 25 seconds.
  window.addEventListener("southstar:languagechange", () => {
    if (authActions?.dataset.authState === "unavailable") applyHomeAuthState("unavailable");
  });
  window.addEventListener("southstar:auth-change", () => requestHomeAuthRefresh(true));
  window.addEventListener("pageshow", event => {
    if (event.persisted) requestHomeAuthRefresh(true);
  });
  window.addEventListener("focus", () => requestHomeAuthRefresh());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") requestHomeAuthRefresh();
  });
  window.addEventListener("storage", event => {
    if (event.key === "southstar.auth-event.v1") requestHomeAuthRefresh(true);
  });

  let authChannel = null;
  try {
    if (typeof BroadcastChannel === "function") {
      authChannel = new BroadcastChannel("southstar-auth");
      authChannel.addEventListener("message", event => {
        if (event.data?.type === "session-changed") requestHomeAuthRefresh(true);
      });
    }
  } catch {
    authChannel = null;
  }
  window.addEventListener("pagehide", () => {
    try { authChannel?.close(); } catch {}
  }, { once: true });

  applyHomeAuthState("pending");
  requestHomeAuthRefresh();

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
