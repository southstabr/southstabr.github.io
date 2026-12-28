BEGIN;

-- Keep the subscription entitlement predicate identical on both account shards.
-- This repairs drift where the migration ledger was current but the function was absent.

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
VALUES ('2026_12_28_009','Restore and verify subscription entitlement function parity across account shards')
ON CONFLICT(version) DO NOTHING;

COMMIT;
