-- Verified live Stripe product/price records for every current Southstabr plan.
-- Prices are one-time BRL items: 15, 25, 40, 55 and 70 reais respectively.
BEGIN;
UPDATE public.plans SET stripe_product_id='prod_VtUsNhqXnqXZNx',stripe_price_id='price_1Urht4RjnjJqSnyY4CY6OlM0' WHERE code='essential-monthly';
UPDATE public.plans SET stripe_product_id='prod_VtVJTYws3RYGCn',stripe_price_id='price_1UsPdvRjnjJqSnyYz3toWhsq' WHERE code='plus-monthly';
UPDATE public.plans SET stripe_product_id='prod_VtVJeWXUIjnqMX',stripe_price_id='price_1UsPdyRjnjJqSnyYbqS6DA0L' WHERE code='premium-monthly';
UPDATE public.plans SET stripe_product_id='prod_VtVORmGVFiWbia',stripe_price_id='price_1UriNtRjnjJqSnyYTeC45XLZ' WHERE code='family-premium-monthly';
UPDATE public.plans SET stripe_product_id='prod_VtVPx5ttKU0CW7',stripe_price_id='price_1UriOiRjnjJqSnyYGZ6PJ3tm' WHERE code='family-advanced-monthly';
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_005_stripe_plan_catalogue','Link current BRL Southstabr plans to verified active one-time Stripe products and prices')
ON CONFLICT(version) DO NOTHING;
COMMIT;
