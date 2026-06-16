import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type SuperAdminStats = {
  totalStaff: number;
  activeStaff: number;
  suspended: number;
  pendingLeave: number;
  attendanceRate: number;
  headcountByDept: { department: string; count: number }[];
  pendingLeaveSample: { id: string; staffName: string; leave_type: string; days: number }[];
  recentActivity: {
    id: string;
    action: string;
    target: string | null;
    actorName: string | null;
    created_at: string;
  }[];
};

export const getSuperAdminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SuperAdminStats> => {
    const { supabase } = context;

    const [{ data: profiles }, { data: leave }, { data: attendance }, { data: audit }] =
      await Promise.all([
        supabase.from("profiles").select("id, department, employment_status, full_name"),
        supabase.from("leave_requests").select("id, status, leave_type, days, user_id"),
        supabase
          .from("attendance_records")
          .select("status, work_date")
          .gte(
            "work_date",
            new Date(new Date().getFullYear(), new Date().getMonth(), 1)
              .toISOString()
              .slice(0, 10),
          ),
        supabase
          .from("audit_logs")
          .select("id, action, target, actor_id, created_at")
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

    const rows = profiles ?? [];
    const totalStaff = rows.length;
    const activeStaff = rows.filter((r: any) => r.employment_status === "active").length;
    const suspended = totalStaff - activeStaff;

    const deptMap = new Map<string, number>();
    rows.forEach((r: any) => {
      const d = r.department ?? "Unassigned";
      deptMap.set(d, (deptMap.get(d) ?? 0) + 1);
    });
    const headcountByDept = Array.from(deptMap.entries()).map(([department, count]) => ({
      department,
      count,
    }));

    const leaveRows = (leave ?? []) as any[];
    const pendingLeaveRows = leaveRows.filter((l) => l.status === "pending");
    const pendingLeave = pendingLeaveRows.length;

    const nameById = new Map(rows.map((r: any) => [r.id, r.full_name]));
    const pendingLeaveSample = pendingLeaveRows.slice(0, 5).map((l) => ({
      id: l.id,
      staffName: nameById.get(l.user_id) ?? "Unknown",
      leave_type: l.leave_type,
      days: l.days,
    }));

    const att = (attendance ?? []) as any[];
    const presentCount = att.filter((a) => a.status === "present").length;
    const attendanceRate = att.length ? Math.round((presentCount / att.length) * 100) : 0;

    const recentActivity = ((audit ?? []) as any[]).map((a) => ({
      id: a.id,
      action: a.action,
      target: a.target,
      actorName: a.actor_id ? (nameById.get(a.actor_id) ?? null) : null,
      created_at: a.created_at,
    }));

    return {
      totalStaff,
      activeStaff,
      suspended,
      pendingLeave,
      attendanceRate,
      headcountByDept,
      pendingLeaveSample,
      recentActivity,
    };
  });

export type StaffDashboardStats = {
  attendancePct: number;
  present: number;
  absent: number;
  late: number;
  leaveDays: number;
  pendingTasks: number;
  pendingRequests: number;
  myPendingTasks: { id: string; title: string; due_date: string | null; priority: string; status: string }[];
};

const LATE_THRESHOLD_MIN = 8 * 60 + 15;

export const getStaffDashboardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StaffDashboardStats> => {
    const { supabase, userId } = context;
    const now = new Date();
    const startISO = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const endISO = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);

    const [{ data: att }, { data: leave }, { data: tasks }, { data: pendingLeaveMine }] =
      await Promise.all([
        supabase
          .from("attendance_records")
          .select("work_date, status, clock_in_at")
          .eq("user_id", userId)
          .gte("work_date", startISO)
          .lte("work_date", endISO),
        supabase
          .from("leave_requests")
          .select("days, from_date, to_date, status, leave_type")
          .eq("user_id", userId)
          .eq("status", "approved")
          .lte("from_date", endISO)
          .gte("to_date", startISO),
        supabase
          .from("tasks")
          .select("id, title, due_date, priority, status, assignee_id")
          .eq("assignee_id", userId)
          .neq("status", "Completed")
          .order("due_date", { ascending: true, nullsFirst: false })
          .limit(6),
        supabase
          .from("leave_requests")
          .select("id", { count: "exact", head: false })
          .eq("user_id", userId)
          .eq("status", "pending"),
      ]);

    const rows = (att ?? []) as any[];
    const present = rows.filter((r) => r.status === "present").length;
    const absent = rows.filter((r) => r.status === "absent").length;
    const late = rows.filter((r) => {
      if (!r.clock_in_at) return false;
      const d = new Date(r.clock_in_at);
      return d.getHours() * 60 + d.getMinutes() >= LATE_THRESHOLD_MIN;
    }).length;
    const recorded = rows.length;
    const attendancePct = recorded ? Math.round((present / recorded) * 100) : 0;

    const leaveDays = ((leave ?? []) as any[]).reduce((sum, l) => sum + (l.days ?? 0), 0);

    const taskRows = (tasks ?? []) as any[];
    const pendingTasks = taskRows.length;
    const pendingRequests = (pendingLeaveMine ?? []).length;

    return {
      attendancePct,
      present,
      absent,
      late,
      leaveDays,
      pendingTasks,
      pendingRequests,
      myPendingTasks: taskRows.map((t) => ({
        id: t.id,
        title: t.title,
        due_date: t.due_date,
        priority: t.priority,
        status: t.status,
      })),
    };
  });

export type LeadershipStats = {
  headcount: number;
  attendanceRate: number;
  pendingLeave: number;
  taskCompletion: number;
  attendanceByDept: { department: string; rate: number; late: number }[];
  statusDistribution: { name: string; value: number }[];
};

export const getLeadershipStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LeadershipStats> => {
    const { supabase } = context;
    const now = new Date();
    const startISO = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);

    const [{ data: profiles }, { data: leave }, { data: att }, { data: tasks }] =
      await Promise.all([
        supabase.from("profiles").select("id, department, employment_status"),
        supabase.from("leave_requests").select("status"),
        supabase
          .from("attendance_records")
          .select("user_id, status, clock_in_at")
          .gte("work_date", startISO),
        supabase.from("tasks").select("status"),
      ]);

    const profileRows = (profiles ?? []) as any[];
    const headcount = profileRows.length;
    const deptByUser = new Map(profileRows.map((p) => [p.id, p.department ?? "Unassigned"]));

    const attRows = (att ?? []) as any[];
    const totalAtt = attRows.length;
    const presentTotal = attRows.filter((a) => a.status === "present").length;
    const attendanceRate = totalAtt ? Math.round((presentTotal / totalAtt) * 100) : 0;

    const byDept = new Map<string, { total: number; present: number; late: number }>();
    attRows.forEach((a) => {
      const d = deptByUser.get(a.user_id) ?? "Unassigned";
      const v = byDept.get(d) ?? { total: 0, present: 0, late: 0 };
      v.total += 1;
      if (a.status === "present") v.present += 1;
      if (a.clock_in_at) {
        const dt = new Date(a.clock_in_at);
        if (dt.getHours() * 60 + dt.getMinutes() >= LATE_THRESHOLD_MIN) v.late += 1;
      }
      byDept.set(d, v);
    });
    const attendanceByDept = Array.from(byDept.entries()).map(([department, v]) => ({
      department,
      rate: v.total ? Math.round((v.present / v.total) * 100) : 0,
      late: v.late,
    }));

    const counts = { present: 0, incomplete: 0, absent: 0, leave: 0 };
    attRows.forEach((a) => {
      if (a.status in counts) (counts as any)[a.status] += 1;
    });
    const statusDistribution = [
      { name: "Present", value: counts.present },
      { name: "Incomplete", value: counts.incomplete },
      { name: "Absent", value: counts.absent },
      { name: "Leave", value: counts.leave },
    ];

    const leaveRows = (leave ?? []) as any[];
    const pendingLeave = leaveRows.filter((l) => l.status === "pending").length;

    const taskRows = (tasks ?? []) as any[];
    const taskCompletion = taskRows.length
      ? Math.round(
          (taskRows.filter((t) => t.status === "Completed").length / taskRows.length) * 100,
        )
      : 0;

    return {
      headcount,
      attendanceRate,
      pendingLeave,
      taskCompletion,
      attendanceByDept,
      statusDistribution,
    };
  });
