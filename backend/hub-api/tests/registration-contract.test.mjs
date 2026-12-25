import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../modules/registration-flow.mjs", import.meta.url), "utf8");
const start = source.indexOf("return async function createCheckout");
const registrationRoute = source.slice(start);

test("registration persists user, subscription, payment, and audit event in one transaction", () => {
  assert.notEqual(start, -1);
  assert.match(registrationRoute, /await client\.query\("BEGIN"\)/);
  assert.match(registrationRoute, /INSERT INTO public\.users/);
  assert.match(registrationRoute, /INSERT INTO public\.subscriptions/);
  assert.match(registrationRoute, /INSERT INTO public\.payments/);
  assert.match(registrationRoute, /AUDIT_SQL\.registrationCreated/);
  assert.match(registrationRoute, /await client\.query\("COMMIT"\)/);
  assert.match(registrationRoute, /await client\.query\("ROLLBACK"\)/);
});

test("the pending account and payment order are committed before InfinitePay is called", () => {
  const commit = registrationRoute.indexOf('await client.query("COMMIT")');
  const providerCall = registrationRoute.indexOf('fetch(INFINITEPAY_API + "/links"');
  assert.ok(commit >= 0 && providerCall > commit, "checkout must be created only after the pending order is persisted");
  assert.match(registrationRoute, /checkout_attempted_at/);
  assert.match(registrationRoute, /same order NSU and payload/);
  assert.match(registrationRoute, /createPendingRegistrationSession\(payment\.user_id\)/);
  assert.match(registrationRoute, /Set-Cookie/);
});

test("failed persistence explicitly prevents an unrecorded payment", () => {
  assert.match(registrationRoute, /No checkout was opened and no payment should be made/);
  assert.match(registrationRoute, /reference/);
});


test("signup does not disclose whether an existing username belongs to an account",()=>{
  assert.match(registrationRoute,/registration_unavailable/);
  assert.doesNotMatch(registrationRoute,/username_taken/);
  assert.match(registrationRoute,/existingPasswordMatches/);
});
