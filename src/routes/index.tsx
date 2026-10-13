import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_HOME, primaryRole, type Role } from "@/lib/roles";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const roles = ((data ?? []) as { role: Role }[]).map((r) => r.role);
    const primary = primaryRole(roles);
    if (!primary) throw redirect({ to: "/auth" });
    throw redirect({ to: ROLE_HOME[primary] });
  },
  component: () => null,
});
