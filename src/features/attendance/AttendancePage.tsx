import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { STAFF } from "@/lib/mockData";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Search, LogIn, LogOut, Lock } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import type { AttendanceStatus } from "@/lib/mockData";

type Row = {
  id: string;
  name: string;
  department: string;
  clockIn?: string;
  clockOut?: string;
};

function statusFor(r: Row): AttendanceStatus {
  if (!r.clockIn) return "absent";
  if (!r.clockOut) return "incomplete";
  return "present";
}

function classify(clockIn: string): "On time" | "Late" | "Half-day" {
  const [h, m] = clockIn.split(":").map(Number);
  const mins = h * 60 + m;
  if (mins < 8 * 60 + 15) return "On time";
  if (mins < 11 * 60) return "Late";
  return "Half-day";
}

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function AttendancePage() {
  const { can, profile } = useAuth();
  const canClock = can("attendance.clock_users");
  const canViewAll = can(["attendance.view_all", "attendance.manage"]);

  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>(() =>
    STAFF.filter((s) => s.active).map((s) => ({
      id: s.id, name: s.name, department: s.department,
    })),
  );

  const scoped = useMemo(() => {
    if (canViewAll || canClock) return rows;
    // Staff view: only own row, keyed by full_name match (mock data fallback).
    const me = profile?.full_name?.toLowerCase();
    return rows.filter((r) => r.name.toLowerCase() === me) ;
  }, [rows, canViewAll, canClock, profile?.full_name]);

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return scoped;
    return scoped.filter((r) => [r.name, r.department].some((f) => f.toLowerCase().includes(s)));
  }, [scoped, q]);

  const clockIn = (id: string) => {
    if (!canClock) return;
    setRows((c) => c.map((r) => (r.id === id ? { ...r, clockIn: nowHHMM() } : r)));
    toast.success("Clock-in recorded");
  };
  const clockOut = (id: string) => {
    if (!canClock) return;
    setRows((c) =>
      c.map((r) => {
        if (r.id !== id) return r;
        if (!r.clockIn) { toast.error("Cannot clock out before clock in"); return r; }
        return { ...r, clockOut: nowHHMM() };
      }),
    );
    toast.success("Clock-out recorded");
  };

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-7xl mx-auto">
      <div className="space-y-2">
        <p className="text-xs text-primary font-medium uppercase tracking-wider">Attendance</p>
        <h1 className="text-xl md:text-3xl font-bold text-secondary">
          {canClock ? "Daily Attendance" : "Today's Attendance"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {canClock
            ? "Timestamps are recorded automatically. Manual entry is not allowed."
            : "View-only. Contact the Secretary for corrections."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-[11px]">
        <Pill color="status-present" label="On time < 8:15" />
        <Pill color="status-incomplete" label="Late 8:15 – 11:00" />
        <Pill color="status-absent" label="Half-day ≥ 11:00" />
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <CardTitle className="text-base md:text-lg">Staff Roster — {new Date().toLocaleDateString()}</CardTitle>
            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quick search…" className="pl-9 min-h-11" />
            </div>
          </div>
          <CardDescription>{filtered.length} {canViewAll ? "active staff" : "record(s)"}</CardDescription>
        </CardHeader>
        <CardContent className="p-0 md:p-6 md:pt-0">
          {/* Mobile: stacked cards */}
          <div className="md:hidden divide-y divide-border">
            {filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No staff match your search.</p>
            ) : filtered.map((r) => {
              const st = statusFor(r);
              return (
                <div key={r.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{r.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{r.department}</div>
                    </div>
                    <StatusBadge status={st} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-md bg-muted/40 px-3 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">In</div>
                      <div className="font-mono">{r.clockIn ?? "—"}</div>
                      {r.clockIn && <div className="text-[10px] text-muted-foreground">{classify(r.clockIn)}</div>}
                    </div>
                    <div className="rounded-md bg-muted/40 px-3 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Out</div>
                      <div className="font-mono">{r.clockOut ?? "—"}</div>
                    </div>
                  </div>
                  {canClock && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1 min-h-11"
                        disabled={!!r.clockIn} onClick={() => clockIn(r.id)}>
                        <LogIn className="h-4 w-4 mr-1.5" /> Clock In
                      </Button>
                      <Button size="sm" className="flex-1 min-h-11 bg-secondary text-secondary-foreground hover:bg-secondary/90"
                        disabled={!r.clockIn || !!r.clockOut} onClick={() => clockOut(r.id)}>
                        <LogOut className="h-4 w-4 mr-1.5" /> Clock Out
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop: table */}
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
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canClock ? 6 : 5} className="py-12 text-center text-muted-foreground">
                      No staff match your search.
                    </TableCell>
                  </TableRow>
                ) : filtered.map((r) => {
                  const st = statusFor(r);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell>{r.department}</TableCell>
                      <TableCell>
                        {r.clockIn ? (
                          <span className="font-mono">
                            {r.clockIn} <span className="ml-2 text-xs text-muted-foreground">({classify(r.clockIn)})</span>
                          </span>
                        ) : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>
                        {r.clockOut ? <span className="font-mono">{r.clockOut}</span> : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell><StatusBadge status={st} /></TableCell>
                      {canClock && (
                        <TableCell className="text-right space-x-2">
                          <Button size="sm" variant="outline" disabled={!!r.clockIn} onClick={() => clockIn(r.id)}>
                            <LogIn className="h-3.5 w-3.5 mr-1.5" /> In
                          </Button>
                          <Button size="sm" className="bg-secondary text-secondary-foreground hover:bg-secondary/90"
                            disabled={!r.clockIn || !!r.clockOut} onClick={() => clockOut(r.id)}>
                            <LogOut className="h-3.5 w-3.5 mr-1.5" /> Out
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {!canClock && !canViewAll && (
        <Card><CardContent className="p-4 flex items-center gap-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> Only your own record is shown. Roster view requires additional permissions.
        </CardContent></Card>
      )}
    </div>
  );
}

function Pill({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-card border border-border">
      <span className={`h-2 w-2 rounded-full bg-[color:var(--color-${color})]`} /> {label}
    </span>
  );
}
