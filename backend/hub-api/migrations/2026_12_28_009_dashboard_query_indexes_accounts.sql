-- Dashboard query indexes for ACCOUNTS A and ACCOUNTS B.
-- These indexes support account-scoped lookups and newest-first dashboard lists.
-- Apply this migration to both account shards.
CREATE INDEX IF NOT EXISTS subscriptions_user_status_period_idx
  ON public.subscriptions(user_id,status,current_period_end DESC,created_at DESC);

CREATE INDEX IF NOT EXISTS payments_user_provider_status_created_idx
  ON public.payments(user_id,provider,status,created_at DESC);

CREATE INDEX IF NOT EXISTS audit_log_actor_created_idx
  ON public.audit_log(actor_user_id,created_at DESC);
