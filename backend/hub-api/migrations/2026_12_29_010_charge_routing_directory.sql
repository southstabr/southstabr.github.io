-- DIRECTORY routing for independent charges which are not membership payments.
BEGIN;
CREATE TABLE IF NOT EXISTS public.account_charge_directory (
 provider varchar(20) NOT NULL DEFAULT 'stripe' CHECK(provider='stripe'),
 provider_order_id varchar(100) NOT NULL,
 charge_id uuid NOT NULL,
 user_id uuid NOT NULL REFERENCES public.account_directory(user_id) ON DELETE CASCADE,
 shard_id char(1) NOT NULL REFERENCES public.shard_registry(shard_id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT NOW(),
 updated_at timestamptz NOT NULL DEFAULT NOW(),
 PRIMARY KEY(provider,provider_order_id),
 UNIQUE(charge_id)
);
CREATE INDEX IF NOT EXISTS account_charge_directory_owner_idx ON public.account_charge_directory(user_id,shard_id);
INSERT INTO public.schema_migrations(version,description,applied_at) VALUES('2026_12_29_010','DIRECTORY routing for plan-change and penalty charges',NOW()) ON CONFLICT(version) DO NOTHING;
COMMIT;
