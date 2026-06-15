import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getStaffDashboardStats } from "@/lib/dashboard.functions";
import { KpiCard } from "@/components/KpiCard";
import { useAuth } from "@/hooks/use-auth";
import { useGreeting } from "@/hooks/use-greeting";

const STATUS_COLOR: Record<string, string> = {
  present: "bg-[color:var(--color-status-present)]",
  incomplete: "bg-[color:var(--color-status-incomplete)]",
  absent: "bg-[color:var(--color-status-absent)]",
  leave: "bg-[color:var(--color-status-leave)]",
  sick: "bg-[color:var(--color-status-sick)]",
  holiday: "bg-muted",
};

export function StaffDashboard() {
  const { profile } = useAuth();
  const greeting = useGreeting(profile?.full_name);
  const fetchStats = useServerFn(getStaffDashboardStats);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "staff"],
    queryFn: () => fetchStats(),
  });

  const s = data;

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <p className="text-xs text-primary font-medium uppercase tracking-wider">My Dashboard</p>
        <h1 className="text-2xl md:text-3xl font-bold text-secondary">{greeting}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your attendance, tasks, and leave balance for this month.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
        <KpiCard icon={CheckCircle2} label="Present" value={s?.present ?? 0} loading={isLoading} />
        <KpiCard icon={Clock} label="Incomplete" value={s?.incomplete ?? 0} loading={isLoading} />
        <KpiCard icon={AlertCircle} label="Absent" value={s?.absent ?? 0} loading={isLoading} />
        <KpiCard icon={Clock} label="Late" value={s?.late ?? 0} loading={isLoading} />
        <KpiCard icon={CalendarDays} label="Attendance" value={`${s?.attendancePct ?? 0}%`} loading={isLoading} accent />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Attendance Calendar</CardTitle>
            <CardDescription>This month — colour coded by status</CardDescription>
          </CardHeader>
          <CardContent>
            <Calendar entries={s?.monthEntries ?? []} />
            <Legend />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Leave Balance</CardTitle>
            <CardDescription>Annual allocation</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between items-end">
              <span className="text-3xl font-bold text-secondary">21</span>
              <span className="text-sm text-muted-foreground">of 21 days</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-primary" style={{ width: "100%" }} />
            </div>
            <p className="text-xs text-muted-foreground pt-2">
              Balances will sync once leave is approved this year.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>My Tasks</CardTitle>
            <CardDescription>Assigned to you</CardDescription>
          </CardHeader>
          <CardContent>
            {(s?.myPendingTasks.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No open tasks. Enjoy the calm.
              </p>
            ) : (
              <ul className="space-y-3">
                {(s?.myPendingTasks ?? []).map((t) => (
                  <li key={t.id} className="flex items-start justify-between border-b border-border pb-3 last:border-0">
                    <div>
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {t.due_date ? `Due ${t.due_date}` : "No due date"} · {t.priority} priority
                      </div>
                    </div>
                    <Badge variant={t.status === "Overdue" ? "destructive" : "secondary"}>{t.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest Payslip</CardTitle>
            <CardDescription>Coming soon — payroll module</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground py-6 text-center">
              Payslips will appear here once payroll runs are issued.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Calendar({ entries }: { entries: { date: string; status: string }[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const cells: ({ day: number; entry?: { status: string } } | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, entry: byDate.get(iso) });
  }
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-xs text-muted-foreground mb-2">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="text-center">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c, i) => {
          if (!c) return <div key={i} className="aspect-square" />;
          const cls = c.entry ? STATUS_COLOR[c.entry.status] ?? "bg-muted/40" : "bg-muted/40";
          return (
            <div
              key={i}
              title={c.entry ? `${c.entry.status}` : ""}
              className={`aspect-square rounded-md ${cls} flex items-center justify-center text-xs font-medium text-white/95`}
            >
              {c.day}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Legend() {
  const items = [
    { label: "Complete", cls: "bg-[color:var(--color-status-present)]" },
    { label: "Incomplete", cls: "bg-[color:var(--color-status-incomplete)]" },
    { label: "Absent", cls: "bg-[color:var(--color-status-absent)]" },
    { label: "Leave", cls: "bg-[color:var(--color-status-leave)]" },
    { label: "Sick", cls: "bg-[color:var(--color-status-sick)]" },
  ];
  return (
    <div className="flex flex-wrap gap-3 pt-4 text-xs">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-1.5">
          <span className={`h-3 w-3 rounded ${i.cls}`} />
          <span className="text-muted-foreground">{i.label}</span>
        </div>
      ))}
    </div>
  );
}
