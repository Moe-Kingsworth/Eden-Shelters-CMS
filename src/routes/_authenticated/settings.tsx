import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { resolveIdentity, type IdentityDb } from "@/lib/auth-identity";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Eden Shelters Staff Portal" }] }),
  beforeLoad: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });
    const identity = await resolveIdentity(supabase as unknown as IdentityDb, user.id).catch(
      () => null,
    );
    if (!identity?.roles.some((r) => ["super_admin", "admin"].includes(r))) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: () => (
    <AppLayout>
      <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Settings</h1>
        <Card><CardHeader><CardTitle className="text-base">Organisation</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Workspace and policy settings.</CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Departments</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Manage departments and designations.</CardContent></Card>
      </div>
    </AppLayout>
  ),
});
