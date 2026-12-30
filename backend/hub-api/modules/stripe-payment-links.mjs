const VALID_PLAN_CODE = /^[a-z0-9-]{1,64}$/;
const VALID_LINK_ID = /^plink_[A-Za-z0-9]+$/;
function safeEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const id = typeof entry.id === "string" ? entry.id.trim() : "";
  const rawUrl = typeof entry.url === "string" ? entry.url.trim() : "";
  if (!VALID_LINK_ID.test(id) || !rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "buy.stripe.com" ||
        url.username || url.password || url.port || url.search || url.hash ||
        !/^\/[A-Za-z0-9]+$/.test(url.pathname)) return null;
    return { id, url: url.origin + url.pathname };
  } catch { return null; }
}
export function parseStripePaymentLinks(value) {
  let source = value;
  if (typeof source === "string") {
    try { source = source ? JSON.parse(source) : {}; } catch { return {}; }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  const result = {}, usedIds = new Set();
  for (const [planCode, entry] of Object.entries(source)) {
    if (!VALID_PLAN_CODE.test(planCode)) continue;
    const safe = safeEntry(entry);
    if (!safe || usedIds.has(safe.id)) continue;
    result[planCode] = safe;
    usedIds.add(safe.id);
  }
  return result;
}
export function resolvePlanStripePaymentLink(planCode, configuredLinks, fallbackUrl = "", fallbackId = "") {
  const links = parseStripePaymentLinks(configuredLinks);
  if (links[planCode]) return links[planCode];
  if (planCode !== "essential-monthly") return null;
  return safeEntry({ id: fallbackId, url: fallbackUrl });
}
export function stripePaymentLinkMatchesCheckoutUrl(checkoutUrl, configuredLink, orderReference) {
  if (!configuredLink || typeof checkoutUrl !== "string" || typeof orderReference !== "string") return false;
  try {
    const actual = new URL(checkoutUrl), expected = new URL(configuredLink.url);
    return actual.origin === expected.origin && actual.pathname === expected.pathname &&
      actual.searchParams.get("client_reference_id") === orderReference &&
      actual.searchParams.getAll("client_reference_id").length === 1;
  } catch { return false; }
}
export function hasCompleteStripePaymentLinks(configuredLinks, fallbackUrl = "", fallbackId = "") {
  const required = ["essential-monthly","plus-monthly","premium-monthly","family-premium-monthly","family-advanced-monthly"];
  const resolved = required.map(code => resolvePlanStripePaymentLink(code, configuredLinks, fallbackUrl, fallbackId));
  return resolved.every(Boolean) && new Set(resolved.map(item => item.id)).size === required.length;
}
