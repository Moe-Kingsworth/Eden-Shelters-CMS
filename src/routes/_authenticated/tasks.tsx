import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { TasksPage } from "@/features/tasks/TasksPage";

export const Route = createFileRoute("/_authenticated/tasks")({ component: TasksRoute });

function TasksRoute() {
  return (<AppLayout><TasksPage /></AppLayout>);
}
