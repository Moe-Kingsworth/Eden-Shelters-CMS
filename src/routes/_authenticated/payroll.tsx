import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { PayrollPage } from "@/features/payroll/PayrollPage";

export const Route = createFileRoute("/_authenticated/payroll")({
  head: () => ({ meta: [{ title: "Payroll — Eden Shelters Staff Portal" }] }),
  component: PayrollRoute,
});

function PayrollRoute() {
  return (<AppLayout><PayrollPage /></AppLayout>);
}
