-- Additive recurring Stripe subscription fields. Existing one-time prices and subscriptions remain unchanged.
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS stripe_recurring_price_id varchar,
  ADD COLUMN IF NOT EXISTS billing_mode varchar NOT NULL DEFAULT 'manual';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='plans_billing_mode_check') THEN
    ALTER TABLE public.plans ADD CONSTRAINT plans_billing_mode_check
      CHECK (billing_mode IN ('manual','staged','stripe_subscription'));
  END IF;
END $$;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS provider_subscription_id varchar,
  ADD COLUMN IF NOT EXISTS provider_customer_id varchar,
  ADD COLUMN IF NOT EXISTS billing_mode varchar NOT NULL DEFAULT 'manual';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='subscriptions_billing_mode_check') THEN
    ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_billing_mode_check
      CHECK (billing_mode IN ('manual','stripe_subscription'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_subscription_id_unique
  ON public.subscriptions(provider_subscription_id)
  WHERE provider_subscription_id IS NOT NULL;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS provider_invoice_id varchar;

CREATE UNIQUE INDEX IF NOT EXISTS payments_provider_invoice_id_unique
  ON public.payments(provider_invoice_id)
  WHERE provider_invoice_id IS NOT NULL;

INSERT INTO public.schema_migrations(version,description)
VALUES (
  '2026_12_30_009_subscription_recurring_billing',
  'Add additive Stripe recurring price, provider subscription and invoice idempotency fields without changing existing manual subscriptions'
) ON CONFLICT(version) DO NOTHING;
