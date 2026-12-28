BEGIN;

CREATE TABLE IF NOT EXISTS public.schema_migrations (
  version varchar PRIMARY KEY,
  description text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.payment_directory
  ADD CONSTRAINT payment_directory_provider_stripe_only
  CHECK (provider = 'stripe') NOT VALID;

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_007','Restrict new directory payment mappings to Stripe while preserving historical rows.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
