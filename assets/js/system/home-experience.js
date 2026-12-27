const page = document.querySelector(".home-page");
if (page) {

  const scrollControls = Array.from(page.querySelectorAll("[data-scroll-to]"));
  const reduceScrollMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  scrollControls.forEach(control => {
    control.addEventListener("click", () => {
      const target = document.getElementById(control.dataset.scrollTo);
      if (!target) return;
      target.scrollIntoView({
        behavior: reduceScrollMotion ? "auto" : "smooth",
        block: "start"
      });
    });
  });

  const tabs = Array.from(page.querySelectorAll("[data-preview-tab]"));
  const panels = Array.from(page.querySelectorAll("[data-preview-panel]"));

  function activatePreview(name, moveFocus = false) {
    const selected = tabs.find(tab => tab.dataset.previewTab === name);
    if (!selected) return;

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

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activatePreview(tab.dataset.previewTab));
    tab.addEventListener("keydown", event => {
      let nextIndex = index;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;
      else return;
      event.preventDefault();
      activatePreview(tabs[nextIndex].dataset.previewTab, true);
    });
  });

  const preview = page.querySelector(".preview-window");
  if (preview && window.matchMedia("(pointer:fine)").matches) {
    preview.addEventListener("pointermove", event => {
      const bounds = preview.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100));
      const y = Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100));
      preview.style.setProperty("--pointer-x", x + "%");
      preview.style.setProperty("--pointer-y", y + "%");
    }, {passive:true});
    preview.addEventListener("pointerleave", () => {
      preview.style.setProperty("--pointer-x", "68%");
      preview.style.setProperty("--pointer-y", "22%");
    }, {passive:true});
  }

  const revealItems = Array.from(page.querySelectorAll("[data-reveal]"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(item => item.classList.add("is-visible"));
  } else {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        entry.target.classList.toggle("is-visible", entry.isIntersecting);
      });
    }, {threshold:0.08, rootMargin:"-6% 0px -6% 0px"});

    revealItems.forEach(item => {
      const bounds = item.getBoundingClientRect();
      const initiallyVisible = bounds.bottom > 0 && bounds.top < window.innerHeight;
      item.classList.toggle("is-visible", initiallyVisible);
      observer.observe(item);
    });
  }
  page.dataset.motionReady = "true";
}
