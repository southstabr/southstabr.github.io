-- Central area service registry. Operational overrides supersede every plan without changing purchased entitlements.
BEGIN;

CREATE TABLE IF NOT EXISTS public.area_access_registry (
  access_key text PRIMARY KEY,
  system_code varchar(30) NOT NULL UNIQUE,
  display_name varchar(100) NOT NULL,
  description text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  operational_state varchar(24) NOT NULL DEFAULT 'available',
  status_message text,
  reason_code varchar(40) NOT NULL DEFAULT 'normal',
  retry_after timestamptz,
  access_policy jsonb NOT NULL DEFAULT '{"allow_new_sessions":true,"allow_reads":true,"allow_writes":true}'::jsonb,
  state_changed_at timestamptz NOT NULL DEFAULT NOW(),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT area_access_registry_key_format CHECK(access_key ~ '^southstabr\.area\.[a-z0-9_]+\.access$'),
  CONSTRAINT area_access_registry_state_check CHECK(operational_state IN ('available','degraded','maintenance','offline','capacity_limited')),
  CONSTRAINT area_access_registry_metadata_object CHECK(jsonb_typeof(metadata)='object'),
  CONSTRAINT area_access_registry_policy_object CHECK(jsonb_typeof(access_policy)='object')
);

CREATE TABLE IF NOT EXISTS public.area_access_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  access_key text NOT NULL,
  actor_user_id uuid,
  action varchar(32) NOT NULL,
  previous_state varchar(24),
  new_state varchar(24),
  reason_code varchar(40),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS area_access_audit_key_created_idx
  ON public.area_access_audit(access_key,created_at DESC);

INSERT INTO public.area_access_registry(
  access_key,system_code,display_name,description,metadata,operational_state,status_message,reason_code,access_policy
) VALUES
(
  'southstabr.area.personal_dictionary.access',(chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89)),'Personal Dictionary',
  'Personal vocabulary, books, definitions and learning content.',
  '{"category":"knowledge","storage":"browser_local","sensitivity":"personal_content","supports":["entries","books","search"]}'::jsonb,
  'available',NULL,'normal','{"allow_new_sessions":true,"allow_reads":true,"allow_writes":true}'::jsonb
),
(
  'southstabr.area.finance.access','FINANCE','Finance',
  'Financial accounts, transactions, budgets and reports.',
  '{"category":"finance","storage":"cloudflare_d1","sensitivity":"financial_records","supports":["accounts","transactions","budgets","reports"]}'::jsonb,
  'available',NULL,'normal','{"allow_new_sessions":true,"allow_reads":true,"allow_writes":true}'::jsonb
)
ON CONFLICT(access_key) DO UPDATE
SET system_code=EXCLUDED.system_code,
    display_name=EXCLUDED.display_name,
    description=EXCLUDED.description,
    metadata=EXCLUDED.metadata,
    updated_at=NOW();

INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_007_global_area_operations','Central per-area metadata and operational states, bulk capacity-defence override and audit history')
ON CONFLICT(version) DO NOTHING;
COMMIT;
