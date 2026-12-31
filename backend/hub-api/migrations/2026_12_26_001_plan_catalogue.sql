-- SOUTHSTAR HUB plan catalogue: three individual and three Family memberships.
-- Existing subscriptions retain their recorded price_cents snapshot. Future checkouts
-- use the current catalogue price. The former Plus plan becomes Start; its UUID is kept.

UPDATE public.plans
SET code='essential-monthly',
    name='Essential',
    description='Access to 4 SOUTHSTAR areas, including the core tools in your membership.',
    price_cents=1500,
    currency='BRL',
    billing_interval='monthly',
    is_active=TRUE,
    sort_order=1,
    tier_code='essential',
    family_seats=0
WHERE code='essential-monthly';

UPDATE public.plans
SET code='start-monthly',
    name='Start',
    description='Access to 10 SOUTHSTAR areas with a broader set of tools and workflows.',
    price_cents=2500,
    currency='BRL',
    billing_interval='monthly',
    is_active=TRUE,
    sort_order=2,
    tier_code='start',
    family_seats=0
WHERE code='plus-monthly';

INSERT INTO public.plans
  (code,name,description,price_cents,currency,billing_interval,is_active,sort_order,tier_code,family_seats)
VALUES
  ('professional-monthly','Professional','Full individual access to all 30 individual SOUTHSTAR areas.',4000,'BRL','monthly',TRUE,3,'professional',0)
ON CONFLICT (code) DO UPDATE SET
  name=EXCLUDED.name,description=EXCLUDED.description,price_cents=EXCLUDED.price_cents,
  currency=EXCLUDED.currency,billing_interval=EXCLUDED.billing_interval,
  is_active=EXCLUDED.is_active,sort_order=EXCLUDED.sort_order,
  tier_code=EXCLUDED.tier_code,family_seats=EXCLUDED.family_seats;

UPDATE public.plans
SET name='Family Essential',
    description='35 SOUTHSTAR areas, including 5 Family-exclusive areas, for the owner and 1 invited guest.',
    price_cents=4500,sort_order=4,tier_code='family-essential',family_seats=1,is_active=TRUE
WHERE code='family-essential-monthly';

UPDATE public.plans
SET name='Family Advanced',
    description='35 SOUTHSTAR areas, including 5 Family-exclusive areas, for the owner and 2 invited guests.',
    price_cents=5000,sort_order=5,tier_code='family-advanced',family_seats=2,is_active=TRUE
WHERE code='family-advanced-monthly';

UPDATE public.plans
SET name='Family Ultimate',
    description='35 SOUTHSTAR areas, including 5 Family-exclusive areas, for the owner and 5 invited guests.',
    price_cents=6500,sort_order=6,tier_code='family-ultimate',family_seats=5,is_active=TRUE
WHERE code='family-ultimate-monthly';

INSERT INTO public.plan_system_access (plan_id,system_id)
SELECT p.id,s.id
FROM public.plans p
CROSS JOIN public.systems s
WHERE p.code='professional-monthly'
  AND s.code IN ((chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89)),(chr(77)||chr(79)||chr(78)||chr(69)||chr(84)||chr(65)))
ON CONFLICT DO NOTHING;

INSERT INTO public.plan_feature_values (plan_id,product_code,feature_code,feature_value)
SELECT p.id,'HUB','areas.total_limit',to_jsonb(v.area_limit)
FROM (VALUES
  ('essential-monthly',4),
  ('start-monthly',10),
  ('professional-monthly',30),
  ('family-essential-monthly',35),
  ('family-advanced-monthly',35),
  ('family-ultimate-monthly',35)
) AS v(plan_code,area_limit)
JOIN public.plans p ON p.code=v.plan_code
ON CONFLICT (plan_id,product_code,feature_code)
DO UPDATE SET feature_value=EXCLUDED.feature_value,updated_at=NOW();

INSERT INTO public.plan_feature_values (plan_id,product_code,feature_code,feature_value)
SELECT p.id,'HUB','areas.individual_limit',to_jsonb(v.area_limit)
FROM (VALUES
  ('essential-monthly',4),
  ('start-monthly',10),
  ('professional-monthly',30),
  ('family-essential-monthly',30),
  ('family-advanced-monthly',30),
  ('family-ultimate-monthly',30)
) AS v(plan_code,area_limit)
JOIN public.plans p ON p.code=v.plan_code
ON CONFLICT (plan_id,product_code,feature_code)
DO UPDATE SET feature_value=EXCLUDED.feature_value,updated_at=NOW();

INSERT INTO public.plan_feature_values (plan_id,product_code,feature_code,feature_value)
SELECT p.id,'HUB','areas.family_exclusive_limit',to_jsonb(v.area_limit)
FROM (VALUES
  ('essential-monthly',0),
  ('start-monthly',0),
  ('professional-monthly',0),
  ('family-essential-monthly',5),
  ('family-advanced-monthly',5),
  ('family-ultimate-monthly',5)
) AS v(plan_code,area_limit)
JOIN public.plans p ON p.code=v.plan_code
ON CONFLICT (plan_id,product_code,feature_code)
DO UPDATE SET feature_value=EXCLUDED.feature_value,updated_at=NOW();

INSERT INTO public.plan_feature_values (plan_id,product_code,feature_code,feature_value)
SELECT p.id,'HUB','family.extra_guest_accounts',to_jsonb(p.family_seats)
FROM public.plans p
WHERE p.code IN ('family-essential-monthly','family-advanced-monthly','family-ultimate-monthly')
ON CONFLICT (plan_id,product_code,feature_code)
DO UPDATE SET feature_value=EXCLUDED.feature_value,updated_at=NOW();
