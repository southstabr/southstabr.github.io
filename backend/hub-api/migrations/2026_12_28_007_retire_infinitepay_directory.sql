BEGIN;

CREATE TABLE IF NOT EXISTS public.schema_migrations (
  version varchar PRIMARY KEY,
  description text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT NOW()
);

-- Keep the old directory mappings for audit; reject new InfinitePay mappings.
ALTER TABLE public.payment_directory
  ADD CONSTRAINT payment_directory_provider_no_infinitepay
  CHECK (LOWER(provider) <> 'infinitepay') NOT VALID;

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_007','Retire InfinitePay from new directory payment mappings while preserving historical references.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
