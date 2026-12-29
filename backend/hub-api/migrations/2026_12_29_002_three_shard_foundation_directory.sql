-- Register ACCOUNTS C in DIRECTORY, but keep it disabled until the API is deployed with its C connection secret.
BEGIN;
ALTER TABLE public.shard_registry DROP CONSTRAINT shard_registry_shard_id_check;
ALTER TABLE public.shard_registry ADD CONSTRAINT shard_registry_shard_id_check CHECK(shard_id IN ('A','B','C'));
INSERT INTO public.shard_registry(shard_id,project_id,branch_id,database_name,enabled,weight,account_count,reserved_count)
VALUES('C','steep-king-95493726','br-empty-morning-bmbb3m8j','neondb',FALSE,1,0,0)
ON CONFLICT(shard_id) DO UPDATE SET project_id=EXCLUDED.project_id,branch_id=EXCLUDED.branch_id,database_name=EXCLUDED.database_name,enabled=FALSE,updated_at=NOW();
UPDATE public.shard_reservations SET reservation_status='expired' WHERE reservation_status='pending' AND expires_at<=NOW();
UPDATE public.shard_registry s SET account_count=(SELECT count(*) FROM public.account_directory a WHERE a.shard_id=s.shard_id AND a.account_status<>'deleted'),reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=s.shard_id AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW();
INSERT INTO public.schema_migrations(version,description) VALUES('2026_12_29_002_three_shard_foundation','Prepared ACCOUNTS C registry entry; kept disabled until Core API C routing is deployed') ON CONFLICT(version) DO NOTHING;
COMMIT;