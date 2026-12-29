-- Explicit per-shard capacity and connection controls. NULL caps mean no configured hard cap.
BEGIN;
ALTER TABLE public.shard_registry ADD COLUMN max_accounts bigint;
ALTER TABLE public.shard_registry ADD COLUMN max_pending_reservations integer;
ALTER TABLE public.shard_registry ADD COLUMN connection_limit smallint NOT NULL DEFAULT 5;
ALTER TABLE public.shard_registry ADD CONSTRAINT shard_registry_max_accounts_positive CHECK(max_accounts IS NULL OR max_accounts>0);
ALTER TABLE public.shard_registry ADD CONSTRAINT shard_registry_max_pending_positive CHECK(max_pending_reservations IS NULL OR max_pending_reservations>0);
ALTER TABLE public.shard_registry ADD CONSTRAINT shard_registry_connection_limit_positive CHECK(connection_limit BETWEEN 1 AND 5);
UPDATE public.shard_registry SET connection_limit=5,updated_at=NOW();
INSERT INTO public.schema_migrations(version,description) VALUES('2026_12_29_003_shard_capacity_controls','Per-shard account and reservation capacity controls plus documented pool connection ceiling') ON CONFLICT(version) DO NOTHING;
COMMIT;