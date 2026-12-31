-- All saleable Southstabr plans currently unlock only the two existing product areas.
BEGIN;
UPDATE public.plan_system_access psa
SET system_id=psa.system_id
FROM public.plans p
WHERE p.id=psa.plan_id;
DELETE FROM public.plan_system_access psa
USING public.plans p,public.systems s
WHERE psa.plan_id=p.id AND psa.system_id=s.id
  AND p.code IN ('essential-monthly','plus-monthly','premium-monthly','family-premium-monthly','family-advanced-monthly','family-ultimate-monthly')
  AND s.code NOT IN ((chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89)),'FINANCE');
INSERT INTO public.plan_system_access(plan_id,system_id)
SELECT p.id,s.id
FROM public.plans p CROSS JOIN public.systems s
WHERE p.code IN ('essential-monthly','plus-monthly','premium-monthly','family-premium-monthly','family-advanced-monthly','family-ultimate-monthly')
  AND s.code IN ((chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89)),'FINANCE') AND s.is_active=TRUE
ON CONFLICT(plan_id,system_id) DO NOTHING;
INSERT INTO public.plan_feature_values(plan_id,product_code,feature_code,feature_value,updated_at)
SELECT p.id,'CORE',features.feature_code,to_jsonb(features.feature_value),NOW()
FROM public.plans p
CROSS JOIN (VALUES
  ('areas.total_limit',2),
  ('areas.individual_limit',2),
  ('areas.family_exclusive_limit',0)
) AS features(feature_code,feature_value)
WHERE p.code IN ('essential-monthly','plus-monthly','premium-monthly','family-premium-monthly','family-advanced-monthly','family-ultimate-monthly')
ON CONFLICT(plan_id,product_code,feature_code) DO UPDATE
SET feature_value=EXCLUDED.feature_value,updated_at=NOW();
INSERT INTO public.plan_feature_values(plan_id,product_code,feature_code,feature_value,updated_at)
SELECT p.id,'CORE','family.extra_guest_accounts',to_jsonb(p.family_seats),NOW()
FROM public.plans p
WHERE p.code IN ('family-premium-monthly','family-advanced-monthly','family-ultimate-monthly')
ON CONFLICT(plan_id,product_code,feature_code) DO UPDATE
SET feature_value=EXCLUDED.feature_value,updated_at=NOW();
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_003_two_area_plan_access','All existing plans grant only active Personal Dictionary and Finance areas; admin can select included systems per plan')
ON CONFLICT(version) DO NOTHING;
COMMIT;
