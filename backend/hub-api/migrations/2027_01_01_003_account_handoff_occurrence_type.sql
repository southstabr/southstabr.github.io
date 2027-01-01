-- Preserve distinct occurrence types for concurrent profile sharing and sequential account hand-offs.
ALTER TABLE public.account_occurrences
  DROP CONSTRAINT IF EXISTS account_occurrences_occurrence_type_check;

ALTER TABLE public.account_occurrences
  ADD CONSTRAINT account_occurrences_occurrence_type_check
  CHECK (occurrence_type IN ('simultaneous_profile_use','sequential_account_handoff'));

CREATE INDEX IF NOT EXISTS account_occurrences_sharing_type_progress_idx
  ON public.account_occurrences(owner_user_id,related_user_id,occurrence_type,detected_at DESC)
  WHERE status<>'void';

INSERT INTO public.schema_migrations(version,description)
VALUES ('2027_01_01_003','Keep concurrent account sharing distinct from sequential account hand-off occurrences')
ON CONFLICT(version) DO NOTHING;
