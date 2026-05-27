import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { AuditLogPage } from "@/features/audit/AuditLogPage";

export const Route = createFileRoute("/audit")({ component: () => <AppLayout><AuditLogPage /></AppLayout> });
