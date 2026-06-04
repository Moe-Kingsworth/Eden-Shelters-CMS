import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { StaffDashboard } from "@/features/dashboards/StaffDashboard";

export const Route = createFileRoute("/_authenticated/my-dashboard")({
  head: () => ({ meta: [{ title: "My Dashboard — EdenCore" }] }),
  component: () => (<AppLayout><StaffDashboard /></AppLayout>),
});
