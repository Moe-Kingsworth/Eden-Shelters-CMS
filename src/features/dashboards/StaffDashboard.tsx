import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CalendarCheck2,
  CalendarX2,
  CalendarClock,
  Plane,
  ListChecks,
  Hourglass,
  TrendingUp,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getStaffDashboardStats } from "@/lib/dashboard.functions";
import { getUserMonthAttendance } from "@/lib/attendance.functions";
import { KpiCard } from "@/components/KpiCard";
import { AttendanceCalendar } from "@/components/AttendanceCalendar";
import { useAuth } from "@/hooks/use-auth";
import { useGreeting } from "@/hooks/use-greeting";

export function StaffDashboard() {
  const { profile } = useAuth();
  const greeting = useGreeting(profile?.full_name);

  const fetchStats = useServerFn(getStaffDashboardStats);
  const { data: stats, isLoading } = useQuery({
    queryKey: ["dashboard", "staff"],
    queryFn: () => fetchStats(),
  });

  const now = new Date();
  const [calCursor, setCalCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const fetchMonth = useServerFn(getUserMonthAttendance);
  const { data: monthData, isLoading: monthLoading } = useQuery({
    queryKey: ["dashboard", "staff", "month", calCursor.year, calCursor.month],
    queryFn: () => fetchMonth({ data: { year: calCursor.year, month: calCursor.month } }),
  });

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <p className="text-xs text-primary font-medium uppercase tracking-wider">My Dashboard</p>
        <h1 className="text-2xl md:text-3xl font-bold text-secondary">{greeting}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your attendance, tasks, and leave balance for this month.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3 md:gap-4">
        <KpiCard icon={TrendingUp} label="Attendance Rate" value={`${stats?.attendancePct ?? 0}%`} sub="This month" loading={isLoading} accent />
        <KpiCard icon={CalendarCheck2} label="Present Days" value={stats?.present ?? 0} sub="This month" loading={isLoading} />
        <KpiCard icon={CalendarX2} label="Absent Days" value={stats?.absent ?? 0} sub="This month" loading={isLoading} />
        <KpiCard icon={CalendarClock} label="Late Arrivals" value={stats?.late ?? 0} sub="This month" loading={isLoading} />
        <KpiCard icon={Plane} label="Leave Days" value={stats?.leaveDays ?? 0} sub="This month" loading={isLoading} />
        <KpiCard icon={ListChecks} label="Pending Tasks" value={stats?.pendingTasks ?? 0} loading={isLoading} />
        <KpiCard icon={Hourglass} label="Pending Requests" value={stats?.pendingRequests ?? 0} loading={isLoading} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Attendance Calendar</CardTitle>
            <CardDescription>Click any date to see clock-in details</CardDescription>
          </CardHeader>
          <CardContent>
            <AttendanceCalendar
              attendance={monthData?.attendance ?? []}
              leaves={monthData?.leaves ?? []}
              year={calCursor.year}
              month={calCursor.month}
              onMonthChange={(y, m) => setCalCursor({ year: y, month: m })}
              loading={monthLoading}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>My Tasks</CardTitle>
            <CardDescription>{stats?.pendingTasks ?? 0} open</CardDescription>
          </CardHeader>
          <CardContent>
            {(stats?.myPendingTasks.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No open tasks. Enjoy the calm.
              </p>
            ) : (
              <ul className="space-y-3">
                {(stats?.myPendingTasks ?? []).map((t) => (
                  <li key={t.id} className="flex items-start justify-between border-b border-border pb-3 last:border-0">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {t.due_date ? `Due ${t.due_date}` : "No due date"} · {t.priority}
                      </div>
                    </div>
                    <Badge variant={t.status === "Overdue" ? "destructive" : "secondary"}>{t.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
