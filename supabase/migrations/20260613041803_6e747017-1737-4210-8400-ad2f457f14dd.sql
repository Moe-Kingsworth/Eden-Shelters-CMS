
-- 1. Profiles: restrict SELECT to self / super_admin / hr_admin
DROP POLICY IF EXISTS profiles_select_self_or_signed_in ON public.profiles;
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_admin'::app_role)
  );

-- 2. Audit logs: forbid client-supplied actor_role (must be NULL from client; server uses service_role)
DROP POLICY IF EXISTS audit_insert_signed_in ON public.audit_logs;
CREATE POLICY audit_insert_signed_in ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid() AND actor_role IS NULL);

-- 3. user_roles: explicit UPDATE policy denying all non-service-role updates
DROP POLICY IF EXISTS user_roles_update_admin ON public.user_roles;
CREATE POLICY user_roles_update_admin ON public.user_roles
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'::app_role));

-- 4. Revoke EXECUTE on SECURITY DEFINER functions not used in RLS from public roles.
REVOKE ALL ON FUNCTION public.touch_last_login() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audit_user_permissions() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audit_profile_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
