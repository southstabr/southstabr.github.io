import test from "node:test";
import assert from "node:assert/strict";
import { AUDIT_SQL } from "../modules/audit-sql.mjs";

const auditStatements = Object.entries(AUDIT_SQL);

test("every audit statement gives jsonb_build_object parameters an explicit PostgreSQL type", () => {
  assert.equal(auditStatements.length, 4);
  for (const [name, sql] of auditStatements) {
    const jsonStart = sql.indexOf("jsonb_build_object");
    assert.notEqual(jsonStart, -1, name + " should build structured audit details");
    const jsonArguments = sql.slice(jsonStart);
    const untypedParameters = [...jsonArguments.matchAll(/\$(\d+)(?!::)/g)];
    assert.deepEqual(
      untypedParameters.map((match) => match[0]),
      [],
      name + " contains parameters with an ambiguous type",
    );
  }
});

test("registration, renewal, payment confirmation, and product-access audit SQL stay separate", () => {
  assert.match(AUDIT_SQL.registrationCreated, /checkout_created/);
  assert.match(AUDIT_SQL.renewalCheckoutCreated, /membership_renewal_checkout_created/);
  assert.match(AUDIT_SQL.paymentConfirmed, /infinitepay_payment_confirmed/);
  assert.match(AUDIT_SQL.systemOpened, /system_opened/);
});
