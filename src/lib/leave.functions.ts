import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type LeaveType = "annual" | "sick" | "compassionate" | "maternity" | "paternity" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export type LeaveRequestRow = {
  id: string;
  user_id: string;
  user_name: string;
  department: string | null;
  leave_type: LeaveType;
  from_date: string;
  to_date: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  decided_by: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_note: string | null;
  created_at: string;
};

function daysBetween(from: string, to: string) {
  const a = new Date(from + "T00:00:00Z");
  const b = new Date(to + "T00:00:00Z");
  return Math.max(1, Math.round((+b - +a) / 86400000) + 1);
}

export const listLeaveRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { scope: "mine" | "all"; status?: LeaveStatus | "all" }) => data)
  .handler(async ({ data, context }): Promise<LeaveRequestRow[]> => {
    const { supabase, userId } = context;

    let q = supabase
      .from("leave_requests")
      .select(
        "id, user_id, leave_type, from_date, to_date, days, reason, status, decided_by, decided_at, decision_note, created_at",
      )
      .order("created_at", { ascending: false });

    if (data.scope === "mine") q = q.eq("user_id", userId);
    if (data.status && data.status !== "all") q = q.eq("status", data.status);

    const { data: rows, error } = await q;
    if (error) throw error;

    const userIds = Array.from(
      new Set(((rows ?? []) as any[]).flatMap((r) => [r.user_id, r.decided_by].filter(Boolean))),
    );
    const { data: profiles } = userIds.length
      ? await supabase.from("profiles").select("id, full_name, department").in("id", userIds)
      : { data: [] as any[] };
    const byId = new Map(((profiles ?? []) as any[]).map((p) => [p.id, p]));

    return ((rows ?? []) as any[]).map((r) => {
      const u = byId.get(r.user_id);
      const d = r.decided_by ? byId.get(r.decided_by) : null;
      return {
        id: r.id,
        user_id: r.user_id,
        user_name: u?.full_name ?? "Unknown",
        department: u?.department ?? null,
        leave_type: r.leave_type,
        from_date: r.from_date,
        to_date: r.to_date,
        days: r.days,
        reason: r.reason,
        status: r.status,
        decided_by: r.decided_by,
        decided_by_name: d?.full_name ?? null,
        decided_at: r.decided_at,
        decision_note: r.decision_note,
        created_at: r.created_at,
      };
    });
  });

export const createLeaveRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { leave_type: LeaveType; from_date: string; to_date: string; reason: string }) => data,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!data.from_date || !data.to_date || !data.reason.trim()) {
      throw new Error("All fields are required");
    }
    if (data.from_date > data.to_date) throw new Error("From date must be on or before To date");

    const days = daysBetween(data.from_date, data.to_date);
    const { error } = await supabase.from("leave_requests").insert({
      user_id: userId,
      leave_type: data.leave_type,
      from_date: data.from_date,
      to_date: data.to_date,
      days,
      reason: data.reason.trim(),
      status: "pending",
    });
    if (error) throw error;
    return { ok: true, days };
  });

export const decideLeaveRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { id: string; decision: "approved" | "rejected"; note?: string }) => data,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("leave_requests")
      .update({
        status: data.decision,
        decided_by: userId,
        decided_at: new Date().toISOString(),
        decision_note: data.note ?? null,
      })
      .eq("id", data.id);
    if (error) throw error;

    await supabase.from("audit_logs").insert({
      actor_id: userId,
      action: data.decision === "approved" ? "leave.approved" : "leave.rejected",
      target: data.id,
      metadata: data.note ? { note: data.note } : null,
    });

    return { ok: true };
  });

export const cancelLeaveRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("leave_requests")
      .update({ status: "cancelled" })
      .eq("id", data.id)
      .eq("user_id", userId)
      .eq("status", "pending");
    if (error) throw error;
    return { ok: true };
  });
