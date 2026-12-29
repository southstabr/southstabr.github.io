-- Preserve relationship history while ensuring it can only reference the matching owner's Family.
BEGIN;
ALTER TABLE public.account_relationship_history
  DROP CONSTRAINT account_relationship_history_family_id_fkey;
ALTER TABLE public.account_relationship_history
  ADD CONSTRAINT account_relationship_history_family_owner_fkey
  FOREIGN KEY (family_id, owner_user_id)
  REFERENCES public.account_families(id, owner_user_id)
  ON DELETE SET NULL (family_id);
INSERT INTO public.schema_migrations(version, description)
VALUES (
  '2026_12_29_007_family_history_owner_integrity',
  'Tie Family relationship history to the matching owner while preserving history on Family deletion'
)
ON CONFLICT (version) DO NOTHING;
COMMIT;
