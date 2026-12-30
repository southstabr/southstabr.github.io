-- Disabled-by-default capacity policies. Activation requires an approved telemetry source.
BEGIN;
CREATE TABLE IF NOT EXISTS public.area_capacity_policies (
  scope_key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  sample_window_seconds integer NOT NULL DEFAULT 60,
  trigger_policy jsonb NOT NULL DEFAULT '{"requests_per_minute":null,"active_sessions":null,"queue_depth":null,"error_rate_percent":null}'::jsonb,
  recovery_policy jsonb NOT NULL DEFAULT '{"requests_per_minute":null,"active_sessions":null,"queue_depth":null,"error_rate_percent":null}'::jsonb,
  consecutive_trigger_windows smallint NOT NULL DEFAULT 3,
  consecutive_recovery_windows smallint NOT NULL DEFAULT 5,
  cooldown_seconds integer NOT NULL DEFAULT 300,
  target_state varchar(24) NOT NULL DEFAULT 'capacity_limited',
  last_triggered_at timestamptz,
  last_recovered_at timestamptz,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT area_capacity_policies_scope_check CHECK(scope_key='*' OR scope_key ~ '^southstabr\.area\.[a-z0-9_]+\.access$'),
  CONSTRAINT area_capacity_policies_window_check CHECK(sample_window_seconds BETWEEN 5 AND 3600),
  CONSTRAINT area_capacity_policies_trigger_windows_check CHECK(consecutive_trigger_windows BETWEEN 1 AND 20),
  CONSTRAINT area_capacity_policies_recovery_windows_check CHECK(consecutive_recovery_windows BETWEEN 1 AND 50),
  CONSTRAINT area_capacity_policies_cooldown_check CHECK(cooldown_seconds BETWEEN 0 AND 86400),
  CONSTRAINT area_capacity_policies_target_state_check CHECK(target_state IN ('capacity_limited','degraded','maintenance')),
  CONSTRAINT area_capacity_policies_trigger_object CHECK(jsonb_typeof(trigger_policy)='object'),
  CONSTRAINT area_capacity_policies_recovery_object CHECK(jsonb_typeof(recovery_policy)='object')
);
INSERT INTO public.area_capacity_policies(scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state)
VALUES('*',FALSE,60,
 '{"requests_per_minute":null,"active_sessions":null,"queue_depth":null,"error_rate_percent":null}'::jsonb,
 '{"requests_per_minute":null,"active_sessions":null,"queue_depth":null,"error_rate_percent":null}'::jsonb,
 3,5,300,'capacity_limited')
ON CONFLICT(scope_key) DO NOTHING;
INSERT INTO public.area_capacity_policies(scope_key,enabled)
SELECT access_key,FALSE FROM public.area_access_registry
ON CONFLICT(scope_key) DO NOTHING;
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_008_area_capacity_policies','Disabled-by-default global and per-area capacity defence thresholds with hysteresis and cooldown configuration')
ON CONFLICT(version) DO NOTHING;
COMMIT;
