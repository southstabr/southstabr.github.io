import { coreRequest, CoreRequestError } from "../shared/core-api.js?v=southstabr-core-api-v11";

export { coreRequest, CoreRequestError };

export function formatPlanPrice(priceCents) {
  const locale = window.SouthstarLanguage?.getLanguage?.() || "en-CA";
  return new Intl.NumberFormat(locale,{style:"currency",currency:"BRL"}).format(Number(priceCents)/100);
}
