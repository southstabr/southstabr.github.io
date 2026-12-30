-- Additive commercial scheduling, write-conflict evidence, restrictions and contest records.
ALTER TABLE public.plan_change_requests
  ADD COLUMN IF NOT EXISTS billing_day smallint,
  ADD COLUMN IF NOT EXISTS billing_timezone text,
  ADD COLUMN IF NOT EXISTS initial_plan_amount_cents bigint,
  ADD COLUMN IF NOT EXISTS initial_total_amount_cents bigint,
  ADD COLUMN IF NOT EXISTS first_recurring_at timestamptz;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS billing_day smallint,
  ADD COLUMN IF NOT EXISTS billing_timezone text,
  ADD COLUMN IF NOT EXISTS next_billing_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='plan_change_requests_billing_day_check') THEN
    ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_billing_day_check
      CHECK (billing_day IS NULL OR billing_day BETWEEN 1 AND 31);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='plan_change_requests_initial_amounts_check') THEN
    ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_initial_amounts_check
      CHECK ((initial_plan_amount_cents IS NULL OR initial_plan_amount_cents > 0)
        AND (initial_total_amount_cents IS NULL OR initial_total_amount_cents > 0)
        AND (initial_plan_amount_cents IS NULL OR initial_total_amount_cents IS NULL
          OR initial_total_amount_cents >= initial_plan_amount_cents));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='subscriptions_billing_day_check') THEN
    ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_billing_day_check
      CHECK (billing_day IS NULL OR billing_day BETWEEN 1 AND 31);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.account_access_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  source_occurrence_id uuid NOT NULL,
  restriction_type text NOT NULL CHECK (restriction_type IN ('temporary_24h','penalty_pending')),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','lifted','expired')),
  applied_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  lifted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_access_restrictions_occurrence_owner_fkey
    FOREIGN KEY (source_occurrence_id,owner_user_id)
    REFERENCES public.account_occurrences(id,owner_user_id) ON DELETE RESTRICT,
  CONSTRAINT account_access_restrictions_expiry_check
    CHECK (expires_at IS NULL OR expires_at > applied_at),
  CONSTRAINT account_access_restrictions_type_occurrence_unique
    UNIQUE (source_occurrence_id,restriction_type)
);

CREATE INDEX IF NOT EXISTS account_access_restrictions_active_owner_idx
  ON public.account_access_restrictions(owner_user_id,applied_at DESC)
  WHERE state='active';

CREATE TABLE IF NOT EXISTS public.account_occurrence_contests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurrence_id uuid NOT NULL,
  owner_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  submitted_by_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 10 AND 3000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','withdrawn')),
  resolution_note text,
  reviewed_by uuid,
  reviewer_shard_id text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  CONSTRAINT account_occurrence_contests_occurrence_owner_fkey
    FOREIGN KEY (occurrence_id,owner_user_id)
    REFERENCES public.account_occurrences(id,owner_user_id) ON DELETE RESTRICT,
  CONSTRAINT account_occurrence_contests_reviewer_fkey
    FOREIGN KEY (reviewed_by) REFERENCES public.users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS account_occurrence_contests_one_pending_idx
  ON public.account_occurrence_contests(occurrence_id)
  WHERE status='pending';

CREATE INDEX IF NOT EXISTS account_occurrence_contests_owner_idx
  ON public.account_occurrence_contests(owner_user_id,submitted_at DESC);

CREATE TABLE IF NOT EXISTS public.commercial_enforcement_config (
  config_key text PRIMARY KEY CHECK (config_key='default'),
  stage_2_gap_seconds integer,
  stage_3_gap_seconds integer,
  stage_4_gap_seconds integer,
  policy_document_url text,
  effective_at timestamptz,
  approved_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT commercial_enforcement_config_gaps_check CHECK (
    (stage_2_gap_seconds IS NULL OR stage_2_gap_seconds > 0) AND
    (stage_3_gap_seconds IS NULL OR stage_3_gap_seconds > 0) AND
    (stage_4_gap_seconds IS NULL OR stage_4_gap_seconds > 0)
  )
);
INSERT INTO public.commercial_enforcement_config(config_key)
VALUES ('default') ON CONFLICT(config_key) DO NOTHING;

-- Both monetary amounts are formula-driven from the active/destination plan.
-- A static amount on the policy would become a second, conflicting price source.
ALTER TABLE public.commercial_policies
  DROP CONSTRAINT IF EXISTS commercial_policies_enabled_complete;
ALTER TABLE public.commercial_policies
  ADD CONSTRAINT commercial_policies_enabled_complete
  CHECK (enabled = false OR (
    policy_document_url IS NOT NULL AND published_at IS NOT NULL AND effective_at IS NOT NULL
  ));

ALTER TABLE public.account_session_events
  DROP CONSTRAINT IF EXISTS account_session_events_event_type_check;
ALTER TABLE public.account_session_events
  ADD CONSTRAINT account_session_events_event_type_check
  CHECK (event_type IN (
    'session_started','session_ended','concurrent_use_detected','concurrent_write_detected',
    'session_revoked','warning_issued','penalty_created'
  ));

CREATE UNIQUE INDEX IF NOT EXISTS account_session_events_write_conflict_unique
  ON public.account_session_events(owner_user_id,signal_fingerprint)
  WHERE event_type='concurrent_write_detected' AND signal_fingerprint IS NOT NULL;

CREATE INDEX IF NOT EXISTS account_occurrences_profile_progression_idx
  ON public.account_occurrences(owner_user_id,related_user_id,detected_at DESC)
  WHERE status<>'void';

INSERT INTO public.schema_migrations(version,description)
VALUES (
  '2026_12_30_001',
  'Add plan billing schedules, verified concurrent-write evidence, account restrictions and occurrence contest workflow'
) ON CONFLICT(version) DO NOTHING;
