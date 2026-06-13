
-- Founder account protection
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_founder boolean NOT NULL DEFAULT false;

-- Mark the founder account
UPDATE public.profiles
SET is_founder = true
WHERE lower(email) = 'moekingsworth@gmail.com';

-- Helper: is the given user the founder?
CREATE OR REPLACE FUNCTION public.is_founder(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND is_founder = true)
$$;

REVOKE EXECUTE ON FUNCTION public.is_founder(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_founder(uuid) TO authenticated, service_role;

-- Trigger: forbid removing super_admin role from the founder
CREATE OR REPLACE FUNCTION public.protect_founder_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user uuid;
  target_role app_role;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_user := OLD.user_id;
    target_role := OLD.role;
  ELSE
    target_user := COALESCE(NEW.user_id, OLD.user_id);
    target_role := COALESCE(NEW.role, OLD.role);
  END IF;

  IF target_role = 'super_admin'::app_role
     AND public.is_founder(target_user)
     AND (TG_OP = 'DELETE'
          OR (TG_OP = 'UPDATE' AND NEW.role <> 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'The founder account must retain Super Admin role.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_founder_role ON public.user_roles;
CREATE TRIGGER trg_protect_founder_role
BEFORE UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.protect_founder_role();

-- Trigger: forbid changing founder's status away from 'active' or flipping is_founder off
CREATE OR REPLACE FUNCTION public.protect_founder_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.is_founder = true THEN
    IF NEW.is_founder = false THEN
      RAISE EXCEPTION 'The founder flag cannot be removed.';
    END IF;
    IF NEW.employment_status <> 'active' THEN
      RAISE EXCEPTION 'The founder account cannot be suspended, marked on leave, resigned, or terminated.';
    END IF;
  ELSIF NEW.is_founder = true AND OLD.is_founder = false THEN
    -- only allow setting is_founder=true via service_role
    IF current_setting('request.jwt.claim.role', true) <> 'service_role' THEN
      RAISE EXCEPTION 'is_founder can only be set via service_role.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_founder_profile ON public.profiles;
CREATE TRIGGER trg_protect_founder_profile
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_founder_profile();

-- Forbid deleting the founder's user_roles or profiles rows entirely (admin would still be blocked above for super_admin row, but explicit DELETE-from-profiles guard too)
CREATE OR REPLACE FUNCTION public.protect_founder_profile_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.is_founder = true THEN
    RAISE EXCEPTION 'The founder profile cannot be deleted.';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_founder_profile_delete ON public.profiles;
CREATE TRIGGER trg_protect_founder_profile_delete
BEFORE DELETE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_founder_profile_delete();
