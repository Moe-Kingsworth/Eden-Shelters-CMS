import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { UserManagement } from "@/features/users/UserManagement";

export const Route = createFileRoute("/users")({ component: () => <AppLayout><UserManagement /></AppLayout> });
