import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../migrations/2026_12_29_006_account_relationship_integrity.sql", import.meta.url),
  "utf8"
);
const historyMigration = await readFile(
  new URL("../migrations/2026_12_29_007_family_history_owner_integrity.sql", import.meta.url),
  "utf8"
);
const guestInvariantMigration = await readFile(
  new URL("../migrations/2026_12_29_008_family_guest_account_invariant.sql", import.meta.url),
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

test("Family relationship history is tied to its owner without losing history when a Family is removed",()=>{
 assert.match(historyMigration,/FOREIGN KEY \(family_id, owner_user_id\)/);
 assert.match(historyMigration,/REFERENCES public\.account_families\(id, owner_user_id\)/);
 assert.match(historyMigration,/ON DELETE SET NULL \(family_id\)/);
});

test("family_guest users and guest memberships cannot exist independently",()=>{
 assert.match(guestInvariantMigration,/assert_user_family_guest_membership/);
 assert.match(guestInvariantMigration,/family_guest accounts require a Family membership/);
 assert.match(guestInvariantMigration,/only family_guest accounts may have a guest membership/);
 assert.match(guestInvariantMigration,/DEFERRABLE INITIALLY DEFERRED/);
 assert.match(guestInvariantMigration,/2026_12_29_008_family_guest_account_invariant/);
});
