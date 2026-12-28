BEGIN;

ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_provider_stripe_only;
ALTER TABLE public.payments ADD CONSTRAINT payments_provider_stripe_only CHECK (provider = 'stripe') NOT VALID;

ALTER TABLE public.payment_events DROP CONSTRAINT IF EXISTS payment_events_provider_stripe_only;
ALTER TABLE public.payment_events ADD CONSTRAINT payment_events_provider_stripe_only CHECK (provider = 'stripe') NOT VALID;

UPDATE public.schema_migrations
SET description = 'Restrict new account payment and webhook records to Stripe while preserving historical rows.'
WHERE version = '2026_12_28_007';

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_008','Standardise payment-provider constraints and preserve historical payment records.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
