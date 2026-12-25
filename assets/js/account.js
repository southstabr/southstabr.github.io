const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

const mode = new URLSearchParams(window.location.search).get("mode");
const target = mode === "register" ? document.querySelector("#create-account") : document.querySelector("#sign-in");
if (target) {
  target.setAttribute("data-requested", "true");
  target.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
