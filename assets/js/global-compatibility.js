import { initialiseLanguage } from "./shared/language-runtime.js";
import { SOUTHSTAR_LANGUAGE_CATALOGS } from "./shared/language-catalogs.js";

await initialiseLanguage(SOUTHSTAR_LANGUAGE_CATALOGS);
const pathname = window.location.pathname;
window.SouthstarLanguage?.setProduct(pathname.startsWith("/dictionary/") ? "lexora" : pathname.startsWith("/moneta/") ? "moneta" : "hub");

/* Phone-orientation guidance. The page stays mounted and its state is preserved. */
const compactTouchScreen = () => {
  const shortSide = Math.min(Number(screen.width) || 0, Number(screen.height) || 0);
  return navigator.maxTouchPoints > 0 && shortSide > 0 && shortSide <= 480;
};
const landscape = window.matchMedia("(orientation: landscape)");
let notice;
function updateOrientationNotice() {
  const shouldShow = compactTouchScreen() && landscape.matches;
  if (shouldShow && !notice) {
    notice = document.createElement("div");
    notice.id = "portrait-orientation-notice";
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");
    notice.textContent = "For the intended phone layout, return to portrait orientation. Your current page and work will remain in place.";
    document.body.append(notice);
  }
  if (notice) notice.hidden = !shouldShow;
}
updateOrientationNotice();
landscape.addEventListener?.("change", updateOrientationNotice);
window.addEventListener("resize", updateOrientationNotice, { passive: true });
window.addEventListener("orientationchange", updateOrientationNotice, { passive: true });
