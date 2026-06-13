import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { FinancePage } from "@/features/finance/FinancePage";

export const Route = createFileRoute("/_authenticated/finance")({
  head: () => ({ meta: [{ title: "Finance — Eden Shelters Staff Portal" }] }),
  component: FinanceRoute,
});

function FinanceRoute() {
  return (<AppLayout><FinancePage /></AppLayout>);
}
