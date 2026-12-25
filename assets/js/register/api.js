import { HUB_API_BASE, HUB_SESSION_KEY } from "./config.js";

export class HubRequestError extends Error {
  constructor(message, { code = "request_failed", status = 0 } = {}) {
    super(message);
    this.name = "HubRequestError";
    this.code = code;
    this.status = status;
  }
}

export async function hubRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined) headers.set("Content-Type", "application/json");

  const token = sessionStorage.getItem(HUB_SESSION_KEY);
  if (token) headers.set("Authorization", "Bearer " + token);

  let response;
  try {
    response = await fetch(HUB_API_BASE + path, {
      ...options,
      headers,
      mode: "cors",
      cache: "no-store",
      credentials: "omit",
    });
  } catch {
    throw new HubRequestError("The HUB could not be reached. Check your connection and try again.", {
      code: "hub_unavailable",
    });
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    throw new HubRequestError("The HUB returned an unreadable response. Please try again.", {
      code: "invalid_response",
      status: response.status,
    });
  }

  if (!response.ok) {
    throw new HubRequestError(data.message || "The request could not be completed.", {
      code: data.error || "request_failed",
      status: response.status,
    });
  }
  return data;
}

export function formatPlanPrice(priceCents) {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "BRL",
  }).format(Number(priceCents) / 100);
}
