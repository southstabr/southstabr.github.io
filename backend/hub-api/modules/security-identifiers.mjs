import { createHash } from "node:crypto";

const PAYMENT_EVENTS = new Set(["created","paid","settled","canceled","refunded","payment_failed"]);

export function loginAttemptKey(username, clientAddress) {
  const identity = String(username || "").trim().toLowerCase().slice(0,50);
  const address = String(clientAddress || "unknown").trim().slice(0,100);
  return createHash("sha256").update(identity+"|"+address).digest("hex");
}

export function webhookEventType(body) {
  const supplied = [body?.event,body?.event_type,body?.type].find(value=>typeof value==="string" && value.trim());
  if (supplied) {
    const normalized = supplied.trim().toLowerCase().replace(/^payment[._-]/,"");
    return PAYMENT_EVENTS.has(normalized) ? normalized : "unknown";
  }
  if (typeof body?.transaction_nsu==="string" && (typeof body?.invoice_slug==="string" || typeof body?.slug==="string")) {
    return "payment_notice";
  }
  return body?.order_nsu ? "created" : "unknown";
}

export function webhookEventId(body, eventType) {
  const supplied = [body?.event_id,body?.notification_id,body?.id].find(value=>typeof value==="string" && value.trim());
  if (supplied) return ("provider:"+supplied.trim()).slice(0,255);
  const order = String(body?.order_nsu || "missing").slice(0,100);
  const transaction = String(body?.transaction_nsu || body?.invoice_slug || body?.slug || "none").slice(0,100);
  return (order+":"+transaction+":"+eventType).slice(0,255);
}

export function webhookPayloadHash(body) {
  return createHash("sha256").update(JSON.stringify(body ?? {})).digest("hex");
}
