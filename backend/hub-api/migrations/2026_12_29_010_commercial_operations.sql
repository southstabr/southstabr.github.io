-- Commercial operations: auditable concurrency signals, progressive review and policy gates.
BEGIN;
ALTER TABLE public.account_session_events
 ADD COLUMN IF NOT EXISTS signal_fingerprint char(64),
 ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT NOW(),
 ADD COLUMN IF NOT EXISTS signal_count integer NOT NULL DEFAULT 1,
 ADD COLUMN IF NOT EXISTS review_status varchar(20) NOT NULL DEFAULT 'not_applicable',
 ADD COLUMN IF NOT EXISTS review_reason text,
 ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
 ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_session_events_review_status_check') THEN
  ALTER TABLE public.account_session_events ADD CONSTRAINT account_session_events_review_status_check CHECK(review_status IN('not_applicable','pending','confirmed','dismissed'));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_session_events_signal_count_check') THEN
  ALTER TABLE public.account_session_events ADD CONSTRAINT account_session_events_signal_count_check CHECK(signal_count>=1);
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS account_session_events_signal_unique ON public.account_session_events(owner_user_id,signal_fingerprint) WHERE event_type='concurrent_use_detected' AND signal_fingerprint IS NOT NULL;
CREATE INDEX IF NOT EXISTS sessions_concurrent_use_lookup ON public.sessions(user_id,last_seen_at DESC) WHERE revoked_at IS NULL;
ALTER TABLE public.account_occurrences
 ADD COLUMN IF NOT EXISTS source_session_event_id uuid REFERENCES public.account_session_events(id) ON DELETE RESTRICT,
 ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
 ADD COLUMN IF NOT EXISTS review_note text,
 ADD COLUMN IF NOT EXISTS policy_version varchar(80);
CREATE UNIQUE INDEX IF NOT EXISTS account_occurrences_source_event_unique ON public.account_occurrences(source_session_event_id) WHERE source_session_event_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.commercial_policies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 policy_code varchar(40) NOT NULL CHECK(policy_code IN('plan_change_fee','simultaneous_use_penalty')),
 version varchar(80) NOT NULL,
 amount_cents bigint NULL CHECK(amount_cents IS NULL OR amount_cents>0),
 currency char(3) NOT NULL DEFAULT 'BRL' REFERENCES public.billing_currencies(currency),
 enabled boolean NOT NULL DEFAULT FALSE,
 policy_document_url text NULL,
 published_at timestamptz NULL,
 effective_at timestamptz NULL,
 created_by uuid NULL REFERENCES public.users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT NOW(),
 updated_at timestamptz NOT NULL DEFAULT NOW(),
 CONSTRAINT commercial_policies_document_https CHECK(policy_document_url IS NULL OR policy_document_url LIKE 'https://%'),
 CONSTRAINT commercial_policies_enabled_complete CHECK(enabled=FALSE OR(amount_cents IS NOT NULL AND amount_cents>0 AND policy_document_url IS NOT NULL AND published_at IS NOT NULL AND effective_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS commercial_policies_one_enabled_code ON public.commercial_policies(policy_code) WHERE enabled=TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS commercial_policies_code_version_unique ON public.commercial_policies(policy_code,version);
CREATE INDEX IF NOT EXISTS commercial_policies_effective_lookup ON public.commercial_policies(policy_code,enabled,effective_at DESC);
ALTER TABLE public.plan_change_requests ADD COLUMN IF NOT EXISTS policy_id uuid REFERENCES public.commercial_policies(id) ON DELETE RESTRICT;
INSERT INTO public.commercial_policies(policy_code,version,enabled,currency) VALUES('plan_change_fee','draft-unpublished',FALSE,'BRL'),('simultaneous_use_penalty','draft-unpublished',FALSE,'BRL') ON CONFLICT DO NOTHING;
INSERT INTO public.schema_migrations(version,description,applied_at) VALUES('2026_12_29_010','Commercial policies, concurrency review and progressive warnings',NOW()) ON CONFLICT(version) DO NOTHING;
COMMIT;
