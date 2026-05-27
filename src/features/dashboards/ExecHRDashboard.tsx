import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { STAFF, LEAVE_REQUESTS } from "@/lib/mockData";
import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { Users, ClipboardCheck, CalendarDays, TrendingUp } from "lucide-react";

const PIE_COLORS = ["var(--color-status-present)", "var(--color-status-incomplete)", "var(--color-status-absent)", "var(--color-status-leave)"];

export function ExecHRDashboard() {
  const attendanceByDept = useMemo(() => {
    const depts = Array.from(new Set(STAFF.map((s) => s.department)));
    return depts.map((d, i) => ({
      department: d,
      rate: 78 + ((i * 7) % 18),
      late: 4 + ((i * 3) % 9),
    }));
  }, []);

  const distribution = [
    { name: "Present", value: 76 },
    { name: "Incomplete", value: 9 },
    { name: "Absent", value: 5 },
    { name: "Leave", value: 10 },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <p className="text-sm text-primary font-medium uppercase tracking-wider">Leadership</p>
        <h1 className="text-2xl md:text-3xl font-bold text-secondary">Company Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Company-wide attendance, leave, and engagement metrics.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Users} label="Headcount" value={STAFF.length} />
        <Kpi icon={ClipboardCheck} label="Attendance Rate" value="87%" />
        <Kpi icon={CalendarDays} label="Pending Leave" value={LEAVE_REQUESTS.filter((l) => l.status === "Pending").length} />
        <Kpi icon={TrendingUp} label="Task Completion" value="74%" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Department Attendance Rate</CardTitle>
            <CardDescription>Current month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={attendanceByDept}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="rate" fill="var(--color-primary)" radius={[6, 6, 0, 0]} name="Attendance %" />
                  <Bar dataKey="late" fill="var(--color-secondary)" radius={[6, 6, 0, 0]} name="Late arrivals" />
                </BarChart>
              </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={distribution} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80}>
                    {distribution.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Kpi({
  icon: Icon, label, value,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: number | string }) {
  return (
    <Card>
      <CardContent className="p-5 flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
          <p className="text-2xl font-bold text-secondary mt-1">{value}</p>
        </div>
        <div className="h-10 w-10 rounded-full bg-primary/15 flex items-center justify-center">
          <Icon className="h-5 w-5 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}
