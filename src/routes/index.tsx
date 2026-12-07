import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_HOME } from "@/lib/roles";
import { resolveIdentity, type IdentityDb } from "@/lib/auth-identity";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });

    const identity = await resolveIdentity(supabase as unknown as IdentityDb, user.id).catch(
      () => null,
    );
    if (!identity?.primaryRole) throw redirect({ to: "/auth" });
    throw redirect({ to: ROLE_HOME[identity.primaryRole] });
  },
  component: () => null,
});
