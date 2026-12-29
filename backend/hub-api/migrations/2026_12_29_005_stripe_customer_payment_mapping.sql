-- Preserve the exact Stripe customer/product/price identifiers for each membership payment.
BEGIN;
ALTER TABLE public.billing_customers DROP CONSTRAINT billing_customers_user_id_provider_currency_key;
CREATE INDEX billing_customers_user_currency_idx ON public.billing_customers(user_id,provider,currency,created_at DESC);
ALTER TABLE public.payments ADD COLUMN provider_customer_id varchar(150);
ALTER TABLE public.payments ADD COLUMN provider_product_id varchar(150);
ALTER TABLE public.payments ADD COLUMN provider_price_id varchar(150);
INSERT INTO public.schema_migrations(version,description) VALUES('2026_12_29_005_stripe_customer_payment_mapping','Allow multiple Stripe customer IDs per account and retain provider customer/product/price IDs on each payment') ON CONFLICT(version) DO NOTHING;
COMMIT;