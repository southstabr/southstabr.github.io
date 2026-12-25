BEGIN;

CREATE TABLE IF NOT EXISTS public.subscription_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  grant_type varchar(32) NOT NULL CHECK (grant_type IN ('complimentary','promotion','support')),
  reason varchar(240) NOT NULL CHECK (length(btrim(reason)) BETWEEN 8 AND 240),
  granted_by varchar(80) NOT NULL,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_grants_valid_period CHECK (ends_at > starts_at),
  CONSTRAINT subscription_grants_one_per_subscription UNIQUE (subscription_id)
);

CREATE INDEX IF NOT EXISTS subscription_grants_active_lookup_idx
  ON public.subscription_grants(subscription_id, starts_at, ends_at)
  WHERE revoked_at IS NULL;

CREATE OR REPLACE FUNCTION public.subscription_has_valid_entitlement(p_subscription_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $function$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.payments pay
      WHERE pay.subscription_id = p_subscription_id
        AND pay.status = 'approved'
    )
    OR EXISTS (
      SELECT 1
      FROM public.subscription_grants grant_record
      WHERE grant_record.subscription_id = p_subscription_id
        AND grant_record.revoked_at IS NULL
        AND grant_record.starts_at <= NOW()
        AND grant_record.ends_at > NOW()
    );
$function$;

INSERT INTO public.schema_migrations(version,description)
VALUES ('2026_12_25_003','Add explicit, time-bounded subscription grants without fabricated payments')
ON CONFLICT(version) DO NOTHING;

COMMIT;
