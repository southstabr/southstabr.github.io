-- SOUTHSTAR HUB account-wide appearance preference.
-- Existing accounts retain the current light appearance unless they choose dark.
ALTER TABLE public.users
  ADD COLUMN preferred_theme character varying(5) NOT NULL DEFAULT 'light'
  CHECK (preferred_theme IN ('light', 'dark'));
ALTER TABLE public.users
  ADD COLUMN preferred_theme_updated_at timestamp with time zone;
