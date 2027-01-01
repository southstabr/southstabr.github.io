-- Supports bounded, recent-session overlap observations without scanning the full session history.
CREATE INDEX IF NOT EXISTS account_sessions_recent_active_device_idx
  ON public.sessions(last_seen_at DESC,user_id)
  WHERE revoked_at IS NULL AND device_key_hash IS NOT NULL;

INSERT INTO public.schema_migrations(version,description)
VALUES ('2027_01_01_004','Index recent active device sessions for concurrent-use observation')
ON CONFLICT(version) DO NOTHING;
