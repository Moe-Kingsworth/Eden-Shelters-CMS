import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { StaffDashboard } from "@/features/dashboards/StaffDashboard";

export const Route = createFileRoute("/_authenticated/my-dashboard")({
  head: () => ({ meta: [{ title: "My Dashboard — Eden Shelters Staff Portal" }] }),
  component: () => (<AppLayout><StaffDashboard /></AppLayout>),
});
