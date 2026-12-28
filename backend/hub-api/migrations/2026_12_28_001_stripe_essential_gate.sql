BEGIN;

UPDATE public.plans
SET is_active = (code <> 'family-ultimate-monthly'),
    is_purchasable = (code = 'essential-monthly')
WHERE code IN ('essential-monthly','plus-monthly','premium-monthly','family-premium-monthly','family-advanced-monthly','family-ultimate-monthly');


INSERT INTO public.schema_migrations(version,description,applied_at)
VALUES ('2026_12_28_001','Enable Essential checkout and gate the four unavailable plans.',NOW())
ON CONFLICT(version) DO NOTHING;

COMMIT;
