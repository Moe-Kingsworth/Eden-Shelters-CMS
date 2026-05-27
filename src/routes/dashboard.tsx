import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useSession } from "@/lib/session";
import { SuperAdminDashboard } from "@/features/dashboards/SuperAdminDashboard";
import { StaffDashboard } from "@/features/dashboards/StaffDashboard";
import { ExecHRDashboard } from "@/features/dashboards/ExecHRDashboard";

export const Route = createFileRoute("/dashboard")({ component: DashboardRoute });

function DashboardRoute() {
  const [s] = useSession();
  return (
    <AppLayout>
      {s.role === "super_admin" && <SuperAdminDashboard />}
      {(s.role === "executive" || s.role === "hr_admin") && <ExecHRDashboard />}
      {(s.role === "staff" || s.role === "team_lead" || s.role === "finance" || s.role === "secretary") && (
        <StaffDashboard />
      )}
    </AppLayout>
  );
}
