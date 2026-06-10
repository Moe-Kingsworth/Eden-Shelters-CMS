import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Wallet, Lock, Play, Check, Download, FileText } from "lucide-react";

type RunStatus = "Draft" | "Processing" | "Approved" | "Paid";
type Run = {
  id: string;
  period: string;
  headcount: number;
  gross: number;
  net: number;
  status: RunStatus;
};
type Payslip = { id: string; period: string; gross: number; net: number; paye: number; pension: number };

const RUNS: Run[] = [
  { id: "pr-2026-06", period: "June 2026", headcount: 24, gross: 18_400_000, net: 14_720_000, status: "Draft" },
  { id: "pr-2026-05", period: "May 2026", headcount: 23, gross: 17_650_000, net: 14_120_000, status: "Paid" },
  { id: "pr-2026-04", period: "April 2026", headcount: 23, gross: 17_650_000, net: 14_120_000, status: "Paid" },
];

const MY_PAYSLIPS: Payslip[] = [
  { id: "ps-2026-05", period: "May 2026", gross: 650_000, net: 520_000, paye: 78_000, pension: 52_000 },
  { id: "ps-2026-04", period: "April 2026", gross: 650_000, net: 520_000, paye: 78_000, pension: 52_000 },
  { id: "ps-2026-03", period: "March 2026", gross: 650_000, net: 520_000, paye: 78_000, pension: 52_000 },
];

const STATUS_STYLES: Record<RunStatus, string> = {
  Draft: "bg-muted text-secondary border-border",
  Processing: "bg-[color:var(--color-status-incomplete)]/15 text-[color:var(--color-status-incomplete)] border-[color:var(--color-status-incomplete)]/30",
  Approved: "bg-primary/15 text-primary border-primary/30",
  Paid: "bg-[color:var(--color-status-present)]/15 text-[color:var(--color-status-present)] border-[color:var(--color-status-present)]/30",
};

const NGN = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

export function PayrollPage() {
  const { can } = useAuth();
  const canProcess = can("payroll.process");
  const canApprove = can("payroll.approve");
  const canExport = can("payroll.export");
  const canViewAll = can(["payroll.view_all", "payroll.process", "payroll.approve"]);
  const canViewOwn = can("payroll.view_own");

  const [runs, setRuns] = useState<Run[]>(RUNS);
  const ytd = useMemo(() => MY_PAYSLIPS.reduce((s, p) => s + p.net, 0), []);
  const advance = (id: string, status: RunStatus) => {
    setRuns((c) => c.map((r) => (r.id === id ? { ...r, status } : r)));
    toast.success(`Run ${status.toLowerCase()}`);
  };

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-6xl mx-auto">
      <div className="space-y-2">
        <p className="text-xs text-primary font-medium uppercase tracking-wider">Payroll</p>
        <h1 className="text-xl md:text-3xl font-bold text-secondary">Payroll</h1>
        <p className="text-sm text-muted-foreground">
          {canViewAll ? "Process runs, approve payroll, and view reports." : "View your payslips and deductions."}
        </p>
      </div>

      <Tabs defaultValue={canViewAll ? "runs" : "me"}>
        <TabsList className="w-full grid grid-cols-2 md:inline-flex md:w-auto">
          {canViewOwn && <TabsTrigger value="me">My Payroll</TabsTrigger>}
          {canViewAll && <TabsTrigger value="runs">Runs</TabsTrigger>}
        </TabsList>

        {canViewOwn && (
          <TabsContent value="me" className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Card><CardContent className="p-3 md:p-4">
                <p className="text-[10px] md:text-xs uppercase tracking-wider text-muted-foreground">Net YTD</p>
                <p className="text-lg md:text-2xl font-bold text-secondary">{NGN.format(ytd)}</p>
              </CardContent></Card>
              <Card><CardContent className="p-3 md:p-4">
                <p className="text-[10px] md:text-xs uppercase tracking-wider text-muted-foreground">Last payslip</p>
                <p className="text-lg md:text-2xl font-bold text-secondary">{NGN.format(MY_PAYSLIPS[0].net)}</p>
                <p className="text-xs text-muted-foreground">{MY_PAYSLIPS[0].period}</p>
              </CardContent></Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base md:text-lg">Payslip history</CardTitle>
                <CardDescription>Tap a payslip to download</CardDescription>
              </CardHeader>
              <CardContent className="p-0 md:p-6 md:pt-0">
                <div className="divide-y divide-border">
                  {MY_PAYSLIPS.map((p) => (
                    <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium">{p.period}</div>
                        <div className="text-xs text-muted-foreground">
                          Gross {NGN.format(p.gross)} · PAYE {NGN.format(p.paye)} · Pension {NGN.format(p.pension)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold tabular-nums">{NGN.format(p.net)}</div>
                        <Button variant="ghost" size="sm" className="h-9 mt-1" onClick={() => toast.success("Download coming soon")}>
                          <FileText className="h-3.5 w-3.5 mr-1" /> View
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {canViewAll && (
          <TabsContent value="runs" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
                <div>
                  <CardTitle className="text-base md:text-lg">Payroll Runs</CardTitle>
                  <CardDescription>{runs.length} period(s)</CardDescription>
                </div>
                {canExport && (
                  <Button variant="outline" size="sm" className="min-h-11" onClick={() => toast.success("Export queued")}>
                    <Download className="h-4 w-4 mr-1" /> Export
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0 md:p-6 md:pt-0">
                <div className="divide-y divide-border">
                  {runs.map((r) => (
                    <div key={r.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium flex items-center gap-2">
                            <Wallet className="h-4 w-4 text-primary" /> {r.period}
                          </div>
                          <div className="text-xs text-muted-foreground">{r.headcount} employees</div>
                        </div>
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[r.status]}`}>{r.status}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-md bg-muted/40 px-3 py-2">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Gross</div>
                          <div className="font-semibold tabular-nums">{NGN.format(r.gross)}</div>
                        </div>
                        <div className="rounded-md bg-muted/40 px-3 py-2">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Net</div>
                          <div className="font-semibold tabular-nums">{NGN.format(r.net)}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {r.status === "Draft" && canProcess && (
                          <Button size="sm" className="flex-1 min-h-11" onClick={() => advance(r.id, "Processing")}>
                            <Play className="h-4 w-4 mr-1" /> Process
                          </Button>
                        )}
                        {r.status === "Processing" && canApprove && (
                          <Button size="sm" className="flex-1 min-h-11 bg-primary text-primary-foreground hover:bg-primary/90"
                            onClick={() => advance(r.id, "Approved")}>
                            <Check className="h-4 w-4 mr-1" /> Approve
                          </Button>
                        )}
                        {r.status === "Approved" && canProcess && (
                          <Button size="sm" className="flex-1 min-h-11 bg-secondary text-secondary-foreground hover:bg-secondary/90"
                            onClick={() => advance(r.id, "Paid")}>
                            Mark paid
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {!canViewOwn && !canViewAll && (
        <Card><CardContent className="p-4 flex items-center gap-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> You don't have permission to view payroll.
        </CardContent></Card>
      )}
    </div>
  );
}
