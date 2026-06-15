import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, ShieldCheck, AlertTriangle, ClipboardCheck, ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSuperAdminStats } from "@/lib/dashboard.functions";
import { KpiCard } from "@/components/KpiCard";
import { useAuth } from "@/hooks/use-auth";
import { useGreeting } from "@/hooks/use-greeting";

export function SuperAdminDashboard() {
  const { profile } = useAuth();
  const greeting = useGreeting(profile?.full_name);
  const fetchStats = useServerFn(getSuperAdminStats);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "super-admin"],
    queryFn: () => fetchStats(),
  });

  const s = data;

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-xs text-primary font-medium uppercase tracking-wider">Super Admin</p>
          <h1 className="text-2xl md:text-3xl font-bold text-secondary">{greeting}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Full system control. Every action below is audited.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/audit">Audit Log</Link></Button>
          <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90">
            <Link to="/users">Manage Users</Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <KpiCard icon={Users} label="Total Staff" value={s?.totalStaff ?? 0} sub={`${s?.activeStaff ?? 0} active`} loading={isLoading} />
        <KpiCard icon={ShieldCheck} label="Active" value={s?.activeStaff ?? 0} sub="With access" loading={isLoading} />
        <KpiCard icon={AlertTriangle} label="Suspended" value={s?.suspended ?? 0} sub="Records preserved" loading={isLoading} />
        <KpiCard icon={ClipboardCheck} label="Attendance (mo)" value={`${s?.attendanceRate ?? 0}%`} sub="Company-wide" loading={isLoading} accent />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Headcount by Department</CardTitle>
            <CardDescription>Snapshot across all departments</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {(s?.headcountByDept.length ?? 0) === 0 ? (
                <EmptyChart label="No staff records yet" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={s?.headcountByDept ?? []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                    <Tooltip cursor={{ fill: "var(--color-muted)" }} />
                    <Bar dataKey="count" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Pending Approvals</CardTitle>
              <CardDescription>Leave requests</CardDescription>
            </div>
            <Link to="/leave" className="text-primary text-sm flex items-center gap-1">
              Open <ArrowUpRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-3xl font-bold text-secondary">{s?.pendingLeave ?? 0}</div>
            <p className="text-sm text-muted-foreground">Pending leave requests across the company.</p>
            <ul className="space-y-2 mt-2 text-sm">
              {(s?.pendingLeaveSample ?? []).map((l) => (
                <li key={l.id} className="flex justify-between border-b border-border pb-1.5 last:border-0">
                  <span className="font-medium">{l.staffName}</span>
                  <span className="text-muted-foreground capitalize">{l.leave_type} · {l.days}d</span>
                </li>
              ))}
              {(s?.pendingLeaveSample.length ?? 0) === 0 && !isLoading && (
                <li className="text-muted-foreground text-sm py-2">No pending requests.</li>
              )}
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
          {(s?.recentActivity.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {(s?.recentActivity ?? []).slice(0, 5).map((e) => (
                <li key={e.id} className="py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-1">
                  <div>
                    <div className="text-sm font-medium">{e.action} {e.target && <span className="text-muted-foreground font-normal">— {e.target}</span>}</div>
                    <div className="text-xs text-muted-foreground">By {e.actorName ?? "System"}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}</div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
      {label}
    </div>
  );
}
