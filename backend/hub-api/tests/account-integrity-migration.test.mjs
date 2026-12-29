import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../migrations/2026_12_29_006_account_relationship_integrity.sql", import.meta.url),
  "utf8"
);

test("guest memberships require a real Family and matching owner", () => {
  assert.match(migration, /ALTER COLUMN family_id SET NOT NULL/);
  assert.match(migration, /FOREIGN KEY \(family_id, owner_user_id\)/);
  assert.match(migration, /REFERENCES public\.account_families\(id, owner_user_id\)/);
  assert.match(migration, /permissions <@ '\["product_access"\]'::jsonb/);
  assert.match(migration, /account_invitations_owner_family_fkey/);
});

test("warnings, penalties and plan changes cannot point across account owners", () => {
  assert.match(migration, /FOREIGN KEY \(occurrence_id, owner_user_id\)/);
  assert.match(migration, /FOREIGN KEY \(related_occurrence_id, owner_user_id\)/);
  assert.match(migration, /FOREIGN KEY \(current_subscription_id, user_id\)/);
  assert.match(migration, /plan_change_requests_fee_currency_fkey/);
  assert.match(migration, /2026_12_29_006_account_relationship_integrity/);
});
