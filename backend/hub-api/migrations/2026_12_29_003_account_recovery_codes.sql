-- One-time account recovery codes. Plaintext codes are never stored.
BEGIN;
CREATE TABLE public.account_recovery_codes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,code_hash char(64) NOT NULL UNIQUE,created_at timestamptz NOT NULL DEFAULT NOW(),used_at timestamptz,revoked_at timestamptz);
CREATE UNIQUE INDEX account_recovery_codes_one_active_idx ON public.account_recovery_codes(user_id) WHERE used_at IS NULL AND revoked_at IS NULL;
CREATE INDEX account_recovery_codes_user_created_idx ON public.account_recovery_codes(user_id,created_at DESC);
INSERT INTO public.schema_migrations(version,description) VALUES('2026_12_29_003_account_recovery_codes','One-time account recovery codes stored as SHA-256 digests') ON CONFLICT(version) DO NOTHING;
COMMIT;