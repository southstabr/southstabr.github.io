const page = document.querySelector(".home-page");
if (page) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const scrollControls = Array.from(page.querySelectorAll("[data-scroll-to]"));
  scrollControls.forEach(control => {
    control.addEventListener("click", () => {
      const target = document.getElementById(control.dataset.scrollTo);
      if (!target) return;
      target.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start"
      });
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
  const products = page.querySelector(".home-products");
  const secondaryTabs = tabs.filter(tab => tab.dataset.contentPriority === "secondary");
  const secondaryCards = Array.from(page.querySelectorAll(".product-tile[data-content-priority='secondary']"));

  function compactDecision(width, currentMode, enterAt, leaveAt) {
    if (!Number.isFinite(width) || width <= 0) return null;
    if (currentMode === null) return width <= enterAt;
    return currentMode ? width < leaveAt : width <= enterAt;
  }

  function updatePreviewPresentation(width) {
    if (!preview) return;
    const wasCompact = preview.dataset.contentMode === "compact"
      ? true
      : preview.dataset.contentMode === "complete"
        ? false
        : null;
    const compact = compactDecision(width, wasCompact, 440, 464);
    if (compact === null || compact === wasCompact) return;

    preview.dataset.contentMode = compact ? "compact" : "complete";
    if (previewWrap) previewWrap.dataset.contentMode = compact ? "compact" : "complete";
    secondaryTabs.forEach(tab => { tab.hidden = compact; });

    if (compact) {
      const active = tabs.find(tab => tab.getAttribute("aria-selected") === "true");
      if (active?.hidden) {
        const moveFocus = document.activeElement === active;
        activatePreview("dictionary", moveFocus, false);
      }
    } else if (preferredPreviewName) {
      activatePreview(preferredPreviewName, false, false);
    }
  }

  function updateProductPresentation(width) {
    if (!products) return;
    const wasCompact = products.dataset.contentMode === "compact"
      ? true
      : products.dataset.contentMode === "complete"
        ? false
        : null;
    const compact = compactDecision(width, wasCompact, 560, 584);
    if (compact === null || compact === wasCompact) return;

    products.dataset.contentMode = compact ? "compact" : "complete";
    secondaryCards.forEach(card => { card.hidden = compact; });
  }

  function fallbackContentWidth(element) {
    const style = getComputedStyle(element);
    const padding = (parseFloat(style.paddingInlineStart) || 0) + (parseFloat(style.paddingInlineEnd) || 0);
    return Math.max(0, element.clientWidth - padding);
  }

  function readInlineSize(entry, element) {
    const box = entry?.contentBoxSize;
    const firstBox = Array.isArray(box) ? box[0] : box;
    if (Number.isFinite(firstBox?.inlineSize)) return firstBox.inlineSize;
    if (Number.isFinite(entry?.contentRect?.width)) return entry.contentRect.width;
    return fallbackContentWidth(element);
  }

  function readAdaptiveRegionWidth(entry, element) {
    const measured = readInlineSize(entry, element);
    const root = document.documentElement;
    if (root.dataset.deviceClass !== "handheld") return measured;

    // Desktop-site mode can expose a much wider layout viewport on a phone.
    // The rendered region is capped by the device's true available screen width
    // so compact/complete decisions do not change when that browser option flips.
    const physicalWidth = parseFloat(root.style.getPropertyValue("--adaptive-effective-width"));
    const renderedWidth = element.getBoundingClientRect().width;
    if (!Number.isFinite(physicalWidth) || physicalWidth <= 0) return measured;
    return Math.max(0, Math.min(physicalWidth, renderedWidth > 0 ? renderedWidth : measured));
  }

  function measureAdaptiveRegions() {
    if (preview) updatePreviewPresentation(readAdaptiveRegionWidth(null, preview));
    if (products) updateProductPresentation(readAdaptiveRegionWidth(null, products));
    page.dataset.adaptiveContentReady = "true";
  }

  if ("ResizeObserver" in window) {
    const adaptiveObserver = new ResizeObserver(entries => {
      entries.forEach(entry => {
        if (entry.target === preview) {
          updatePreviewPresentation(readAdaptiveRegionWidth(entry, preview));
        } else if (entry.target === products) {
          updateProductPresentation(readAdaptiveRegionWidth(entry, products));
        }
      });
      page.dataset.adaptiveContentReady = "true";
    });
    if (preview) adaptiveObserver.observe(preview);
    if (products) adaptiveObserver.observe(products);
    measureAdaptiveRegions();
  } else {
    measureAdaptiveRegions();
    window.addEventListener("resize", measureAdaptiveRegions, { passive: true });
  }

  if (preview && window.matchMedia("(pointer:fine)").matches) {
    preview.addEventListener("pointermove", event => {
      const bounds = preview.getBoundingClientRect();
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

  const revealItems = Array.from(page.querySelectorAll("[data-reveal]"));
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(item => item.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        entry.target.classList.toggle("is-visible", entry.isIntersecting);
      });
    }, { threshold: 0.08, rootMargin: "-6% 0px -6% 0px" });

    revealItems.forEach(item => {
      const bounds = item.getBoundingClientRect();
      const initiallyVisible = bounds.bottom > 0 && bounds.top < window.innerHeight;
      item.classList.toggle("is-visible", initiallyVisible);
      revealObserver.observe(item);
    });
  }
  page.dataset.motionReady = "true";
}
