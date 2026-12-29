-- Stripe customer/catalogue references and explicitly enabled currencies.
BEGIN;
CREATE TABLE public.billing_currencies (currency char(3) PRIMARY KEY,provider varchar(20) NOT NULL DEFAULT 'stripe' CHECK(provider='stripe'),enabled boolean NOT NULL DEFAULT FALSE,created_at timestamptz NOT NULL DEFAULT NOW(),updated_at timestamptz NOT NULL DEFAULT NOW());
INSERT INTO public.billing_currencies(currency,provider,enabled) VALUES('BRL','stripe',TRUE),('CAD','stripe',FALSE),('USD','stripe',FALSE) ON CONFLICT(currency) DO NOTHING;
ALTER TABLE public.plans ADD COLUMN stripe_product_id varchar(150);
ALTER TABLE public.plans ADD COLUMN stripe_price_id varchar(150);
CREATE UNIQUE INDEX plans_stripe_product_unique ON public.plans(stripe_product_id) WHERE stripe_product_id IS NOT NULL;
CREATE UNIQUE INDEX plans_stripe_price_unique ON public.plans(stripe_price_id) WHERE stripe_price_id IS NOT NULL;
CREATE TABLE public.billing_customers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,provider varchar(20) NOT NULL DEFAULT 'stripe' CHECK(provider='stripe'),provider_customer_id varchar(150) NOT NULL,currency char(3) NOT NULL REFERENCES public.billing_currencies(currency),created_at timestamptz NOT NULL DEFAULT NOW(),updated_at timestamptz NOT NULL DEFAULT NOW(),UNIQUE(provider,provider_customer_id),UNIQUE(user_id,provider,currency));
ALTER TABLE public.account_charges ADD COLUMN provider_customer_id varchar(150);
ALTER TABLE public.account_charges ADD COLUMN provider_product_id varchar(150);
ALTER TABLE public.account_charges ADD COLUMN provider_price_id varchar(150);
ALTER TABLE public.account_charges ADD COLUMN provider_payment_method varchar(40);
ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_currency_fkey FOREIGN KEY(currency) REFERENCES public.billing_currencies(currency);
INSERT INTO public.schema_migrations(version,description) VALUES('2026_12_29_004_commercial_identifiers','Stripe customer, product, price and supported-currency mapping for independent charges') ON CONFLICT(version) DO NOTHING;
COMMIT;