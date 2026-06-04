import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { AttendancePage } from "@/features/attendance/AttendancePage";

export const Route = createFileRoute("/_authenticated/attendance")({ component: AttendanceRoute });

function AttendanceRoute() {
  return (<AppLayout><AttendancePage /></AppLayout>);
}
