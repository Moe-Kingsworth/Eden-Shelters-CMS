import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveIdentity, type IdentityDb } from "@/lib/auth-identity";
import type { Database } from "@/integrations/supabase/types";

type Role = Database["public"]["Enums"]["app_role"];
type Dept = Database["public"]["Enums"]["department"];

async function assertSuperAdmin(supabase: unknown, userId: string) {
  // Resolve through the same identity path the UI uses instead of the
  // `has_role` RPC, which does not exist in the deployed CMS schema.
  const identity = await resolveIdentity(supabase as IdentityDb, userId);
  if (!identity.roles.includes("super_admin")) {
    throw new Error("Forbidden: Super Admin only");
  }
}

async function assertNotFounder(targetUserId: string, action: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("is_founder")
    .eq("id", targetUserId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.is_founder) {
    throw new Error(`The founder account is protected and cannot be ${action}.`);
  }
}

const CreateUserSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(40).optional().nullable(),
  employee_id: z.string().trim().max(40).optional().nullable(),
  designation: z.string().trim().max(120).optional().nullable(),
  department: z.string().nullable().optional(),
  employment_status: z.enum(["active","suspended","on_leave","resigned","terminated"]),
  role: z.enum(["super_admin","admin","hr_admin","finance","team_lead","secretary","staff"]),
  permissions: z.array(z.string().max(80)).max(100),
  password: z.string().min(8).max(72),
});

export const adminCreateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateUserSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Failed to create user");
    const newId = created.user.id;

    // Upsert full profile (the trigger seeded a minimal one).
    const { error: pErr } = await supabaseAdmin.from("profiles").upsert({
      id: newId,
      full_name: data.full_name,
      email: data.email,
      phone: data.phone ?? null,
      employee_id: data.employee_id ?? null,
      designation: data.designation ?? null,
      department: (data.department ?? null) as Dept | null,
      employment_status: data.employment_status,
      must_change_password: true,
    });
    if (pErr) throw new Error(pErr.message);

    // Replace role (trigger added 'staff' by default).
    await supabaseAdmin.from("user_roles").delete().eq("user_id", newId);
    const { error: rErr } = await supabaseAdmin.from("user_roles").insert({ user_id: newId, role: data.role as Role });
    if (rErr) throw new Error(rErr.message);

    // Replace permissions.
    await supabaseAdmin.from("user_permissions").delete().eq("user_id", newId);
    if (data.permissions.length > 0) {
      const rows = data.permissions.map((k) => ({ user_id: newId, permission_key: k, granted_by: context.userId }));
      const { error: permErr } = await supabaseAdmin.from("user_permissions").insert(rows);
      if (permErr) throw new Error(permErr.message);
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId, action: "user.created", target: newId,
      metadata: { email: data.email, role: data.role },
    });

    return { id: newId };
  });

export const adminResetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ user_id: z.string().uuid(), new_password: z.string().min(8).max(72) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, { password: data.new_password });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("profiles").update({ must_change_password: true }).eq("id", data.user_id);
    await supabaseAdmin.from("audit_logs").insert({ actor_id: context.userId, action: "user.password_reset", target: data.user_id });
    return { ok: true };
  });

export const adminSetStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    user_id: z.string().uuid(),
    status: z.enum(["active","suspended","on_leave","resigned","terminated"]),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    if (data.status !== "active") {
      await assertNotFounder(data.user_id, "suspended or deactivated");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles").update({ employment_status: data.status }).eq("id", data.user_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    user_id: z.string().uuid(),
    role: z.enum(["super_admin","admin","hr_admin","finance","team_lead","secretary","staff"]),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    if (data.role !== "super_admin") {
      await assertNotFounder(data.user_id, "demoted from Super Admin");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id);
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: data.user_id, role: data.role as Role });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId, action: "user.role_changed", target: data.user_id, metadata: { role: data.role },
    });
    return { ok: true };
  });

export const adminSetPermissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    user_id: z.string().uuid(),
    permissions: z.array(z.string().max(80)).max(100),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("user_permissions").delete().eq("user_id", data.user_id);
    if (data.permissions.length > 0) {
      const rows = data.permissions.map((k) => ({ user_id: data.user_id, permission_key: k, granted_by: context.userId }));
      const { error } = await supabaseAdmin.from("user_permissions").insert(rows);
      if (error) throw new Error(error.message);
    }
    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId, action: "user.permissions_changed", target: data.user_id,
      metadata: { count: data.permissions.length },
    });
    return { ok: true };
  });
