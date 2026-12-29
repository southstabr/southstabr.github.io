BEGIN;
CREATE TABLE IF NOT EXISTS public.account_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  public_profile_id uuid NOT NULL DEFAULT gen_random_uuid(),
  display_name varchar(80),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT account_profiles_public_profile_id_unique UNIQUE(public_profile_id),
  CONSTRAINT account_profiles_display_name_length CHECK(display_name IS NULL OR char_length(btrim(display_name)) BETWEEN 1 AND 80)
);
CREATE UNIQUE INDEX IF NOT EXISTS account_profiles_public_profile_id_idx ON public.account_profiles(public_profile_id);
INSERT INTO public.account_profiles(user_id) SELECT id FROM public.users ON CONFLICT(user_id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.create_account_profile_after_user()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.account_profiles(user_id) VALUES(NEW.id) ON CONFLICT(user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS users_create_account_profile ON public.users;
CREATE TRIGGER users_create_account_profile AFTER INSERT ON public.users
FOR EACH ROW EXECUTE FUNCTION public.create_account_profile_after_user();
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_29_009_account_profiles','Separate account credentials from a shareable public profile identifier and optional display name')
ON CONFLICT(version) DO NOTHING;
COMMIT;
