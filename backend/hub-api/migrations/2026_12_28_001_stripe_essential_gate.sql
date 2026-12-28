BEGIN;

UPDATE public.plans
SET is_active = (code <> 'family-ultimate-monthly'),
    is_purchasable = (code = 'essential-monthly')
WHERE code IN ('essential-monthly','plus-monthly','premium-monthly','family-premium-monthly','family-advanced-monthly','family-ultimate-monthly');

ALTER INDEX IF EXISTS public.payments_infinitepay_order_unique RENAME TO payments_provider_order_unique;
ALTER INDEX IF EXISTS public.payments_infinitepay_transaction_unique RENAME TO payments_provider_transaction_unique;

INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_001','Enable Stripe Essential checkout and gate the other four plans; generalise payment uniqueness indexes.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
