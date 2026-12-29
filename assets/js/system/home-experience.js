import { createCentralizer } from "../centralizer/centralizer.mjs?v=20261228-centralizer-v18";
import { registerHomePresentation } from "./home-presentation.mjs?v=20261228-neutral-black-v2";
import { coreRequest } from "../shared/core-api.js";
import { hasAuthenticatedProfile } from "../shared/auth-routing.js";

const page = document.querySelector(".home-page");
if (page) {
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduceMotion = () => reduceMotionQuery.matches;

  // Public home content stays available while identity is checked. Only the
  // account actions change after Core returns an authoritative session result.
  const accountActions = page.querySelector(".hero-actions");
  const registerAction = accountActions?.querySelector('[data-home-auth-action="register"]');
  const signInAction = accountActions?.querySelector('[data-home-auth-action="signin"]');
  if (accountActions) accountActions.dataset.authState = "checking";

  coreRequest("/auth/me").then(profile => {
    if (!accountActions) return;
    if (hasAuthenticatedProfile(profile)) {
      registerAction?.remove();
      signInAction?.remove();
      let dashboardAction = accountActions.querySelector('[data-home-auth-action="dashboard"]');
      if (!dashboardAction) {
        dashboardAction = document.createElement("a");
        dashboardAction.className = "button-text";
        dashboardAction.href = "/dashboard/";
        dashboardAction.dataset.homeAuthAction = "dashboard";
        dashboardAction.textContent = document.documentElement.lang.startsWith("pt") ? "Abrir painel" :
          document.documentElement.lang.startsWith("es") ? "Abrir panel" : "Open dashboard";
        accountActions.append(dashboardAction);
      }
      accountActions.dataset.authState = "authenticated";
      return;
    }
    accountActions.dataset.authState = "unauthenticated";
  }).catch(error => {
    // Expired sessions are guests; transport and server failures stay unknown.
    if (accountActions) accountActions.dataset.authState = Number(error?.status) === 401 ? "unauthenticated" : "unavailable";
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
