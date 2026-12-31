-- Key-based area entitlements for plans and Family guest overrides.
-- Product access keys are stable identifiers; operational status is stored centrally in DIRECTORY.
BEGIN;

ALTER TABLE public.systems
  ADD COLUMN IF NOT EXISTS access_key text,
  ADD COLUMN IF NOT EXISTS area_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS entitlement_template jsonb NOT NULL DEFAULT '{"capabilities":["read","write"],"limits":{},"features":{}}'::jsonb;

UPDATE public.systems
SET access_key=CASE code
  WHEN (chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89)) THEN 'southstabr.area.personal_dictionary.access'
  WHEN 'FINANCE' THEN 'southstabr.area.finance.access'
  ELSE 'southstabr.area.'||lower(regexp_replace(code,'[^a-z0-9]+','_','g'))||'.access'
END
WHERE access_key IS NULL OR btrim(access_key)='';

UPDATE public.systems
SET area_metadata=CASE code
  WHEN (chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89)) THEN '{"category":"knowledge","storage":"browser_local","sensitivity":"personal_content","supports":["entries","books","search"]}'::jsonb
  WHEN 'FINANCE' THEN '{"category":"finance","storage":"cloudflare_d1","sensitivity":"financial_records","supports":["accounts","transactions","budgets","reports"]}'::jsonb
  ELSE area_metadata
END
WHERE area_metadata='{}'::jsonb;

ALTER TABLE public.systems ALTER COLUMN access_key SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS systems_access_key_uidx ON public.systems(access_key);
ALTER TABLE public.systems
  ADD CONSTRAINT systems_access_key_format
  CHECK(access_key ~ '^southstabr\.area\.[a-z0-9_]+\.access$');

CREATE TABLE IF NOT EXISTS public.plan_area_entitlements (
  plan_id uuid NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  system_id uuid NOT NULL REFERENCES public.systems(id) ON DELETE RESTRICT,
  access_key text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  entitlements jsonb NOT NULL DEFAULT '{"capabilities":["read","write"],"limits":{},"features":{}}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY(plan_id,access_key),
  UNIQUE(plan_id,system_id),
  CONSTRAINT plan_area_entitlements_access_key_format CHECK(access_key ~ '^southstabr\.area\.[a-z0-9_]+\.access$'),
  CONSTRAINT plan_area_entitlements_json_object CHECK(jsonb_typeof(entitlements)='object')
);

INSERT INTO public.plan_area_entitlements(plan_id,system_id,access_key,enabled,entitlements,updated_at)
SELECT psa.plan_id,s.id,s.access_key,TRUE,s.entitlement_template,NOW()
FROM public.plan_system_access psa
JOIN public.systems s ON s.id=psa.system_id
ON CONFLICT(plan_id,access_key) DO UPDATE
SET system_id=EXCLUDED.system_id,enabled=TRUE,entitlements=EXCLUDED.entitlements,updated_at=NOW();

CREATE TABLE IF NOT EXISTS public.account_membership_area_permissions (
  membership_id uuid NOT NULL REFERENCES public.account_memberships(id) ON DELETE CASCADE,
  access_key text NOT NULL,
  decision varchar(12) NOT NULL DEFAULT 'inherit',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY(membership_id,access_key),
  CONSTRAINT account_membership_area_permissions_key_format CHECK(access_key ~ '^southstabr\.area\.[a-z0-9_]+\.access$'),
  CONSTRAINT account_membership_area_permissions_decision CHECK(decision IN ('inherit','allow','deny','custom')),
  CONSTRAINT account_membership_area_permissions_settings_object CHECK(jsonb_typeof(settings)='object')
);
CREATE INDEX IF NOT EXISTS account_membership_area_permissions_key_idx
  ON public.account_membership_area_permissions(access_key,decision);

INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_006_keyed_area_entitlements','Stable access keys, structured plan area entitlements and per-Family-guest area overrides')
ON CONFLICT(version) DO NOTHING;
COMMIT;
