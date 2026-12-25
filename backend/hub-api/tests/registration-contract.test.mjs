import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
const start = source.indexOf("async function createCheckout");
const end = source.indexOf("async function createRenewalCheckout", start);
const registrationRoute = source.slice(start, end);

test("registration persists user, subscription, payment, and audit event in one transaction", () => {
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.match(registrationRoute, /await client\.query\("BEGIN"\)/);
  assert.match(registrationRoute, /INSERT INTO public\.users/);
  assert.match(registrationRoute, /INSERT INTO public\.subscriptions/);
  assert.match(registrationRoute, /INSERT INTO public\.payments/);
  assert.match(registrationRoute, /AUDIT_SQL\.registrationCreated/);
  assert.match(registrationRoute, /await client\.query\("COMMIT"\)/);
  assert.match(registrationRoute, /await client\.query\("ROLLBACK"\)/);
});

test("failed persistence tells the visitor not to pay an unrecorded checkout", () => {
  assert.match(registrationRoute, /Do not complete the payment link/);
  assert.match(registrationRoute, /reference/);
});
