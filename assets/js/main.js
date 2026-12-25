import { hubRequest } from "./shared/hub-api.js";

const year = document.querySelector("#current-year");
if (year) year.textContent = String(new Date().getFullYear());

const sections = [...document.querySelectorAll("main section[id]")];
const navLinks = [...document.querySelectorAll(".main-nav a")];

if ("IntersectionObserver" in window && sections.length && navLinks.length) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      navLinks.forEach((link) => {
        const active = link.getAttribute("href") === `#${entry.target.id}`;
        link.classList.toggle("is-current", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }
  }, { rootMargin: "-35% 0px -55% 0px" });

  sections.forEach((section) => observer.observe(section));
}

async function redirectSignedInVisitors() {
  try {
    const profile = await hubRequest("/auth/me");
    const accessStatus = profile.access?.status;
    const destination = accessStatus === "active"
      ? "/dashboard/"
      : accessStatus === "payment_pending"
        ? "/account/?payment=pending"
        : "/renewal/";

    window.location.replace(destination);
  } catch (error) {
    // The public showcase remains available to signed-out visitors.
    // A temporary HUB outage must not turn the public landing page into a dead end.
    if (error.status !== 401) {
      console.warn("[SOUTHSTABR] Could not check the existing session.", error.message);
    }
  }
}

void redirectSignedInVisitors();
