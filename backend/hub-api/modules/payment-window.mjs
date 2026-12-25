export const PAYMENT_WINDOW_MINUTES = 10;
export const CHECKOUT_ATTEMPT_RETRY_SECONDS = 90;
export const PAYMENT_WINDOW_TOLERANCE_MS = 5000;

export function isWithinTenMinuteCheckoutWindow(createdAt, dueAt) {
  const start = new Date(createdAt).getTime();
  const end = new Date(dueAt).getTime();
  return Number.isFinite(start) &&
    Number.isFinite(end) &&
    end > start &&
    end - start <= PAYMENT_WINDOW_MINUTES * 60_000 + PAYMENT_WINDOW_TOLERANCE_MS;
}
