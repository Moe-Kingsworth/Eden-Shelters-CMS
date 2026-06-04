import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/hooks/use-auth";
import { SuperAdminDashboard } from "@/features/dashboards/SuperAdminDashboard";
import { StaffDashboard } from "@/features/dashboards/StaffDashboard";
import { ExecHRDashboard } from "@/features/dashboards/ExecHRDashboard";

export const Route = createFileRoute("/_authenticated/dashboard")({ component: DashboardRoute });

function DashboardRoute() {
  const { role } = useAuth();
  return (
    <AppLayout>
      {role === "super_admin" && <SuperAdminDashboard />}
      {(role === "admin" || role === "hr_admin") && <ExecHRDashboard />}
      {(role === "staff" || role === "team_lead" || role === "finance" || role === "secretary") && (
        <StaffDashboard />
      )}
    </AppLayout>
  );
}
