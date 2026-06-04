import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Lock } from "lucide-react";

export const Route = createFileRoute("/_authenticated/payroll")({
  head: () => ({ meta: [{ title: "Payroll — EdenCore" }] }),
  component: PayrollRoute,
});

function PayrollRoute() {
  const { hasRole, role } = useAuth();
  const canManage = hasRole(["super_admin", "admin", "finance"]);

  return (
    <AppLayout>
      <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Payroll</h1>
          <p className="text-sm text-muted-foreground">
            {canManage ? "Process payroll, approve runs, and view reports." : "View your salary summary, payslips, deductions, and allowances."}
          </p>
        </div>
        {!canManage && role !== "staff" && (
          <Card><CardContent className="p-4 flex items-center gap-3 text-sm text-muted-foreground"><Lock className="h-4 w-4" /> Payroll management is restricted to Super Admin, Admin, and Finance.</CardContent></Card>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Wallet className="h-4 w-4 text-primary" /> Salary summary</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">No payroll runs yet. Coming in Phase 4.</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Payslip history</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Your payslips will appear here.</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Deductions</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">PAYE, pension, and other deductions.</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Allowances</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Housing, transport, and other allowances.</CardContent></Card>
        </div>
      </div>
    </AppLayout>
  );
}
