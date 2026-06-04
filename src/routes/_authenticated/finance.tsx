import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { primaryRole, type Role } from "@/lib/roles";

export const Route = createFileRoute("/_authenticated/finance")({
  head: () => ({ meta: [{ title: "Finance — EdenCore" }] }),
  beforeLoad: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const roles = ((data ?? []) as { role: Role }[]).map((r) => r.role);
    if (!roles.some((r) => ["super_admin", "admin", "finance"].includes(r))) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: FinanceRoute,
});

function FinanceRoute() {
  return (
    <AppLayout>
      <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Finance</h1>
        <p className="text-sm text-muted-foreground">Expense approvals, invoices, and financial reports.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <Card><CardHeader><CardTitle className="text-base">Expense requests</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">No pending requests.</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Invoices</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">No invoices yet.</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Reports</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Financial reports coming in Phase 4.</CardContent></Card>
        </div>
      </div>
    </AppLayout>
  );
}
