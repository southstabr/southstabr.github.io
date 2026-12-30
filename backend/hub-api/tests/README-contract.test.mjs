import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");
test("backend documentation explains Stripe signed webhooks and manual review", () => {
  assert.match(readme, /Stripe webhook signatures/i);
  assert.match(readme, /manual review/i);
  assert.match(readme, /client_reference_id/);
});
test("backend documentation describes username privacy and session behaviour", () => {
  assert.match(readme, /dummy Scrypt hash/i);
  assert.match(readme, /HttpOnly/i);
  assert.match(readme, /Partitioned/i);
  assert.match(readme, /ACCOUNTS C/i);
  assert.match(readme, /account_occurrences/i);
  assert.match(readme, /account_recovery_codes/i);
});
test("backend documentation records the five-plan purchase gate and historical payment retention", () => {
  assert.match(readme, /five current plans/i);
  assert.match(readme, /only plan currently available/i);
  assert.match(readme, /Historical payment rows/);
  assert.match(readme, /amount, currency, plan, provider references and confirmation timestamps/);
  assert.doesNotMatch(readme, /InfinitePay/i);
});
