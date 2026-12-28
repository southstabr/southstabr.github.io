BEGIN;

-- Preserve historical InfinitePay rows, but reject every new payment or event
-- that attempts to use the retired provider.
ALTER TABLE public.payments
  ADD CONSTRAINT payments_provider_no_infinitepay
  CHECK (LOWER(provider) <> 'infinitepay') NOT VALID;

ALTER TABLE public.payment_events
  ADD CONSTRAINT payment_events_provider_no_infinitepay
  CHECK (LOWER(provider) <> 'infinitepay') NOT VALID;

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_007','Retire InfinitePay for new account payment and webhook records while preserving historical rows.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
