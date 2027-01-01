-- Independent Obsidian adjudication for customer contests.
-- Additive: existing contest history and customer-facing status values are preserved.
ALTER TABLE public.account_occurrence_contests
  ADD COLUMN IF NOT EXISTS review_stage text NOT NULL DEFAULT 'awaiting_admin',
  ADD COLUMN IF NOT EXISTS available_to_admin_at timestamptz NOT NULL DEFAULT (NOW() + random() * INTERVAL '24 hours'),
  ADD COLUMN IF NOT EXISTS admin_decision text,
  ADD COLUMN IF NOT EXISTS admin_proposal text,
  ADD COLUMN IF NOT EXISTS admin_proposal_digest text,
  ADD COLUMN IF NOT EXISTS admin_proposed_at timestamptz,
  ADD COLUMN IF NOT EXISTS obsidian_review_after timestamptz,
  ADD COLUMN IF NOT EXISTS obsidian_decision text,
  ADD COLUMN IF NOT EXISTS obsidian_note text,
  ADD COLUMN IF NOT EXISTS obsidian_reviewed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='account_occurrence_contests_review_stage_check') THEN
    ALTER TABLE public.account_occurrence_contests
      ADD CONSTRAINT account_occurrence_contests_review_stage_check
      CHECK (review_stage IN ('awaiting_admin','awaiting_obsidian','completed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='account_occurrence_contests_admin_decision_check') THEN
    ALTER TABLE public.account_occurrence_contests
      ADD CONSTRAINT account_occurrence_contests_admin_decision_check
      CHECK (admin_decision IS NULL OR admin_decision IN ('support_customer','reject_customer'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='account_occurrence_contests_obsidian_decision_check') THEN
    ALTER TABLE public.account_occurrence_contests
      ADD CONSTRAINT account_occurrence_contests_obsidian_decision_check
      CHECK (obsidian_decision IS NULL OR obsidian_decision IN ('accepted','rejected','needs_manual_review'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='account_occurrence_contests_proposal_check') THEN
    ALTER TABLE public.account_occurrence_contests
      ADD CONSTRAINT account_occurrence_contests_proposal_check
      CHECK (
        admin_proposal IS NULL OR (
          length(trim(admin_proposal)) BETWEEN 100 AND 12000
          AND array_length(regexp_split_to_array(trim(admin_proposal), E'\\n'), 1) >= 10
          AND admin_proposal_digest ~ '^[a-f0-9]{64}$'
        )
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS account_occurrence_contests_admin_queue_idx
  ON public.account_occurrence_contests(available_to_admin_at, submitted_at)
  WHERE status='pending' AND review_stage='awaiting_admin';

CREATE INDEX IF NOT EXISTS account_occurrence_contests_obsidian_queue_idx
  ON public.account_occurrence_contests(obsidian_review_after, admin_proposed_at)
  WHERE status='pending' AND review_stage='awaiting_obsidian';

CREATE TABLE IF NOT EXISTS public.account_contest_decision_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contest_id uuid NOT NULL REFERENCES public.account_occurrence_contests(id) ON DELETE RESTRICT,
  actor_type text NOT NULL CHECK (actor_type IN ('customer','administrator','obsidian')),
  event_type text NOT NULL CHECK (event_type IN ('submitted','admin_rejected','admin_proposed','obsidian_accepted','obsidian_rejected','obsidian_deferred')),
  actor_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reason text,
  evidence_digest text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS account_contest_decision_events_contest_idx
  ON public.account_contest_decision_events(contest_id, created_at);

INSERT INTO public.schema_migrations(version,description)
VALUES (
  '2027_01_01_001',
  'Add delayed contest visibility, administrator legal proposals and independent Obsidian adjudication ledger'
) ON CONFLICT(version) DO NOTHING;
