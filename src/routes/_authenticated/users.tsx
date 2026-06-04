import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { UserManagement } from "@/features/users/UserManagement";

export const Route = createFileRoute("/_authenticated/users")({ component: UsersRoute });

function UsersRoute() {
  return (<AppLayout><UserManagement /></AppLayout>);
}
