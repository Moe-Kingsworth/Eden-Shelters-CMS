import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { STAFF, AUDIT_LOG, LEAVE_REQUESTS, buildMonthAttendance } from "@/lib/mockData";
import { ROLE_LABELS } from "@/lib/roles";
import { Users, ShieldCheck, AlertTriangle, ClipboardCheck, ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

export function SuperAdminDashboard() {
  const totalStaff = STAFF.length;
  const activeStaff = STAFF.filter((s) => s.active).length;
  const suspended = totalStaff - activeStaff;
  const pendingLeave = LEAVE_REQUESTS.filter((l) => l.status === "Pending").length;

  const deptData = useMemo(() => {
    const map = new Map<string, number>();
    STAFF.forEach((s) => map.set(s.department, (map.get(s.department) || 0) + 1));
    return Array.from(map.entries()).map(([department, count]) => ({ department, count }));
  }, []);

  const sample = buildMonthAttendance(3);
  const attendanceRate = Math.round(
    (sample.filter((d) => d.status === "present").length / Math.max(sample.length, 1)) * 100,
  );

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-sm text-primary font-medium uppercase tracking-wider">Super Admin</p>
          <h1 className="text-2xl md:text-3xl font-bold text-secondary">Command Centre</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Full system control. Every action below is audited.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/audit">View Audit Log</Link></Button>
          <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90">
            <Link to="/users">Manage Users</Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Users} label="Total Staff" value={totalStaff} sub={`${activeStaff} active`} />
        <Kpi icon={ShieldCheck} label="Active Accounts" value={activeStaff} sub="With access" />
        <Kpi icon={AlertTriangle} label="Suspended" value={suspended} sub="Records preserved" />
        <Kpi icon={ClipboardCheck} label="Attendance (mo)" value={`${attendanceRate}%`} sub="Sample staff" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Headcount by Department</CardTitle>
            <CardDescription>Snapshot across all departments</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip cursor={{ fill: "var(--color-muted)" }} />
                  <Bar dataKey="count" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Pending Approvals</CardTitle>
              <CardDescription>Leave & finance requests</CardDescription>
            </div>
            <Link to="/leave" className="text-primary text-sm flex items-center gap-1">
              Open <ArrowUpRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-3xl font-bold text-secondary">{pendingLeave}</div>
            <p className="text-sm text-muted-foreground">Pending leave requests across the company.</p>
            <ul className="space-y-2 mt-2 text-sm">
              {LEAVE_REQUESTS.filter((l) => l.status === "Pending").slice(0, 3).map((l) => (
                <li key={l.id} className="flex justify-between border-b border-border pb-1.5 last:border-0">
                  <span className="font-medium">{l.staffName}</span>
                  <span className="text-muted-foreground">{l.type} · {l.days}d</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>System-wide action log</CardDescription>
          </div>
          <Button variant="ghost" asChild><Link to="/audit">See all</Link></Button>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {AUDIT_LOG.slice(0, 5).map((e) => (
              <li key={e.id} className="py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-1">
                <div>
                  <div className="text-sm font-medium">{e.action} <span className="text-muted-foreground font-normal">— {e.target}</span></div>
                  <div className="text-xs text-muted-foreground">By {e.actor} · {ROLE_LABELS[e.actorRole]}</div>
                </div>
                <div className="text-xs text-muted-foreground">{new Date(e.timestamp).toLocaleString()}</div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({
  icon: Icon, label, value, sub,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: number | string; sub?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
            <p className="text-2xl font-bold text-secondary mt-1">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className="h-10 w-10 rounded-full bg-primary/15 flex items-center justify-center">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
