import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { LeavePage } from "@/features/leave/LeavePage";

export const Route = createFileRoute("/_authenticated/leave")({ component: LeaveRoute });

function LeaveRoute() {
  return (<AppLayout><LeavePage /></AppLayout>);
}
