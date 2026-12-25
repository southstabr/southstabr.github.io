import test from "node:test";
import assert from "node:assert/strict";
import { loginAttemptKey, webhookEventType, webhookEventId, webhookPayloadHash } from "../modules/security-identifiers.mjs";

test("login rate-limit key is deterministic and does not expose identity data",()=>{
  const first=loginAttemptKey("Sample.User","203.0.113.5");
  assert.equal(first,loginAttemptKey("sample.user","203.0.113.5"));
  assert.notEqual(first,loginAttemptKey("sample.user","203.0.113.6"));
  assert.match(first,/^[a-f0-9]{64}$/);
  assert.ok(!first.includes("Sample"));
});

test("webhook event detection supports event name and documented payment payload",()=>{
  assert.equal(webhookEventType({event:"payment.refunded"}),"refunded");
  assert.equal(webhookEventType({event_type:"settled"}),"settled");
  assert.equal(webhookEventType({order_nsu:"HUB-1"}),"created");
  assert.equal(webhookEventType({order_nsu:"HUB-1",transaction_nsu:"TX",invoice_slug:"slug"}),"payment_notice");
});

test("webhook idempotency key is stable per order and event",()=>{
  const body={order_nsu:"HUB-1",transaction_nsu:"TX",invoice_slug:"slug"};
  assert.equal(webhookEventId(body,"paid"),webhookEventId(body,"paid"));
  assert.notEqual(webhookEventId(body,"paid"),webhookEventId(body,"refunded"));
  assert.match(webhookPayloadHash(body),/^[a-f0-9]{64}$/);
});
