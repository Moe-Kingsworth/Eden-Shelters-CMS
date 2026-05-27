import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { STAFF } from "@/lib/mockData";
import { useSession } from "@/lib/session";
import { toast } from "sonner";
import { Search, LogIn, LogOut } from "lucide-react";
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
  const [session] = useSession();
  const isSecretary = session.role === "secretary" || session.role === "super_admin";

  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>(() =>
    STAFF.filter((s) => s.active).map((s) => ({
      id: s.id, name: s.name, department: s.department,
    })),
  );

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return rows;
    return rows.filter((r) => [r.name, r.department].some((f) => f.toLowerCase().includes(s)));
  }, [rows, q]);

  const clockIn = (id: string) => {
    if (!isSecretary) return;
    setRows((c) => c.map((r) => (r.id === id ? { ...r, clockIn: nowHHMM() } : r)));
    toast.success("Clock-in recorded");
  };
  const clockOut = (id: string) => {
    if (!isSecretary) return;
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
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-sm text-primary font-medium uppercase tracking-wider">Attendance</p>
          <h1 className="text-2xl md:text-3xl font-bold text-secondary">
            {isSecretary ? "Daily Attendance Interface" : "Today's Attendance"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isSecretary
              ? "Timestamps are recorded automatically. Manual entry is never allowed."
              : "View only. Contact the Secretary for corrections."}
          </p>
        </div>
        <div className="flex gap-3 text-xs">
          <Pill color="status-present" label="On time < 8:15" />
          <Pill color="status-incomplete" label="Late 8:15 – 11:00" />
          <Pill color="status-absent" label="Half-day ≥ 11:00" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <CardTitle>Staff Roster — {new Date().toLocaleDateString()}</CardTitle>
            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quick search…" className="pl-9" />
            </div>
          </div>
          <CardDescription>{filtered.length} active staff</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Clock Out</TableHead>
                  <TableHead>Status</TableHead>
                  {isSecretary && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isSecretary ? 6 : 5} className="py-12 text-center text-muted-foreground">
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
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {r.clockOut ? <span className="font-mono">{r.clockOut}</span> : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell><StatusBadge status={st} /></TableCell>
                      {isSecretary && (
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
