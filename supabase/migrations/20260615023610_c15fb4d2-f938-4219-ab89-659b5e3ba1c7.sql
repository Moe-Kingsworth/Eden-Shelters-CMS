
-- Enums
DO $$ BEGIN
  CREATE TYPE public.attendance_status AS ENUM ('present','incomplete','absent','leave','sick','holiday');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.leave_type AS ENUM ('annual','sick','compassionate','maternity','paternity','unpaid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.leave_status AS ENUM ('pending','approved','denied','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- attendance_records
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  work_date date NOT NULL DEFAULT CURRENT_DATE,
  clock_in_at timestamptz,
  clock_out_at timestamptz,
  status public.attendance_status NOT NULL DEFAULT 'absent',
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, work_date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_records TO authenticated;
GRANT ALL ON public.attendance_records TO service_role;

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "attendance_select_self_or_admin"
  ON public.attendance_records FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'attendance.view_all')
    OR public.has_permission(auth.uid(),'attendance.manage')
  );

CREATE POLICY "attendance_insert_recorder"
  ON public.attendance_records FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'attendance.clock_users')
    OR public.has_permission(auth.uid(),'attendance.manage')
  );

CREATE POLICY "attendance_update_recorder"
  ON public.attendance_records FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'attendance.clock_users')
    OR public.has_permission(auth.uid(),'attendance.manage')
  )
  WITH CHECK (
    public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'attendance.clock_users')
    OR public.has_permission(auth.uid(),'attendance.manage')
  );

CREATE POLICY "attendance_delete_admin"
  ON public.attendance_records FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
  );

CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_attendance_user_date ON public.attendance_records (user_id, work_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance_records (work_date DESC);

-- leave_requests
CREATE TABLE IF NOT EXISTS public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  leave_type public.leave_type NOT NULL DEFAULT 'annual',
  from_date date NOT NULL,
  to_date date NOT NULL,
  days integer NOT NULL CHECK (days >= 1),
  reason text NOT NULL,
  status public.leave_status NOT NULL DEFAULT 'pending',
  decided_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.leave_requests TO authenticated;
GRANT ALL ON public.leave_requests TO service_role;

ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leave_select_self_or_admin"
  ON public.leave_requests FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'leave.view_all')
    OR public.has_permission(auth.uid(),'leave.manage')
    OR public.has_permission(auth.uid(),'leave.approve')
  );

CREATE POLICY "leave_insert_self_or_admin"
  ON public.leave_requests FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    OR public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'leave.manage')
  );

CREATE POLICY "leave_update_self_pending_or_admin"
  ON public.leave_requests FOR UPDATE TO authenticated
  USING (
    (user_id = auth.uid() AND status = 'pending')
    OR public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'leave.approve')
    OR public.has_permission(auth.uid(),'leave.reject')
    OR public.has_permission(auth.uid(),'leave.manage')
  )
  WITH CHECK (
    (user_id = auth.uid() AND status = 'pending')
    OR public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
    OR public.has_permission(auth.uid(),'leave.approve')
    OR public.has_permission(auth.uid(),'leave.reject')
    OR public.has_permission(auth.uid(),'leave.manage')
  );

CREATE POLICY "leave_delete_admin"
  ON public.leave_requests FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(),'super_admin')
    OR public.has_role(auth.uid(),'hr_admin')
  );

CREATE TRIGGER trg_leave_updated_at
  BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_leave_user ON public.leave_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_status ON public.leave_requests (status, created_at DESC);
