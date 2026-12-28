BEGIN;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT c.conrelid::regclass AS table_name, c.conname
    FROM pg_constraint c
    WHERE c.contype = 'c'
      AND c.conrelid IN ('public.payments'::regclass, 'public.payment_events'::regclass)
      AND pg_get_constraintdef(c.oid) ILIKE '%provider%'
  LOOP
    IF item.table_name = 'payments'::regclass AND item.conname <> 'payments_provider_stripe_only' THEN
      EXECUTE format('ALTER TABLE public.payments RENAME CONSTRAINT %I TO payments_provider_stripe_only', item.conname);
    ELSIF item.table_name = 'payment_events'::regclass AND item.conname <> 'payment_events_provider_stripe_only' THEN
      EXECUTE format('ALTER TABLE public.payment_events RENAME CONSTRAINT %I TO payment_events_provider_stripe_only', item.conname);
    END IF;
  END LOOP;
END $$;

UPDATE public.schema_migrations
SET description = 'Restrict new account payment and webhook records to Stripe while preserving historical rows.'
WHERE version = '2026_12_28_007';

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_008','Standardise payment-provider constraints and preserve historical payment records.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
