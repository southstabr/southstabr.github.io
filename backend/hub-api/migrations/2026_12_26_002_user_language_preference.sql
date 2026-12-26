-- SOUTHSTAR HUB account-wide interface language preference.
-- The value is shared by the public site, account area, dashboard and products.
ALTER TABLE public.users
  ADD COLUMN preferred_language character varying(5)
  CHECK (preferred_language IS NULL OR preferred_language IN ('pt-BR', 'es-AR', 'en-CA'));

ALTER TABLE public.users
  ADD COLUMN preferred_language_updated_at timestamp with time zone;
