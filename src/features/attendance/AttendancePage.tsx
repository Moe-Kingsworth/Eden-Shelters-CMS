import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { AttendanceCalendar } from "@/components/AttendanceCalendar";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Search, LogIn, LogOut, Lock } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getTodayRoster,
  clockIn as clockInFn,
  clockOut as clockOutFn,
  getUserMonthAttendance,
} from "@/lib/attendance.functions";

function classify(clockIn: string | null): "On time" | "Late" | "Half-day" | "—" {
  if (!clockIn) return "—";
  const d = new Date(clockIn);
  const mins = d.getHours() * 60 + d.getMinutes();
  if (mins < 8 * 60 + 15) return "On time";
  if (mins < 11 * 60) return "Late";
  return "Half-day";
}

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function AttendancePage() {
  const { can, profile } = useAuth();
  const canClock = can("attendance.clock_users");
  const canViewAll = can(["attendance.view_all", "attendance.manage"]);
  const qc = useQueryClient();

  const fetchRoster = useServerFn(getTodayRoster);
  const fetchMonth = useServerFn(getUserMonthAttendance);
  const doClockIn = useServerFn(clockInFn);
  const doClockOut = useServerFn(clockOutFn);

  const showRoster = canClock || canViewAll;

  const rosterQ = useQuery({
    queryKey: ["attendance", "roster"],
    queryFn: () => fetchRoster(),
    enabled: showRoster,
  });

  const now = new Date();
  const [calCursor, setCalCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const myMonth = useQuery({
    queryKey: ["attendance", "mine", calCursor.year, calCursor.month],
    queryFn: () =>
      fetchMonth({ data: { year: calCursor.year, month: calCursor.month, userId: profile?.id } }),
    enabled: !!profile?.id,
  });

  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const rows = rosterQ.data ?? [];
    const s = q.toLowerCase().trim();
    if (!s) return rows;
    return rows.filter((r) => [r.name, r.department].some((f) => f?.toLowerCase().includes(s)));
  }, [rosterQ.data, q]);

  const inMut = useMutation({
    mutationFn: (userId: string) => doClockIn({ data: { userId } }),
    onSuccess: () => {
      toast.success("Clock-in recorded");
      qc.invalidateQueries({ queryKey: ["attendance"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Failed to clock in"),
  });
  const outMut = useMutation({
    mutationFn: (userId: string) => doClockOut({ data: { userId } }),
    onSuccess: () => {
      toast.success("Clock-out recorded");
      qc.invalidateQueries({ queryKey: ["attendance"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Failed to clock out"),
  });

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-7xl mx-auto">
      <div className="space-y-2">
        <p className="text-xs text-primary font-medium uppercase tracking-wider">Attendance</p>
        <h1 className="text-xl md:text-3xl font-bold text-secondary">
          {showRoster ? "Daily Attendance" : "My Attendance"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {canClock
            ? "Timestamps are recorded automatically. Manual entry is not allowed."
            : "View your attendance history below."}
        </p>
      </div>

      <Tabs defaultValue={showRoster ? "roster" : "calendar"}>
        <TabsList>
          {showRoster && <TabsTrigger value="roster">Today</TabsTrigger>}
          <TabsTrigger value="calendar">My Calendar</TabsTrigger>
        </TabsList>

        {showRoster && (
          <TabsContent value="roster" className="mt-4">
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <CardTitle className="text-base md:text-lg">
                    Staff Roster — {new Date().toLocaleDateString()}
                  </CardTitle>
                  <div className="relative w-full md:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Quick search…"
                      className="pl-9 min-h-11"
                    />
                  </div>
                </div>
                <CardDescription>
                  {rosterQ.isLoading ? "Loading…" : `${filtered.length} staff`}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0 md:p-6 md:pt-0">
                {rosterQ.isLoading ? (
                  <div className="space-y-2 p-4">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-14 w-full" />
                    ))}
                  </div>
                ) : filtered.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">No staff match.</p>
                ) : (
                  <>
                    {/* Mobile cards */}
                    <div className="md:hidden divide-y divide-border">
                      {filtered.map((r) => (
                        <div key={r.user_id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium truncate">{r.name}</div>
                              <div className="text-xs text-muted-foreground truncate">{r.department}</div>
                            </div>
                            <StatusBadge status={r.status as any} />
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="rounded-md bg-muted/40 px-3 py-2">
                              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">In</div>
                              <div className="font-mono">{fmtTime(r.clock_in_at)}</div>
                              {r.clock_in_at && (
                                <div className="text-[10px] text-muted-foreground">{classify(r.clock_in_at)}</div>
                              )}
                            </div>
                            <div className="rounded-md bg-muted/40 px-3 py-2">
                              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Out</div>
                              <div className="font-mono">{fmtTime(r.clock_out_at)}</div>
                            </div>
                          </div>
                          {canClock && (
                            <div className="flex gap-2">
                              <Button
                                size="sm" variant="outline" className="flex-1 min-h-11"
                                disabled={!!r.clock_in_at || inMut.isPending}
                                onClick={() => inMut.mutate(r.user_id)}
                              >
                                <LogIn className="h-4 w-4 mr-1.5" /> Clock In
                              </Button>
                              <Button
                                size="sm" className="flex-1 min-h-11 bg-secondary text-secondary-foreground hover:bg-secondary/90"
                                disabled={!r.clock_in_at || !!r.clock_out_at || outMut.isPending}
                                onClick={() => outMut.mutate(r.user_id)}
                              >
                                <LogOut className="h-4 w-4 mr-1.5" /> Clock Out
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Department</TableHead>
                            <TableHead>Clock In</TableHead>
                            <TableHead>Clock Out</TableHead>
                            <TableHead>Status</TableHead>
                            {canClock && <TableHead className="text-right">Action</TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((r) => (
                            <TableRow key={r.user_id}>
                              <TableCell className="font-medium">{r.name}</TableCell>
                              <TableCell>{r.department}</TableCell>
                              <TableCell>
                                {r.clock_in_at ? (
                                  <span className="font-mono">
                                    {fmtTime(r.clock_in_at)}
                                    <span className="ml-2 text-xs text-muted-foreground">({classify(r.clock_in_at)})</span>
                                  </span>
                                ) : <span className="text-muted-foreground">—</span>}
                              </TableCell>
                              <TableCell>
                                {r.clock_out_at ? (
                                  <span className="font-mono">{fmtTime(r.clock_out_at)}</span>
                                ) : <span className="text-muted-foreground">—</span>}
                              </TableCell>
                              <TableCell><StatusBadge status={r.status as any} /></TableCell>
                              {canClock && (
                                <TableCell className="text-right space-x-2">
                                  <Button size="sm" variant="outline"
                                    disabled={!!r.clock_in_at || inMut.isPending}
                                    onClick={() => inMut.mutate(r.user_id)}>
                                    <LogIn className="h-3.5 w-3.5 mr-1.5" /> In
                                  </Button>
                                  <Button size="sm"
                                    className="bg-secondary text-secondary-foreground hover:bg-secondary/90"
                                    disabled={!r.clock_in_at || !!r.clock_out_at || outMut.isPending}
                                    onClick={() => outMut.mutate(r.user_id)}>
                                    <LogOut className="h-3.5 w-3.5 mr-1.5" /> Out
                                  </Button>
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="calendar" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">My Attendance Calendar</CardTitle>
              <CardDescription>Click any date for details</CardDescription>
            </CardHeader>
            <CardContent>
              <AttendanceCalendar
                attendance={myMonth.data?.attendance ?? []}
                leaves={myMonth.data?.leaves ?? []}
                year={calCursor.year}
                month={calCursor.month}
                onMonthChange={(y, m) => setCalCursor({ year: y, month: m })}
                loading={myMonth.isLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {!showRoster && (
        <Card><CardContent className="p-4 flex items-center gap-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> Only your own record is shown. Roster view requires additional permissions.
        </CardContent></Card>
      )}
    </div>
  );
}
