import { hubRequest, HubRequestError } from "../shared/hub-api.js";

export { hubRequest, HubRequestError };

export function formatPlanPrice(priceCents) {
  return new Intl.NumberFormat("en-CA",{style:"currency",currency:"BRL"}).format(Number(priceCents)/100);
}
