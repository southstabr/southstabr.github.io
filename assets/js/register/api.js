import { hubRequest, HubRequestError } from "../shared/hub-api.js";

export { hubRequest, HubRequestError };

export function formatPlanPrice(priceCents) {
  const locale = window.SouthstarLanguage?.getLanguage?.() || "en-CA";
  return new Intl.NumberFormat(locale,{style:"currency",currency:"BRL"}).format(Number(priceCents)/100);
}
