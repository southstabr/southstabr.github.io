const DEFAULT_BILLING_HOUR = 12;

function validTimeZone(value) {
  if (typeof value !== "string" || value.length < 3 || value.length > 80) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date()); return true; }
  catch { return false; }
}

function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)]));
}

function zonedLocalToUtc(parts, timeZone) {
  const wanted = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  let candidate = wanted;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const actual = zonedParts(new Date(candidate), timeZone);
    const represented = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const delta = wanted - represented;
    if (delta === 0) return new Date(candidate).toISOString();
    candidate += delta;
  }
  throw new RangeError("The selected billing date could not be resolved in the selected time zone.");
}

export function calculatePlanChangeAmounts(monthlyPriceCents) {
  const price = Number(monthlyPriceCents);
  if (!Number.isSafeInteger(price) || price < 1) throw new RangeError("The destination plan must have a positive integer price in cents.");
  const fee = Math.round(price * 0.5);
  return { monthlyPriceCents: price, feeAmountCents: fee, initialTotalCents: price + fee };
}

export function calculateFirstRecurringDate(paidAt, billingDay, timeZone) {
  const paid = paidAt instanceof Date ? paidAt : new Date(paidAt);
  const day = Number(billingDay);
  if (!Number.isFinite(paid.getTime())) throw new RangeError("A valid payment confirmation date is required.");
  if (!Number.isInteger(day) || day < 1 || day > 31) throw new RangeError("Billing day must be an integer from 1 to 31.");
  if (!validTimeZone(timeZone)) throw new RangeError("A valid IANA time zone is required.");
  const local = zonedParts(paid, timeZone);
  const absoluteMonth = local.year * 12 + local.month - 1 + 2;
  const year = Math.floor(absoluteMonth / 12);
  const monthIndex = absoluteMonth % 12;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return zonedLocalToUtc({
    year, month: monthIndex + 1, day: Math.min(day, lastDay),
    hour: DEFAULT_BILLING_HOUR, minute: 0, second: 0
  }, timeZone);
}

export function progressiveOccurrenceAction(number) {
  const n = Math.max(1, Math.trunc(Number(number) || 1));
  if (n === 1) return { kind: "warning", level: 1 };
  if (n === 2) return { kind: "temporary_restriction", durationHours: 24 };
  if (n === 3) return { kind: "revoke_competing_session" };
  return { kind: "penalty", level: 4 };
}

export { validTimeZone };
