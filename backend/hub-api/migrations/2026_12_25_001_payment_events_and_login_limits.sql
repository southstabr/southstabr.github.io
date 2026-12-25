BEGIN;

CREATE TABLE IF NOT EXISTS public.schema_migrations (
  version varchar(80) PRIMARY KEY,
  description text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS checkout_attempted_at timestamptz;

CREATE TABLE IF NOT EXISTS public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider varchar(40) NOT NULL,
  provider_event_id varchar(255) NOT NULL,
  payment_id uuid NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  event_type varchar(40) NOT NULL,
  processing_status varchar(24) NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received','processed','ignored','failed','manual_review')),
  payload_sha256 char(64) NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz NULL,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT payment_events_provider_event_unique UNIQUE(provider,provider_event_id)
);

CREATE INDEX IF NOT EXISTS payment_events_payment_received_idx
  ON public.payment_events(payment_id,received_at DESC);

CREATE INDEX IF NOT EXISTS payment_events_status_received_idx
  ON public.payment_events(processing_status,received_at DESC);

CREATE TABLE IF NOT EXISTS public.auth_login_attempts (
  attempt_key char(64) PRIMARY KEY,
  failures integer NOT NULL DEFAULT 0 CHECK (failures>=0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_login_attempts_updated_idx
  ON public.auth_login_attempts(updated_at);

INSERT INTO public.schema_migrations(version,description)
VALUES (
  '2026_12_25_001',
  'Add idempotent payment events, checkout attempt claims, and login rate-limit storage'
)
ON CONFLICT(version) DO NOTHING;

COMMIT;
