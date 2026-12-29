BEGIN;

-- Rename the persisted product discriminator without dropping or recreating data.
-- The deployed Core API accepts both CORE and legacy HUB during this rollout.
LOCK TABLE public.plan_feature_values IN SHARE ROW EXCLUSIVE MODE;

DO $migration$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.plan_feature_values legacy
    JOIN public.plan_feature_values canonical
      ON canonical.plan_id = legacy.plan_id
     AND canonical.feature_code = legacy.feature_code
     AND canonical.product_code = 'CORE'
    WHERE legacy.product_code = 'HUB'
  ) THEN
    RAISE EXCEPTION 'Cannot migrate HUB product rows: matching CORE rows already exist';
  END IF;
END;
$migration$;

UPDATE public.plan_feature_values
SET product_code = 'CORE',
    updated_at = NOW()
WHERE product_code = 'HUB';

INSERT INTO public.schema_migrations(version, description)
VALUES (
  '2026_12_28_010',
  'Rename persisted product feature discriminator from HUB to CORE with compatibility reads'
)
ON CONFLICT (version) DO NOTHING;

COMMIT;
