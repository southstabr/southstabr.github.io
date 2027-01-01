-- Progressive account-sharing enforcement and sequential hand-off signal support.
ALTER TABLE public.account_access_restrictions
  DROP CONSTRAINT IF EXISTS account_access_restrictions_restriction_type_check;
ALTER TABLE public.account_access_restrictions
  ADD CONSTRAINT account_access_restrictions_restriction_type_check
  CHECK (restriction_type IN ('temporary_24h','penalty_pending','family_guest_review'));

CREATE UNIQUE INDEX IF NOT EXISTS account_session_events_handoff_signal_unique
  ON public.account_session_events(owner_user_id,signal_fingerprint)
  WHERE event_type='account_handoff_suspected' AND signal_fingerprint IS NOT NULL;

CREATE INDEX IF NOT EXISTS account_sessions_user_created_device_idx
  ON public.sessions(user_id,created_at DESC)
  WHERE device_key_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS account_sessions_user_active_created_idx
  ON public.sessions(user_id,created_at ASC)
  WHERE revoked_at IS NULL;

INSERT INTO public.schema_migrations(version,description)
VALUES ('2027_01_01_002','Add dependent Family guest restriction and idempotent sequential account hand-off evidence')
ON CONFLICT(version) DO NOTHING;
