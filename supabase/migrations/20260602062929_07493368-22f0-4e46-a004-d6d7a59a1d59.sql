
-- Fix function search_path
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- Lock down has_role EXECUTE
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

-- ===== profiles policies =====
CREATE POLICY "profiles_select_self_or_signed_in" ON public.profiles
FOR SELECT TO authenticated USING (true);

CREATE POLICY "profiles_insert_admin" ON public.profiles
FOR INSERT TO authenticated WITH CHECK (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'hr_admin')
);

CREATE POLICY "profiles_update_admin_or_self" ON public.profiles
FOR UPDATE TO authenticated USING (
  id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'hr_admin')
) WITH CHECK (
  id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'hr_admin')
);

CREATE POLICY "profiles_delete_super_admin" ON public.profiles
FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'super_admin'));

-- ===== user_roles policies =====
CREATE POLICY "user_roles_select_self_or_admin" ON public.user_roles
FOR SELECT TO authenticated USING (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'hr_admin')
);

-- Inserts/updates/deletes on roles happen via service_role only (Super Admin tooling).

-- ===== tasks policies =====
CREATE POLICY "tasks_select" ON public.tasks
FOR SELECT TO authenticated USING (
  assignee_id = auth.uid()
  OR assigner_id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'executive')
  OR public.has_role(auth.uid(), 'hr_admin')
  OR public.has_role(auth.uid(), 'team_lead')
);

CREATE POLICY "tasks_insert" ON public.tasks
FOR INSERT TO authenticated WITH CHECK (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'executive')
  OR public.has_role(auth.uid(), 'hr_admin')
  OR public.has_role(auth.uid(), 'team_lead')
);

CREATE POLICY "tasks_update" ON public.tasks
FOR UPDATE TO authenticated USING (
  assignee_id = auth.uid()
  OR assigner_id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'hr_admin')
  OR public.has_role(auth.uid(), 'team_lead')
) WITH CHECK (
  assignee_id = auth.uid()
  OR assigner_id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'hr_admin')
  OR public.has_role(auth.uid(), 'team_lead')
);

CREATE POLICY "tasks_delete_admin" ON public.tasks
FOR DELETE TO authenticated USING (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'hr_admin')
);

-- ===== audit_logs policies =====
CREATE POLICY "audit_select_admin" ON public.audit_logs
FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'executive')
);

CREATE POLICY "audit_insert_signed_in" ON public.audit_logs
FOR INSERT TO authenticated WITH CHECK (actor_id = auth.uid());
