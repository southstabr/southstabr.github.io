const currentYear = String(new Date().getFullYear());
const year = document.querySelector("#current-year");
if (year) year.textContent = currentYear;
const footerMeasure = document.querySelector(".footer-copy-measure");
if (footerMeasure) footerMeasure.textContent = "© " + currentYear + " SOUTHSTABR";
