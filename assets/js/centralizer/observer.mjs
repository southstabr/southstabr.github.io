/**
 * CENTRALIZER OBSERVER
 * Watches geometry and global presentation inputs that can change a choice.
 * Individual components keep ownership of their own functional behaviour.
 */
export function createPresentationObserver({
  region,
  footer,
  windowRef,
  documentRef,
  onChange
}) {
  let started = false;
  let resizeObserver = null;
  let mutationObserver = null;
  const cleanups = [];

  function listen(target, name, handler, options) {
    target?.addEventListener?.(name, handler, options);
    cleanups.push(() => target?.removeEventListener?.(name, handler, options));
  }

  function start() {
    if (started) return api;
    started = true;

    if ("ResizeObserver" in windowRef) {
      resizeObserver = new windowRef.ResizeObserver(onChange);
      if (region) resizeObserver.observe(region);
      if (footer && footer !== region) resizeObserver.observe(footer);
    }

    if ("MutationObserver" in windowRef) {
      mutationObserver = new windowRef.MutationObserver(onChange);
      mutationObserver.observe(documentRef.documentElement, {
        attributes: true,
        attributeFilter: [
          "data-theme",
          "lang",
          "data-device-class",
          "data-viewport-profile",
          "data-layout-flow"
        ]
      });
    }

    listen(windowRef, "resize", onChange, { passive: true });
    listen(windowRef, "orientationchange", onChange, { passive: true });
    listen(windowRef.visualViewport, "resize", onChange, { passive: true });
    listen(windowRef, "southstar:viewportcompatibilitychange", onChange);
    listen(windowRef, "southstar:languagechange", onChange);
    listen(windowRef, "pageshow", onChange);

    documentRef.fonts?.ready?.then(() => {
      if (started) onChange();
    });

    return api;
  }

  function destroy() {
    started = false;
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();
    cleanups.splice(0).forEach(remove => remove());
  }

  const api = { start, destroy };
  return api;
}
