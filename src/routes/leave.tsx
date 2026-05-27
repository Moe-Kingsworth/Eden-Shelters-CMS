import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { LeavePage } from "@/features/leave/LeavePage";

export const Route = createFileRoute("/leave")({ component: () => <AppLayout><LeavePage /></AppLayout> });
