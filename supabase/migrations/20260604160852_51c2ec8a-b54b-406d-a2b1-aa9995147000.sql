
-- 1. Profiles: status check + must_change_password
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT true;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_employment_status_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_employment_status_check
  CHECK (employment_status IN ('active','suspended','on_leave','resigned','terminated'));

-- 2. Permissions catalog
CREATE TABLE IF NOT EXISTS public.permissions (
  key text PRIMARY KEY,
  category text NOT NULL,
  description text NOT NULL
);
GRANT SELECT ON public.permissions TO authenticated;
GRANT ALL ON public.permissions TO service_role;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "permissions_select_all_auth" ON public.permissions
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.permissions(key, category, description) VALUES
  ('attendance.view_own','Attendance','View personal attendance'),
  ('attendance.view_all','Attendance','View company attendance records'),
  ('attendance.manage','Attendance','Manage attendance'),
  ('attendance.clock_users','Attendance','Clock staff in and out'),
  ('attendance.edit_records','Attendance','Edit attendance records'),
  ('attendance.approve_exceptions','Attendance','Approve attendance adjustments'),
  ('leave.request','Leave','Apply for leave'),
  ('leave.view_own','Leave','View own leave requests'),
  ('leave.view_all','Leave','View all leave requests'),
  ('leave.approve','Leave','Approve leave requests'),
  ('leave.reject','Leave','Reject leave requests'),
  ('leave.manage','Leave','Manage leave settings'),
  ('tasks.view_own','Tasks','View assigned tasks'),
  ('tasks.view_all','Tasks','View all tasks'),
  ('tasks.create','Tasks','Create tasks'),
  ('tasks.assign','Tasks','Assign tasks'),
  ('tasks.edit','Tasks','Edit tasks'),
  ('tasks.complete','Tasks','Mark tasks completed'),
  ('tasks.delete','Tasks','Delete tasks'),
  ('finance.request_expense','Finance','Submit expense requests'),
  ('finance.view_own_requests','Finance','View own requests'),
  ('finance.view_all_requests','Finance','View all requests'),
  ('finance.approve','Finance','Approve expenses'),
  ('finance.reject','Finance','Reject expenses'),
  ('finance.release_funds','Finance','Authorize fund release'),
  ('finance.upload_receipts','Finance','Upload proof of payment'),
  ('finance.manage','Finance','Manage finance settings'),
  ('payroll.view_own','Payroll','View own payroll'),
  ('payroll.view_all','Payroll','View all payroll records'),
  ('payroll.process','Payroll','Process payroll'),
  ('payroll.approve','Payroll','Approve payroll'),
  ('payroll.export','Payroll','Export payroll reports'),
  ('employees.view','Employees','View employee records'),
  ('employees.create','Employees','Create employee records'),
  ('employees.edit','Employees','Edit employee records'),
  ('employees.suspend','Employees','Suspend employees'),
  ('employees.activate','Employees','Activate employees'),
  ('employees.terminate','Employees','Terminate employees'),
  ('reports.view','Reports','View reports'),
  ('reports.export','Reports','Export reports'),
  ('reports.manage','Reports','Manage report configurations'),
  ('audit.view','Audit','View audit logs'),
  ('audit.export','Audit','Export audit logs'),
  ('users.create','System','Create users'),
  ('users.edit','System','Edit users'),
  ('users.delete','System','Delete users'),
  ('users.assign_roles','System','Assign roles'),
  ('users.assign_permissions','System','Assign permissions'),
  ('users.reset_passwords','System','Reset passwords'),
  ('settings.manage','System','Manage system settings')
ON CONFLICT (key) DO NOTHING;

-- 3. User permissions
CREATE TABLE IF NOT EXISTS public.user_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  permission_key text NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by uuid,
  UNIQUE (user_id, permission_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_permissions TO authenticated;
GRANT ALL ON public.user_permissions TO service_role;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_permissions_select_self_or_admin" ON public.user_permissions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "user_permissions_modify_super_admin_ins" ON public.user_permissions
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "user_permissions_modify_super_admin_upd" ON public.user_permissions
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "user_permissions_modify_super_admin_del" ON public.user_permissions
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'super_admin'));

-- 4. Role permission defaults
CREATE TABLE IF NOT EXISTS public.role_permission_defaults (
  role app_role NOT NULL,
  permission_key text NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role, permission_key)
);
GRANT SELECT ON public.role_permission_defaults TO authenticated;
GRANT ALL ON public.role_permission_defaults TO service_role;
ALTER TABLE public.role_permission_defaults ENABLE ROW LEVEL SECURITY;
CREATE POLICY "role_defaults_select_all_auth" ON public.role_permission_defaults
  FOR SELECT TO authenticated USING (true);

-- Seed defaults
INSERT INTO public.role_permission_defaults(role, permission_key)
SELECT 'super_admin'::app_role, key FROM public.permissions
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permission_defaults(role, permission_key) VALUES
  ('staff','attendance.view_own'),
  ('staff','leave.request'),
  ('staff','leave.view_own'),
  ('staff','tasks.view_own'),
  ('staff','tasks.complete'),
  ('staff','finance.request_expense'),
  ('staff','finance.view_own_requests'),
  ('staff','payroll.view_own'),

  ('secretary','attendance.view_own'),
  ('secretary','leave.request'),
  ('secretary','leave.view_own'),
  ('secretary','tasks.view_own'),
  ('secretary','tasks.complete'),
  ('secretary','finance.request_expense'),
  ('secretary','finance.view_own_requests'),
  ('secretary','payroll.view_own'),
  ('secretary','attendance.clock_users'),
  ('secretary','attendance.view_all'),

  ('hr_admin','attendance.manage'),
  ('hr_admin','attendance.view_all'),
  ('hr_admin','leave.approve'),
  ('hr_admin','leave.reject'),
  ('hr_admin','leave.manage'),
  ('hr_admin','leave.view_all'),
  ('hr_admin','employees.view'),
  ('hr_admin','employees.edit'),

  ('finance','finance.view_all_requests'),
  ('finance','finance.approve'),
  ('finance','finance.reject'),
  ('finance','finance.upload_receipts'),
  ('finance','payroll.process'),
  ('finance','payroll.view_all'),

  ('team_lead','finance.approve'),
  ('team_lead','payroll.approve'),
  ('team_lead','reports.view'),
  ('team_lead','employees.view'),
  ('team_lead','tasks.view_all'),
  ('team_lead','tasks.create'),
  ('team_lead','tasks.assign'),
  ('team_lead','tasks.edit'),

  ('admin','finance.release_funds'),
  ('admin','reports.view'),
  ('admin','audit.view'),
  ('admin','employees.view'),
  ('admin','payroll.approve'),
  ('admin','payroll.view_all')
ON CONFLICT DO NOTHING;

-- 5. has_permission helper
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.has_role(_user_id, 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_permissions
      WHERE user_id = _user_id AND permission_key = _key
    )
$$;
REVOKE ALL ON FUNCTION public.has_permission(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated;

-- 6. Update handle_new_user to seed default permissions for staff role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, employment_status, must_change_password)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'active',
    true
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'staff'::app_role)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.user_permissions (user_id, permission_key)
  SELECT NEW.id, permission_key FROM public.role_permission_defaults WHERE role = 'staff'::app_role
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

-- 7. Audit triggers
CREATE OR REPLACE FUNCTION public.audit_user_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs(actor_id, action, target, metadata)
    VALUES (auth.uid(), 'user.permission_granted', NEW.user_id::text, jsonb_build_object('permission', NEW.permission_key));
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs(actor_id, action, target, metadata)
    VALUES (auth.uid(), 'user.permission_revoked', OLD.user_id::text, jsonb_build_object('permission', OLD.permission_key));
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_user_permissions ON public.user_permissions;
CREATE TRIGGER trg_audit_user_permissions
AFTER INSERT OR DELETE ON public.user_permissions
FOR EACH ROW EXECUTE FUNCTION public.audit_user_permissions();

CREATE OR REPLACE FUNCTION public.audit_profile_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.employment_status IS DISTINCT FROM OLD.employment_status THEN
    INSERT INTO public.audit_logs(actor_id, action, target, metadata)
    VALUES (auth.uid(), 'user.status_changed', NEW.id::text,
      jsonb_build_object('from', OLD.employment_status, 'to', NEW.employment_status));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_profile_status ON public.profiles;
CREATE TRIGGER trg_audit_profile_status
AFTER UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.audit_profile_status();
