import { supabase } from "@/integrations/supabase/client";

export type AuditAction =
  | "user.login"
  | "user.logout"
  | "user.password_reset_requested"
  | "user.role_changed"
  | "attendance.clock_in"
  | "attendance.clock_out"
  | "leave.approved"
  | "leave.rejected"
  | "payroll.processed"
  | "payroll.approved"
  | "finance.approved"
  | "finance.rejected";

export async function logAudit(
  action: AuditAction | string,
  opts: { target?: string; reason?: string; metadata?: Record<string, unknown> } = {},
) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  await supabase.from("audit_logs").insert({
    actor_id: data.user.id,
    action,
    target: opts.target ?? null,
    reason: opts.reason ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    metadata: (opts.metadata ?? null) as any,
  });
}
