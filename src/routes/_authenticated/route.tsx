import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });

    // Enforce password change on first login (except when already there).
    if (location.pathname !== "/change-password") {
      const { data: profile } = await supabase
        .from("profiles")
        .select("must_change_password, employment_status")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profile?.must_change_password) {
        throw redirect({ to: "/change-password" });
      }
      if (profile && ["suspended", "resigned", "terminated"].includes(profile.employment_status)) {
        await supabase.auth.signOut();
        throw redirect({ to: "/auth" });
      }
    }
    return { user: data.user };
  },
  component: () => <Outlet />,
});
