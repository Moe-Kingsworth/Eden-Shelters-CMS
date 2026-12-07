import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { canLogin } from "@/lib/permissions";
import { resolveIdentity, type IdentityDb } from "@/lib/auth-identity";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });

    // Resolve against the canonical identity source. If the lookup itself fails,
    // let the route render and AppLayout surface the error state; redirecting
    // here would turn a backend fault into a silent logout.
    const identity = await resolveIdentity(supabase as unknown as IdentityDb, data.user.id).catch(
      () => null,
    );
    const profile = identity?.profile;

    // Enforce password change on first login (except when already there).
    if (location.pathname !== "/change-password" && profile?.must_change_password) {
      throw redirect({ to: "/change-password" });
    }

    if (profile && !canLogin(profile.employment_status)) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth" });
    }

    return { user: data.user, identity };
  },
  component: () => <Outlet />,
});
