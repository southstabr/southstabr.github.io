import test from "node:test";
import assert from "node:assert/strict";
import { isGlobalAvailabilityResponse } from "../../../assets/js/shared/availability-contract.js";

function response(status, headers = {}) {
  return {
    status,
    headers: { get(name) { return headers[String(name).toLowerCase()] ?? null; } }
  };
}

test("429 capacity and queue refusals stay local", () => {
  for (const code of [
    "GLOBAL_CAPACITY_LIMIT", "SERVICE_CAPACITY_LIMIT", "SERVICE_RATE_LIMIT",
    "QUEUE_FULL", "QUEUE_WAIT_EXPIRED", "P0_RATE_LIMIT", "P1_RATE_LIMIT"
  ]) {
    assert.equal(isGlobalAvailabilityResponse(response(429), { error: code }), false, code);
  }
});

test("provider-local failures do not become a global outage", () => {
  assert.equal(isGlobalAvailabilityResponse(response(503), { error: "database_unavailable" }), false);
  assert.equal(isGlobalAvailabilityResponse(response(503), {
    availability: { status: "unavailable", scope: "finance-provider", code: "FINANCE_D1_UNAVAILABLE" }
  }), false);
});

test("known global coordinator and identity failures remain visible", () => {
  for (const code of [
    "COORDINATOR_TIMEOUT", "COORDINATOR_UNAVAILABLE", "COORDINATOR_TRANSPORT_FAILED",
    "DURABLE_OBJECT_DAILY_ROW_LIMIT_REACHED", "AUTHORIZATION_UNAVAILABLE"
  ]) assert.equal(isGlobalAvailabilityResponse(response(503), { error: code }), true, code);
});

test("an explicitly scoped global signal is accepted from the Obsidian response", () => {
  assert.equal(isGlobalAvailabilityResponse(response(503, {
    "x-southstabr-availability": "unavailable",
    "x-southstabr-availability-scope": "identity_and_authorization_gateway"
  }), {}), true);
  assert.equal(isGlobalAvailabilityResponse(response(429, {
    "x-southstabr-availability": "unavailable",
    "x-southstabr-availability-scope": "global"
  }), {}), true);
});

test("an unscoped availability header is insufficient to block the application", () => {
  assert.equal(isGlobalAvailabilityResponse(response(503, {
    "x-southstabr-availability": "unavailable"
  }), {}), false);
});
