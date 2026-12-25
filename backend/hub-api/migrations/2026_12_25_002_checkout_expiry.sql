BEGIN;

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_valid_status;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_valid_status
  CHECK (status IN ('pending_review','approved','rejected','refunded','disputed','expired'));

CREATE INDEX IF NOT EXISTS payments_pending_due_idx
  ON public.payments(due_at)
  WHERE status='pending_review';

INSERT INTO public.schema_migrations(version,description)
VALUES (
  '2026_12_25_002',
  'Add an explicit expired payment state and index pending checkout deadlines'
)
ON CONFLICT(version) DO NOTHING;

COMMIT;
