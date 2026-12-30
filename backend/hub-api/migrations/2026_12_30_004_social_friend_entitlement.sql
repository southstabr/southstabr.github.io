-- Only the two paid individual tiers include profile discovery, friend requests and favourites.
BEGIN;
INSERT INTO public.plan_feature_values(plan_id,product_code,feature_code,feature_value,updated_at)
SELECT p.id,'CORE','social.friends',to_jsonb(features.enabled),NOW()
FROM public.plans p
JOIN (VALUES
  ('essential-monthly',FALSE),
  ('plus-monthly',TRUE),
  ('premium-monthly',TRUE),
  ('family-premium-monthly',FALSE),
  ('family-advanced-monthly',FALSE),
  ('family-ultimate-monthly',FALSE)
) AS features(plan_code,enabled) ON features.plan_code=p.code
ON CONFLICT(plan_id,product_code,feature_code) DO UPDATE
SET feature_value=EXCLUDED.feature_value,updated_at=NOW();
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_004_social_friend_entitlement','Friend requests and favourites are included with Plus and Premium individual plans only')
ON CONFLICT(version) DO NOTHING;
COMMIT;
