BEGIN;

ALTER TABLE public.payment_directory DROP CONSTRAINT IF EXISTS payment_directory_provider_stripe_only;
ALTER TABLE public.payment_directory ADD CONSTRAINT payment_directory_provider_stripe_only CHECK (provider = 'stripe') NOT VALID;

UPDATE public.schema_migrations
SET description = 'Restrict new directory payment mappings to Stripe while preserving historical rows.'
WHERE version = '2026_12_28_007';

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_008','Standardise directory payment-provider constraints and preserve historical mappings.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
