import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { AuditLogPage } from "@/features/audit/AuditLogPage";

export const Route = createFileRoute("/_authenticated/audit")({ component: AuditRoute });

function AuditRoute() {
  return (<AppLayout><AuditLogPage /></AppLayout>);
}
