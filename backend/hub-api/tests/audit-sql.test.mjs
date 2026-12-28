import test from "node:test";
import assert from "node:assert/strict";
import { AUDIT_SQL } from "../modules/audit-sql.mjs";
const statements = Object.entries(AUDIT_SQL);
test("audit statements use explicitly typed JSON parameters", () => {
  assert.equal(statements.length, 4);
  for (const [name, sql] of statements) {
    const start = sql.indexOf("jsonb_build_object");
    assert.notEqual(start, -1, name);
    assert.deepEqual([...sql.slice(start).matchAll(/\$(\d+)(?!::)/g)].map(match => match[0]), []);
  }
});
test("registration, renewal, Stripe payment and product access audit events stay separate", () => {
  assert.match(AUDIT_SQL.registrationCreated, /checkout_created/);
  assert.match(AUDIT_SQL.registrationCreated, /provider','stripe'/);
  assert.match(AUDIT_SQL.renewalCheckoutCreated, /membership_renewal_checkout_created/);
  assert.match(AUDIT_SQL.paymentConfirmed, /stripe_payment_confirmed/);
  assert.match(AUDIT_SQL.systemOpened, /system_opened/);
});
