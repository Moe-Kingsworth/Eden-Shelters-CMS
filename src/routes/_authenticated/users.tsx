import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { UserManagement } from "@/features/users/UserManagement";
import { supabase } from "@/integrations/supabase/client";
import { resolveIdentity, type IdentityDb } from "@/lib/auth-identity";
import { canAccessRoute } from "@/lib/route-access";

export const Route = createFileRoute("/_authenticated/users")({
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });

    const identity = await resolveIdentity(supabase as unknown as IdentityDb, user.id).catch(
      () => null,
    );
    if (!identity || !canAccessRoute("/users", identity.roles)) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: UsersRoute,
});

function UsersRoute() {
  return (
    <AppLayout>
      <UserManagement />
    </AppLayout>
  );
}
