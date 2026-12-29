-- Reduce Premium and every Family membership by ten areas.
-- Family keeps its five exclusive areas; shared individual access becomes twenty.
UPDATE public.plans
SET description='Full individual access to all 20 individual Southstabr areas.'
WHERE code='premium-monthly';

UPDATE public.plans
SET description='25 Southstabr areas, including 20 shared individual areas and 5 Family-exclusive areas.'
WHERE code IN ('family-premium-monthly','family-advanced-monthly','family-ultimate-monthly');

INSERT INTO public.plan_feature_values(plan_id,product_code,feature_code,feature_value)
SELECT p.id,'CORE',v.feature_code,to_jsonb(v.feature_value)
FROM public.plans p
JOIN (VALUES
  ('premium-monthly','areas.total_limit',20),
  ('premium-monthly','areas.individual_limit',20),
  ('premium-monthly','areas.family_exclusive_limit',0),
  ('family-premium-monthly','areas.total_limit',25),
  ('family-premium-monthly','areas.individual_limit',20),
  ('family-premium-monthly','areas.family_exclusive_limit',5),
  ('family-advanced-monthly','areas.total_limit',25),
  ('family-advanced-monthly','areas.individual_limit',20),
  ('family-advanced-monthly','areas.family_exclusive_limit',5),
  ('family-ultimate-monthly','areas.total_limit',25),
  ('family-ultimate-monthly','areas.individual_limit',20),
  ('family-ultimate-monthly','areas.family_exclusive_limit',5)
) AS v(plan_code,feature_code,feature_value) ON p.code=v.plan_code
ON CONFLICT(plan_id,product_code,feature_code)
DO UPDATE SET feature_value=EXCLUDED.feature_value,updated_at=NOW();
