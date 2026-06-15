import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { Users, ClipboardCheck, CalendarDays, TrendingUp } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getLeadershipStats } from "@/lib/dashboard.functions";
import { KpiCard } from "@/components/KpiCard";
import { useAuth } from "@/hooks/use-auth";
import { useGreeting } from "@/hooks/use-greeting";

const PIE_COLORS = [
  "var(--color-status-present)",
  "var(--color-status-incomplete)",
  "var(--color-status-absent)",
  "var(--color-status-leave)",
];

export function ExecHRDashboard() {
  const { profile } = useAuth();
  const greeting = useGreeting(profile?.full_name);
  const fetchStats = useServerFn(getLeadershipStats);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "leadership"],
    queryFn: () => fetchStats(),
  });

  const s = data;
  const hasAttendance = (s?.attendanceByDept.length ?? 0) > 0;
  const hasDistribution = (s?.statusDistribution.reduce((a, b) => a + b.value, 0) ?? 0) > 0;

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <p className="text-xs text-primary font-medium uppercase tracking-wider">Leadership</p>
        <h1 className="text-2xl md:text-3xl font-bold text-secondary">{greeting}</h1>
        <p className="text-sm text-muted-foreground mt-1">Company-wide attendance, leave, and engagement metrics.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <KpiCard icon={Users} label="Headcount" value={s?.headcount ?? 0} loading={isLoading} />
        <KpiCard icon={ClipboardCheck} label="Attendance Rate" value={`${s?.attendanceRate ?? 0}%`} loading={isLoading} accent />
        <KpiCard icon={CalendarDays} label="Pending Leave" value={s?.pendingLeave ?? 0} loading={isLoading} />
        <KpiCard icon={TrendingUp} label="Task Completion" value={`${s?.taskCompletion ?? 0}%`} loading={isLoading} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Department Attendance Rate</CardTitle>
            <CardDescription>Current month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {!hasAttendance ? (
                <Empty label="No attendance recorded this month" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={s?.attendanceByDept ?? []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="rate" fill="var(--color-primary)" radius={[6, 6, 0, 0]} name="Attendance %" />
                    <Bar dataKey="late" fill="var(--color-secondary)" radius={[6, 6, 0, 0]} name="Late arrivals" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status Distribution</CardTitle>
            <CardDescription>All staff this month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {!hasDistribution ? (
                <Empty label="No data yet" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={s?.statusDistribution ?? []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80}>
                      {(s?.statusDistribution ?? []).map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return <div className="h-full flex items-center justify-center text-sm text-muted-foreground">{label}</div>;
}
