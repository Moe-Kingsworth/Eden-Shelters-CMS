import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/lib/session";
import { buildMonthAttendance, TASKS, type AttendanceEntry } from "@/lib/mockData";
import { useMemo } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { CalendarDays, CheckCircle2, AlertCircle, Clock } from "lucide-react";

function seedFrom(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

export function StaffDashboard() {
  const [s] = useSession();
  const entries = useMemo(() => buildMonthAttendance(seedFrom(s.userId)), [s.userId]);

  const present = entries.filter((e) => e.status === "present").length;
  const incomplete = entries.filter((e) => e.status === "incomplete").length;
  const absent = entries.filter((e) => e.status === "absent").length;
  const late = entries.filter((e) => e.clockIn && e.clockIn >= "08:15").length;
  const pct = entries.length ? Math.round((present / entries.length) * 100) : 0;

  const myTasks = TASKS.filter((t) => t.assignee === s.userId);

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <p className="text-sm text-primary font-medium uppercase tracking-wider">My Dashboard</p>
        <h1 className="text-2xl md:text-3xl font-bold text-secondary">Hello, {s.name.split(" ")[0]}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your attendance, tasks, and leave balance for this month.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Kpi icon={CheckCircle2} label="Present" value={present} />
        <Kpi icon={Clock} label="Incomplete" value={incomplete} />
        <Kpi icon={AlertCircle} label="Absent" value={absent} />
        <Kpi icon={Clock} label="Late Arrivals" value={late} />
        <Kpi icon={CalendarDays} label="Attendance %" value={`${pct}%`} accent />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Attendance Calendar</CardTitle>
            <CardDescription>This month — colour coded by status</CardDescription>
          </CardHeader>
          <CardContent>
            <Calendar entries={entries} />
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
              <span className="text-3xl font-bold text-secondary">14</span>
              <span className="text-sm text-muted-foreground">of 21 days</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-primary" style={{ width: "66%" }} />
            </div>
            <div className="pt-4 text-sm">
              <div className="flex justify-between"><span>Annual</span><span className="font-medium">14 left</span></div>
              <div className="flex justify-between"><span>Sick</span><span className="font-medium">7 left</span></div>
              <div className="flex justify-between"><span>Compassionate</span><span className="font-medium">3 left</span></div>
            </div>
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
            {myTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No tasks assigned. Enjoy the calm.</p>
            ) : (
              <ul className="space-y-3">
                {myTasks.map((t) => (
                  <li key={t.id} className="flex items-start justify-between border-b border-border pb-3 last:border-0">
                    <div>
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-muted-foreground mt-1">Due {t.due} · {t.priority} priority</div>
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
            <CardDescription>May 2026 · view only</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <Row label="Gross" value="₦ 480,000" />
              <Row label="Attendance ratio" value="96%" />
              <Row label="Lateness deduction" value="-₦ 4,200" />
              <Row label="Bonuses" value="+₦ 15,000" />
              <div className="pt-2 mt-2 border-t border-border">
                <Row label="Net pay" value="₦ 490,800" strong />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={strong ? "font-bold text-secondary" : "font-medium"}>{value}</span>
    </div>
  );
}

function Kpi({
  icon: Icon, label, value, accent,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: number | string; accent?: boolean }) {
  return (
    <Card className={accent ? "border-primary" : undefined}>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={`h-9 w-9 rounded-full flex items-center justify-center ${accent ? "bg-primary text-primary-foreground" : "bg-muted text-secondary"}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
            <p className="text-xl font-bold text-secondary">{value}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const STATUS_COLOR: Record<AttendanceEntry["status"], string> = {
  present: "bg-[color:var(--color-status-present)]",
  incomplete: "bg-[color:var(--color-status-incomplete)]",
  absent: "bg-[color:var(--color-status-absent)]",
  leave: "bg-[color:var(--color-status-leave)]",
  sick: "bg-[color:var(--color-status-sick)]",
};

function Calendar({ entries }: { entries: AttendanceEntry[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const cells: ({ day: number; entry?: AttendanceEntry } | null)[] = [];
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
          const cls = c.entry ? STATUS_COLOR[c.entry.status] : "bg-muted/40";
          return (
            <div
              key={i}
              title={c.entry ? `${c.entry.date} — ${c.entry.status}` : ""}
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
  const items: { label: string; cls: string }[] = [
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
