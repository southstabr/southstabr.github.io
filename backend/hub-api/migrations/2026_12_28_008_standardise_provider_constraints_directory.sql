BEGIN;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.contype = 'c'
      AND c.conrelid = 'public.payment_directory'::regclass
      AND pg_get_constraintdef(c.oid) ILIKE '%provider%'
  LOOP
    IF item.conname <> 'payment_directory_provider_stripe_only' THEN
      EXECUTE format('ALTER TABLE public.payment_directory RENAME CONSTRAINT %I TO payment_directory_provider_stripe_only', item.conname);
    END IF;
  END LOOP;
END $$;

UPDATE public.schema_migrations
SET description = 'Restrict new directory payment mappings to Stripe while preserving historical rows.'
WHERE version = '2026_12_28_007';

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_008','Standardise directory payment-provider constraints and preserve historical mappings.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
