-- RLS security remediation for the Eden Shelters CMS / Staff Portal project.
--
-- Context
-- -------
-- The live Supabase project (educveznypnobejyaial) shipped with RLS disabled on
-- 21 tables, exposing staff salary/bank data, payroll, payments, audit records,
-- authentication tables and tenant workspace data to the public anon key.
--
-- The live identity model is:
--   public.memberships (user_id uuid, company_owner_id uuid, staff_id, role)
--   public.staff       (user_id uuid, role, status, is_owner, is_founder_account, ...)
-- The Staff Portal (PR #1) resolves the signed-in user from these two tables by
-- the Supabase Auth UUID. Every policy below is therefore keyed by auth.uid().
--
-- This migration is intentionally unapplied in the repository. It has been
-- exercised against an isolated PostgreSQL (PGlite) fixture in
-- supabase/tests/rls-security.test.ts. Review and test against a staging copy of
-- the live schema before applying to production.
--
-- Assumptions (verified read-only against the live project):
--   * There is one membership row per user. Multi-company membership would need
--     a company_id column on each domain table to scope rows; none exists today.
--   * `role` is a text/enum value with the portal's role names
--     (super_admin, admin/executive, hr_admin, finance, team_lead, secretary,
--     staff).
--   * Salary/bank columns are named salary_ngn, bank_name, account_number.
--   * `profiles` exists but its policy recurses (42P17); it is rebuilt below.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Role helpers
--
-- SECURITY DEFINER is required so policy checks do not recurse through the
-- memberships RLS policy. The functions are owned by the migration role, which
-- owns the tables and therefore bypasses RLS.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.normalized_app_role(_role text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT CASE lower(coalesce(_role, ''))
    WHEN 'executive' THEN 'admin'
    ELSE lower(coalesce(_role, ''))
  END
$$;

CREATE OR REPLACE FUNCTION public.app_role_of(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.normalized_app_role(m.role::text)
  FROM public.memberships m
  WHERE m.user_id::text = _user_id::text
  ORDER BY CASE public.normalized_app_role(m.role::text)
    WHEN 'super_admin' THEN 1
    WHEN 'admin' THEN 2
    WHEN 'hr_admin' THEN 3
    WHEN 'finance' THEN 4
    WHEN 'team_lead' THEN 5
    WHEN 'secretary' THEN 6
    WHEN 'staff' THEN 7
    ELSE 99
  END
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.has_app_role(_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    public.app_role_of(auth.uid()) = ANY (
      SELECT public.normalized_app_role(r)
      FROM unnest(coalesce(_roles, ARRAY[]::text[])) AS r
    ),
    false
  )
$$;

CREATE OR REPLACE FUNCTION public.is_authenticated_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.user_id::text = auth.uid()::text
  )
$$;

CREATE OR REPLACE FUNCTION public.current_staff_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.staff_id::text
  FROM public.memberships m
  WHERE m.user_id::text = auth.uid()::text
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_company_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.user_id::text = auth.uid()::text
      AND m.company_owner_id::text = auth.uid()::text
  )
$$;

-- Compensation is the only place salary/bank details are returned. Column
-- privileges on public.staff deliberately deny these columns to authenticated;
-- this function performs the role check and returns them for self, finance,
-- admin and super_admin only.
CREATE OR REPLACE FUNCTION public.get_staff_compensation(_user_id uuid DEFAULT NULL)
RETURNS TABLE (
  staff_id bigint,
  salary_ngn numeric,
  bank_name text,
  account_number text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  target uuid := coalesce(_user_id, auth.uid());
BEGIN
  IF target IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF target <> auth.uid()
     AND NOT public.has_app_role(ARRAY['super_admin', 'admin', 'finance']) THEN
    RAISE EXCEPTION 'Forbidden: compensation access requires self, finance, admin or super_admin'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT s.id::bigint,
           s.salary_ngn::numeric,
           s.bank_name::text,
           s.account_number::text
    FROM public.staff s
    WHERE s.user_id::text = target::text;
END
$$;

REVOKE ALL ON FUNCTION public.normalized_app_role(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_role_of(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_app_role(text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_authenticated_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_staff_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_company_owner() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_staff_compensation(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.normalized_app_role(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_app_role(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_authenticated_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_staff_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_company_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_staff_compensation(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Membership integrity triggers
--
-- Prevent a membership row being re-keyed to another auth user, and protect the
-- founder/company-owner membership from deletion or demotion. These run as the
-- table owner so they cannot be bypassed by hiding staff rows through RLS.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_membership_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  founder boolean := false;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.company_owner_id IS DISTINCT FROM OLD.company_owner_id THEN
      RAISE EXCEPTION 'membership identity columns are immutable'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT coalesce(s.is_founder_account, false)
    INTO founder
    FROM public.staff s
   WHERE s.user_id::text = OLD.user_id::text
   LIMIT 1;

  IF founder
     OR (OLD.user_id::text = OLD.company_owner_id::text
         AND public.normalized_app_role(OLD.role::text) = 'super_admin') THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'the founder/company-owner membership cannot be deleted'
        USING ERRCODE = '42501';
    END IF;
    IF public.normalized_app_role(NEW.role::text)
         IS DISTINCT FROM public.normalized_app_role(OLD.role::text) THEN
      RAISE EXCEPTION 'the founder/company-owner role cannot be changed'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_protect_membership_integrity ON public.memberships;
CREATE TRIGGER trg_protect_membership_integrity
BEFORE UPDATE OR DELETE ON public.memberships
FOR EACH ROW EXECUTE FUNCTION public.protect_membership_integrity();

REVOKE ALL ON FUNCTION public.protect_membership_integrity() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Reset policy state on every exposed table.
--
-- The live tables were shipped with RLS disabled. Drop any pre-existing (and in
-- the case of profiles, recursive) policies, then enable RLS so the policies
-- below are the complete allow-list. Service-role/server operations bypass RLS
-- and retain their existing grants.
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  t text;
  p record;
  tables text[] := ARRAY[
    'staff', 'memberships', 'attendance', 'leave_requests', 'payroll_runs',
    'payslips', 'tasks', 'performance_reviews', 'clients', 'properties',
    'deals', 'payments', 'audit_log', 'job_postings', 'job_applications',
    'user', 'session', 'account', 'verification', 'workspaces', '_migrations'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      CONTINUE;
    END IF;

    FOR p IN
      SELECT polname FROM pg_policy WHERE polrelid = ('public.' || t)::regclass
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.polname, t);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;

  -- Rebuild the recursive profiles policies. Guarded because the portal schema
  -- may not be present in every environment.
  IF to_regclass('public.profiles') IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = 'profiles' AND c.relkind = 'r'
     )
     AND EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'id'
     ) THEN
    FOR p IN
      SELECT polname FROM pg_policy WHERE polrelid = 'public.profiles'::regclass
    LOOP
      EXECUTE format('DROP POLICY %I ON public.profiles', p.polname);
    END LOOP;
    EXECUTE 'ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY';
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 4. Grants: deny by default, then grant only the operations the policies allow.
-- ---------------------------------------------------------------------------

REVOKE ALL ON TABLE public.staff FROM anon, authenticated;
REVOKE ALL ON TABLE public.memberships FROM anon, authenticated;
REVOKE ALL ON TABLE public.attendance FROM anon, authenticated;
REVOKE ALL ON TABLE public.leave_requests FROM anon, authenticated;
REVOKE ALL ON TABLE public.payroll_runs FROM anon, authenticated;
REVOKE ALL ON TABLE public.payslips FROM anon, authenticated;
REVOKE ALL ON TABLE public.tasks FROM anon, authenticated;
REVOKE ALL ON TABLE public.performance_reviews FROM anon, authenticated;
REVOKE ALL ON TABLE public.clients FROM anon, authenticated;
REVOKE ALL ON TABLE public.properties FROM anon, authenticated;
REVOKE ALL ON TABLE public.deals FROM anon, authenticated;
REVOKE ALL ON TABLE public.payments FROM anon, authenticated;
REVOKE ALL ON TABLE public.audit_log FROM anon, authenticated;
REVOKE ALL ON TABLE public.job_postings FROM anon, authenticated;
REVOKE ALL ON TABLE public.job_applications FROM anon, authenticated;
REVOKE ALL ON TABLE public."user" FROM anon, authenticated;
REVOKE ALL ON TABLE public.session FROM anon, authenticated;
REVOKE ALL ON TABLE public.account FROM anon, authenticated;
REVOKE ALL ON TABLE public.verification FROM anon, authenticated;
REVOKE ALL ON TABLE public.workspaces FROM anon, authenticated;
REVOKE ALL ON TABLE public._migrations FROM anon, authenticated;

-- staff: directory columns only. salary_ngn, bank_name and account_number are
-- intentionally absent; use public.get_staff_compensation().
GRANT SELECT (
  id, user_id, full_name, email, phone, role, department, employment_type,
  hire_date, status, is_owner, is_founder_account, notes, created_at,
  must_change_password, employee_id, position
) ON public.staff TO authenticated;
GRANT INSERT (
  user_id, full_name, email, phone, role, department, employment_type,
  hire_date, status, notes, employee_id, position, must_change_password
) ON public.staff TO authenticated;
GRANT UPDATE (
  full_name, phone, department, notes, position
) ON public.staff TO authenticated;
GRANT DELETE ON public.staff TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.memberships TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leave_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_runs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payslips TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.performance_reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.properties TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT SELECT ON public.audit_log TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_postings TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.job_applications TO authenticated;
GRANT INSERT (job_posting_id, full_name, email, phone, cover_letter, linkedin_url, portfolio_url)
  ON public.job_applications TO authenticated;
GRANT SELECT ON public."user" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO authenticated;

-- Anonymous access is limited to published job adverts and application intake.
GRANT SELECT (id, title, description, department, employment_type, location, status, requirements, responsibilities, created_at)
  ON public.job_postings TO anon;
GRANT INSERT (job_posting_id, full_name, email, phone, cover_letter, linkedin_url, portfolio_url)
  ON public.job_applications TO anon;

-- profiles: self read plus admin/HR read. Column grants prevent self-service
-- changes to employment_status or is_founder; password changes may clear
-- must_change_password.
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NULL THEN
    RETURN;
  END IF;

  EXECUTE 'REVOKE ALL ON TABLE public.profiles FROM anon, authenticated';
  EXECUTE 'GRANT SELECT ON public.profiles TO authenticated';

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'profiles'
               AND column_name = 'must_change_password') THEN
    EXECUTE 'GRANT UPDATE (must_change_password) ON public.profiles TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'profiles'
               AND column_name = 'full_name') THEN
    EXECUTE 'GRANT UPDATE (full_name) ON public.profiles TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'profiles'
               AND column_name = 'phone') THEN
    EXECUTE 'GRANT UPDATE (phone) ON public.profiles TO authenticated';
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 5. Policies
-- ---------------------------------------------------------------------------

-- staff ---------------------------------------------------------------------
CREATE POLICY staff_select_self_or_managers ON public.staff
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'finance'])
  );

CREATE POLICY staff_insert_managers ON public.staff
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_app_role(ARRAY['super_admin', 'admin'])
    AND (
      public.normalized_app_role(role::text) <> 'super_admin'
      OR public.has_app_role(ARRAY['super_admin'])
    )
  );

CREATE POLICY staff_update_self_or_managers ON public.staff
  FOR UPDATE TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  )
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  );

CREATE POLICY staff_delete_super_admin ON public.staff
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin']));

-- memberships ---------------------------------------------------------------
CREATE POLICY memberships_select_self_or_owner ON public.memberships
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR company_owner_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin'])
  );

CREATE POLICY memberships_insert_super_or_owner ON public.memberships
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_app_role(ARRAY['super_admin'])
    OR (
      company_owner_id::text = (SELECT auth.uid())::text
      AND user_id::text <> (SELECT auth.uid())::text
      AND public.normalized_app_role(role::text) <> 'super_admin'
    )
  );

CREATE POLICY memberships_update_super_or_owner ON public.memberships
  FOR UPDATE TO authenticated
  USING (
    public.has_app_role(ARRAY['super_admin'])
    OR company_owner_id::text = (SELECT auth.uid())::text
  )
  WITH CHECK (
    public.has_app_role(ARRAY['super_admin'])
    OR (
      company_owner_id::text = (SELECT auth.uid())::text
      AND user_id::text <> (SELECT auth.uid())::text
      AND public.normalized_app_role(role::text) <> 'super_admin'
    )
  );

CREATE POLICY memberships_delete_super_or_owner ON public.memberships
  FOR DELETE TO authenticated
  USING (
    public.has_app_role(ARRAY['super_admin'])
    OR (
      company_owner_id::text = (SELECT auth.uid())::text
      AND user_id::text <> (SELECT auth.uid())::text
      AND public.normalized_app_role(role::text) <> 'super_admin'
    )
  );

-- attendance ----------------------------------------------------------------
CREATE POLICY attendance_select_self_or_managers ON public.attendance
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'secretary', 'team_lead'])
  );

CREATE POLICY attendance_insert_self_or_managers ON public.attendance
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'secretary'])
  );

CREATE POLICY attendance_update_self_or_managers ON public.attendance
  FOR UPDATE TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'secretary'])
  )
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'secretary'])
  );

CREATE POLICY attendance_delete_managers ON public.attendance
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

-- leave_requests ------------------------------------------------------------
CREATE POLICY leave_select_self_or_managers ON public.leave_requests
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  );

CREATE POLICY leave_insert_self_or_managers ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  );

CREATE POLICY leave_update_self_pending_or_managers ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (
    (user_id::text = (SELECT auth.uid())::text AND lower(status::text) = 'pending')
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  )
  WITH CHECK (
    (user_id::text = (SELECT auth.uid())::text AND lower(status::text) = 'pending')
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  );

CREATE POLICY leave_delete_self_pending_or_managers ON public.leave_requests
  FOR DELETE TO authenticated
  USING (
    (user_id::text = (SELECT auth.uid())::text AND lower(status::text) = 'pending')
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  );

-- payroll_runs --------------------------------------------------------------
CREATE POLICY payroll_runs_select_finance ON public.payroll_runs
  FOR SELECT TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

CREATE POLICY payroll_runs_insert_finance ON public.payroll_runs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

CREATE POLICY payroll_runs_update_finance ON public.payroll_runs
  FOR UPDATE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']))
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

CREATE POLICY payroll_runs_delete_finance ON public.payroll_runs
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

-- payslips ------------------------------------------------------------------
CREATE POLICY payslips_select_self_or_finance ON public.payslips
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'finance'])
  );

CREATE POLICY payslips_insert_finance ON public.payslips
  FOR INSERT TO authenticated
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

CREATE POLICY payslips_update_finance ON public.payslips
  FOR UPDATE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']))
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

CREATE POLICY payslips_delete_finance ON public.payslips
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

-- tasks ---------------------------------------------------------------------
CREATE POLICY tasks_select_self_or_managers ON public.tasks
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR staff_id::text = public.current_staff_id()
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'team_lead'])
  );

CREATE POLICY tasks_insert_managers ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'team_lead']));

CREATE POLICY tasks_update_self_or_managers ON public.tasks
  FOR UPDATE TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR staff_id::text = public.current_staff_id()
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'team_lead'])
  )
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR staff_id::text = public.current_staff_id()
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin', 'team_lead'])
  );

CREATE POLICY tasks_delete_managers ON public.tasks
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'team_lead']));

-- performance_reviews -------------------------------------------------------
CREATE POLICY performance_select_self_or_managers ON public.performance_reviews
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
  );

CREATE POLICY performance_insert_managers ON public.performance_reviews
  FOR INSERT TO authenticated
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

CREATE POLICY performance_update_managers ON public.performance_reviews
  FOR UPDATE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']))
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

CREATE POLICY performance_delete_managers ON public.performance_reviews
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

-- clients -------------------------------------------------------------------
CREATE POLICY clients_select_self_or_managers ON public.clients
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'finance', 'team_lead'])
  );

CREATE POLICY clients_insert_self_or_managers ON public.clients
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  );

CREATE POLICY clients_update_self_or_managers ON public.clients
  FOR UPDATE TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  )
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  );

CREATE POLICY clients_delete_managers ON public.clients
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin']));

-- properties ----------------------------------------------------------------
CREATE POLICY properties_select_staff ON public.properties
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.is_authenticated_staff()
  );

CREATE POLICY properties_insert_self_or_managers ON public.properties
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'team_lead'])
  );

CREATE POLICY properties_update_self_or_managers ON public.properties
  FOR UPDATE TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'team_lead'])
  )
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'team_lead'])
  );

CREATE POLICY properties_delete_managers ON public.properties
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'team_lead']));

-- deals ---------------------------------------------------------------------
CREATE POLICY deals_select_self_or_managers ON public.deals
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR staff_id::text = public.current_staff_id()
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'finance', 'team_lead'])
  );

CREATE POLICY deals_insert_self_or_managers ON public.deals
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'finance', 'team_lead'])
  );

CREATE POLICY deals_update_self_or_managers ON public.deals
  FOR UPDATE TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR staff_id::text = public.current_staff_id()
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'finance', 'team_lead'])
  )
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR staff_id::text = public.current_staff_id()
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'finance', 'team_lead'])
  );

CREATE POLICY deals_delete_managers ON public.deals
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin']));

-- payments ------------------------------------------------------------------
CREATE POLICY payments_select_self_or_finance ON public.payments
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin', 'finance'])
  );

CREATE POLICY payments_insert_finance ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

CREATE POLICY payments_update_finance ON public.payments
  FOR UPDATE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']))
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

CREATE POLICY payments_delete_finance ON public.payments
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'finance']));

-- audit_log -----------------------------------------------------------------
-- Append-only by construction: no INSERT/UPDATE/DELETE policies. The portal
-- writes audit records through server-side/service-role code.
CREATE POLICY audit_log_select_admins ON public.audit_log
  FOR SELECT TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin']));

-- job_postings --------------------------------------------------------------
CREATE POLICY job_postings_select_public ON public.job_postings
  FOR SELECT TO anon
  USING (lower(coalesce(status::text, '')) IN ('published', 'open', 'active'));

CREATE POLICY job_postings_select_authenticated ON public.job_postings
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY job_postings_insert_hr ON public.job_postings
  FOR INSERT TO authenticated
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

CREATE POLICY job_postings_update_hr ON public.job_postings
  FOR UPDATE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']))
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

CREATE POLICY job_postings_delete_hr ON public.job_postings
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

-- job_applications ----------------------------------------------------------
CREATE POLICY job_applications_select_hr ON public.job_applications
  FOR SELECT TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

CREATE POLICY job_applications_insert_public ON public.job_applications
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY job_applications_update_hr ON public.job_applications
  FOR UPDATE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']))
  WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

CREATE POLICY job_applications_delete_hr ON public.job_applications
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']));

-- Auth.js-style tables ------------------------------------------------------
CREATE POLICY app_user_select_self_or_admins ON public."user"
  FOR SELECT TO authenticated
  USING (
    id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  );

-- session / account / verification: no authenticated policies. These are
-- credential/token stores used by server-side auth adapters, which connect as
-- the table owner and bypass RLS. Keep them inaccessible through PostgREST.

-- workspaces ----------------------------------------------------------------
CREATE POLICY workspaces_select_self_or_admins ON public.workspaces
  FOR SELECT TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  );

CREATE POLICY workspaces_insert_self_or_admins ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  );

CREATE POLICY workspaces_update_self_or_admins ON public.workspaces
  FOR UPDATE TO authenticated
  USING (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  )
  WITH CHECK (
    user_id::text = (SELECT auth.uid())::text
    OR public.has_app_role(ARRAY['super_admin', 'admin'])
  );

CREATE POLICY workspaces_delete_admins ON public.workspaces
  FOR DELETE TO authenticated
  USING (public.has_app_role(ARRAY['super_admin', 'admin']));

-- _migrations: no policies. Server-only.

-- profiles (portal schema) --------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NULL THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'profiles' AND c.relkind = 'r'
  ) THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'id'
  ) THEN
    RETURN;
  END IF;

  EXECUTE $p$
    CREATE POLICY profiles_select_self_or_admins ON public.profiles
      FOR SELECT TO authenticated
      USING (
        id::text = (SELECT auth.uid())::text
        OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
      )
  $p$;
  EXECUTE $p$
    CREATE POLICY profiles_update_self_or_admins ON public.profiles
      FOR UPDATE TO authenticated
      USING (
        id::text = (SELECT auth.uid())::text
        OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
      )
      WITH CHECK (
        id::text = (SELECT auth.uid())::text
        OR public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin'])
      )
  $p$;
  EXECUTE $p$
    CREATE POLICY profiles_insert_admins ON public.profiles
      FOR INSERT TO authenticated
      WITH CHECK (public.has_app_role(ARRAY['super_admin', 'admin', 'hr_admin']))
  $p$;
  EXECUTE $p$
    CREATE POLICY profiles_delete_super_admin ON public.profiles
      FOR DELETE TO authenticated
      USING (public.has_app_role(ARRAY['super_admin']))
  $p$;
END
$$;

COMMIT;
