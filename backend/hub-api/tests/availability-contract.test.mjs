import test from "node:test";
import assert from "node:assert/strict";
import { isGlobalAvailabilityResponse } from "../../../assets/js/shared/availability-contract.js";

function response(status, headers = {}) {
  return {
    status,
    headers: { get(name) { return headers[String(name).toLowerCase()] ?? null; } }
  };
}

test("all 429 capacity and queue refusals stay operation-scoped", () => {
  for (const code of [
    "GLOBAL_CAPACITY_LIMIT", "SERVICE_CAPACITY_LIMIT", "SERVICE_RATE_LIMIT",
    "QUEUE_FULL", "QUEUE_WAIT_EXPIRED", "P0_RATE_LIMIT", "P1_RATE_LIMIT"
  ]) {
    assert.equal(isGlobalAvailabilityResponse(response(429, {
      "x-southstabr-availability": "unavailable",
      "x-southstabr-availability-scope": "identity_and_data"
    }), {
      error: code,
      availability: { status: "unavailable", scope: "identity_and_data" }
    }), false, code);
  }
});

test("provider-local 503 failures do not become a global outage", () => {
  assert.equal(isGlobalAvailabilityResponse(response(503), { error: "database_unavailable" }), false);
  assert.equal(isGlobalAvailabilityResponse(response(503), {
    availability: { status: "unavailable", scope: "resource:finance_d1", code: "COORDINATOR_TIMEOUT" }
  }), false);
});

test("global coordinator failures require an explicit global scope", () => {
  assert.equal(isGlobalAvailabilityResponse(response(503), { error: "COORDINATOR_TIMEOUT" }), false);
  assert.equal(isGlobalAvailabilityResponse(response(503, {
    "x-southstabr-availability": "unavailable",
    "x-southstabr-availability-scope": "identity_and_authorization_gateway"
  }), { error: "COORDINATOR_TIMEOUT" }), true);
});

test("an explicitly scoped global body signal is accepted", () => {
  assert.equal(isGlobalAvailabilityResponse(response(503), {
    availability: {
      status: "unavailable",
      scope: "identity_and_authorization_gateway",
      code: "COORDINATOR_UNAVAILABLE"
    }
  }), true);
});

test("an unscoped availability header is insufficient to block the application", () => {
  assert.equal(isGlobalAvailabilityResponse(response(503, {
    "x-southstabr-availability": "unavailable"
  }), {}), false);
});
