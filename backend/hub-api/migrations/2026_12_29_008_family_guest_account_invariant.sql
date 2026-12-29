-- Ensure family_guest users and guest memberships cannot exist independently.
BEGIN;
CREATE OR REPLACE FUNCTION public.assert_user_family_guest_membership(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_account_type text;
  v_has_membership boolean;
BEGIN
  SELECT account_type INTO v_account_type
  FROM public.users
  WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.account_memberships
    WHERE member_user_id = p_user_id
      AND family_id IS NOT NULL
  ) INTO v_has_membership;

  IF v_account_type = 'family_guest' AND NOT v_has_membership THEN
    RAISE EXCEPTION 'family_guest accounts require a Family membership'
      USING ERRCODE = '23514';
  END IF;

  IF v_account_type <> 'family_guest' AND v_has_membership THEN
    RAISE EXCEPTION 'only family_guest accounts may have a guest membership'
      USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_family_guest_membership_invariant()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'users' THEN
    IF TG_OP = 'DELETE' THEN
      PERFORM public.assert_user_family_guest_membership(OLD.id);
    ELSE
      PERFORM public.assert_user_family_guest_membership(NEW.id);
    END IF;
  ELSE
    IF TG_OP = 'DELETE' THEN
      PERFORM public.assert_user_family_guest_membership(OLD.member_user_id);
    ELSIF TG_OP = 'UPDATE' THEN
      PERFORM public.assert_user_family_guest_membership(OLD.member_user_id);
      PERFORM public.assert_user_family_guest_membership(NEW.member_user_id);
    ELSE
      PERFORM public.assert_user_family_guest_membership(NEW.member_user_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER users_family_guest_membership_guard
AFTER INSERT OR UPDATE OF account_type OR DELETE ON public.users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_family_guest_membership_invariant();

CREATE CONSTRAINT TRIGGER memberships_family_guest_account_type_guard
AFTER INSERT OR UPDATE OR DELETE ON public.account_memberships
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_family_guest_membership_invariant();

INSERT INTO public.schema_migrations(version, description)
VALUES (
  '2026_12_29_008_family_guest_account_invariant',
  'Enforce a two-way invariant between family_guest user accounts and Family memberships'
)
ON CONFLICT (version) DO NOTHING;
COMMIT;
