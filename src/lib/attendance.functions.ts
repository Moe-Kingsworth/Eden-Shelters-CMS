import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AttendanceRow = {
  id: string;
  user_id: string;
  user_name: string;
  department: string | null;
  work_date: string;
  clock_in_at: string | null;
  clock_out_at: string | null;
  status: "present" | "incomplete" | "absent" | "leave" | "sick" | "holiday";
  notes: string | null;
};

export type LeaveDayRow = {
  id: string;
  user_id: string;
  user_name: string;
  from_date: string;
  to_date: string;
  leave_type: string;
  status: string;
  decision_note: string | null;
};

export type MonthAttendanceData = {
  attendance: AttendanceRow[];
  leaves: LeaveDayRow[];
};

function isoMonthRange(year: number, month: number) {
  const start = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);
  return { start, end };
}

/** Month-scoped attendance + approved leaves for the current user (or any user_id, if permitted by RLS). */
export const getUserMonthAttendance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId?: string; year: number; month: number }) => data)
  .handler(async ({ data, context }): Promise<MonthAttendanceData> => {
    const { supabase, userId } = context;
    const targetId = data.userId ?? userId;
    const { start, end } = isoMonthRange(data.year, data.month);

    const [{ data: att }, { data: leaves }, { data: profile }] = await Promise.all([
      supabase
        .from("attendance_records")
        .select("id, user_id, work_date, clock_in_at, clock_out_at, status, notes")
        .eq("user_id", targetId)
        .gte("work_date", start)
        .lte("work_date", end)
        .order("work_date", { ascending: true }),
      supabase
        .from("leave_requests")
        .select("id, user_id, from_date, to_date, leave_type, status, decision_note")
        .eq("user_id", targetId)
        .eq("status", "approved")
        .lte("from_date", end)
        .gte("to_date", start),
      supabase.from("profiles").select("full_name, department").eq("id", targetId).maybeSingle(),
    ]);

    const name = (profile as any)?.full_name ?? "";
    const dept = (profile as any)?.department ?? null;

    return {
      attendance: ((att ?? []) as any[]).map((r) => ({
        id: r.id,
        user_id: r.user_id,
        user_name: name,
        department: dept,
        work_date: r.work_date,
        clock_in_at: r.clock_in_at,
        clock_out_at: r.clock_out_at,
        status: r.status,
        notes: r.notes,
      })),
      leaves: ((leaves ?? []) as any[]).map((l) => ({
        id: l.id,
        user_id: l.user_id,
        user_name: name,
        from_date: l.from_date,
        to_date: l.to_date,
        leave_type: l.leave_type,
        status: l.status,
        decision_note: l.decision_note,
      })),
    };
  });

/** Today's roster: every active profile + their attendance row for today (if any). */
export const getTodayRoster = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const today = new Date().toISOString().slice(0, 10);

    const [{ data: profiles }, { data: att }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, department, employment_status")
        .order("full_name", { ascending: true }),
      supabase
        .from("attendance_records")
        .select("id, user_id, clock_in_at, clock_out_at, status, notes")
        .eq("work_date", today),
    ]);

    const byUser = new Map(((att ?? []) as any[]).map((a) => [a.user_id, a]));
    return ((profiles ?? []) as any[])
      .filter((p) => p.employment_status === "active" || p.employment_status === "on_leave")
      .map((p) => {
        const a = byUser.get(p.id);
        return {
          user_id: p.id,
          name: p.full_name,
          department: p.department ?? "Unassigned",
          status: (a?.status ?? "absent") as AttendanceRow["status"],
          clock_in_at: a?.clock_in_at ?? null,
          clock_out_at: a?.clock_out_at ?? null,
          notes: a?.notes ?? null,
          attendance_id: a?.id ?? null,
        };
      });
  });

function classifyStatus(clockIn: Date | null): "present" | "incomplete" | "absent" {
  if (!clockIn) return "absent";
  return "incomplete"; // not yet clocked out
}

/** Clock IN — requires attendance.clock_users or admin. Upserts on (user_id, work_date). */
export const clockIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; notes?: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date().toISOString();

    const { data: existing } = await supabase
      .from("attendance_records")
      .select("id, clock_in_at")
      .eq("user_id", data.userId)
      .eq("work_date", today)
      .maybeSingle();

    if (existing && (existing as any).clock_in_at) {
      throw new Error("Already clocked in today");
    }

    const payload = {
      user_id: data.userId,
      work_date: today,
      clock_in_at: now,
      status: classifyStatus(new Date(now)),
      recorded_by: userId,
      notes: data.notes ?? null,
    } as any;

    if (existing) {
      const { error } = await supabase.from("attendance_records").update(payload).eq("id", (existing as any).id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("attendance_records").insert(payload);
      if (error) throw error;
    }
    return { ok: true };
  });

/** Clock OUT — sets status to present and clock_out_at. */
export const clockOut = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date().toISOString();

    const { data: existing } = await supabase
      .from("attendance_records")
      .select("id, clock_in_at, clock_out_at")
      .eq("user_id", data.userId)
      .eq("work_date", today)
      .maybeSingle();

    if (!existing || !(existing as any).clock_in_at) {
      throw new Error("Cannot clock out before clocking in");
    }
    if ((existing as any).clock_out_at) {
      throw new Error("Already clocked out today");
    }

    const { error } = await supabase
      .from("attendance_records")
      .update({ clock_out_at: now, status: "present", recorded_by: userId })
      .eq("id", (existing as any).id);
    if (error) throw error;
    return { ok: true };
  });
