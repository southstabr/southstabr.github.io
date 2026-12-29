-- Enforce family ownership and prevent cross-account commercial references.
BEGIN;
ALTER TABLE public.account_families
  ADD CONSTRAINT account_families_id_owner_unique UNIQUE (id, owner_user_id);
ALTER TABLE public.account_memberships
  DROP CONSTRAINT account_memberships_family_id_fkey;
ALTER TABLE public.account_memberships
  ALTER COLUMN family_id SET NOT NULL;
ALTER TABLE public.account_memberships
  ADD CONSTRAINT account_memberships_family_owner_fkey
  FOREIGN KEY (family_id, owner_user_id)
  REFERENCES public.account_families(id, owner_user_id)
  ON DELETE CASCADE;
ALTER TABLE public.account_memberships
  ADD CONSTRAINT account_memberships_guest_permissions_check
  CHECK (permissions <@ '["product_access"]'::jsonb);
ALTER TABLE public.account_invitations
  ADD CONSTRAINT account_invitations_owner_family_fkey
  FOREIGN KEY (owner_user_id)
  REFERENCES public.account_families(owner_user_id)
  ON DELETE CASCADE;
ALTER TABLE public.account_occurrences
  ADD CONSTRAINT account_occurrences_id_owner_unique UNIQUE (id, owner_user_id);
ALTER TABLE public.account_warnings
  DROP CONSTRAINT account_warnings_occurrence_id_fkey;
ALTER TABLE public.account_warnings
  ADD CONSTRAINT account_warnings_occurrence_owner_fkey
  FOREIGN KEY (occurrence_id, owner_user_id)
  REFERENCES public.account_occurrences(id, owner_user_id)
  ON DELETE RESTRICT;
ALTER TABLE public.account_charges
  DROP CONSTRAINT account_charges_related_occurrence_id_fkey;
ALTER TABLE public.account_charges
  ADD CONSTRAINT account_charges_occurrence_owner_fkey
  FOREIGN KEY (related_occurrence_id, owner_user_id)
  REFERENCES public.account_occurrences(id, owner_user_id)
  ON DELETE RESTRICT;
ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_id_user_unique UNIQUE (id, user_id);
ALTER TABLE public.plan_change_requests
  DROP CONSTRAINT plan_change_requests_current_subscription_id_fkey;
ALTER TABLE public.plan_change_requests
  ADD CONSTRAINT plan_change_requests_subscription_owner_fkey
  FOREIGN KEY (current_subscription_id, user_id)
  REFERENCES public.subscriptions(id, user_id)
  ON DELETE RESTRICT;
ALTER TABLE public.plan_change_requests
  ADD CONSTRAINT plan_change_requests_fee_currency_fkey
  FOREIGN KEY (fee_currency)
  REFERENCES public.billing_currencies(currency);
INSERT INTO public.schema_migrations(version, description)
VALUES (
  '2026_12_29_006_account_relationship_integrity',
  'Enforce family guest linkage, non-admin permissions and owner-matched commercial records'
)
ON CONFLICT (version) DO NOTHING;
COMMIT;
