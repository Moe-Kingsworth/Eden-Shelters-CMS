import { useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AttendanceRow, LeaveDayRow } from "@/lib/attendance.functions";

const MONTHS = [
  "January","February","March","April","May","June","July","August","September","October","November","December",
];

const LATE_THRESHOLD_MIN = 8 * 60 + 15;

export type DayKind = "present" | "late" | "incomplete" | "absent" | "leave" | "sick" | "none";

const COLOR_BY_KIND: Record<DayKind, string> = {
  present: "bg-emerald-500",
  late: "bg-amber-500",
  incomplete: "bg-amber-500",
  absent: "bg-rose-500",
  leave: "bg-sky-500",
  sick: "bg-orange-500",
  none: "bg-muted-foreground/20",
};

const LABEL_BY_KIND: Record<DayKind, string> = {
  present: "Present",
  late: "Late",
  incomplete: "Incomplete",
  absent: "Absent",
  leave: "Approved leave",
  sick: "Sick leave",
  none: "No record",
};

function fmtISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function classifyDay(att: AttendanceRow | undefined, leave: LeaveDayRow | undefined): DayKind {
  if (leave) {
    if (leave.leave_type === "sick") return "sick";
    return "leave";
  }
  if (!att) return "none";
  if (att.status === "absent") return "absent";
  if (att.status === "incomplete") return "incomplete";
  if (att.status === "present") {
    if (att.clock_in_at) {
      const d = new Date(att.clock_in_at);
      const mins = d.getHours() * 60 + d.getMinutes();
      if (mins >= LATE_THRESHOLD_MIN) return "late";
    }
    return "present";
  }
  if (att.status === "leave") return "leave";
  if (att.status === "sick") return "sick";
  return "none";
}

type Props = {
  attendance: AttendanceRow[];
  leaves: LeaveDayRow[];
  year: number;
  month: number;
  onMonthChange: (year: number, month: number) => void;
  loading?: boolean;
};

export function AttendanceCalendar({ attendance, leaves, year, month, onMonthChange, loading }: Props) {
  const [selected, setSelected] = useState<Date | undefined>();

  const byDate = useMemo(() => new Map(attendance.map((a) => [a.work_date, a])), [attendance]);
  const leaveByDate = useMemo(() => {
    const m = new Map<string, LeaveDayRow>();
    leaves.forEach((l) => {
      const start = new Date(l.from_date + "T00:00:00Z");
      const end = new Date(l.to_date + "T00:00:00Z");
      for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        m.set(fmtISO(d), l);
      }
    });
    return m;
  }, [leaves]);

  const modifiers = useMemo(() => {
    const result: Record<DayKind, Date[]> = {
      present: [], late: [], incomplete: [], absent: [], leave: [], sick: [], none: [],
    };
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const iso = fmtISO(date);
      const kind = classifyDay(byDate.get(iso), leaveByDate.get(iso));
      result[kind].push(date);
    }
    return result;
  }, [byDate, leaveByDate, year, month]);

  const yearOptions = useMemo(() => {
    const now = new Date().getFullYear();
    return Array.from({ length: 6 }, (_, i) => now - 4 + i);
  }, []);

  const selectedISO = selected ? fmtISO(selected) : null;
  const selectedAtt = selectedISO ? byDate.get(selectedISO) : undefined;
  const selectedLeave = selectedISO ? leaveByDate.get(selectedISO) : undefined;
  const selectedKind = selected ? classifyDay(selectedAtt, selectedLeave) : "none";

  function goPrev() {
    const m = month - 1;
    if (m < 0) onMonthChange(year - 1, 11);
    else onMonthChange(year, m);
  }
  function goNext() {
    const m = month + 1;
    if (m > 11) onMonthChange(year + 1, 0);
    else onMonthChange(year, m);
  }
  function goToday() {
    const now = new Date();
    onMonthChange(now.getFullYear(), now.getMonth());
  }

  const monthDate = useMemo(() => new Date(year, month, 1), [year, month]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" variant="outline" onClick={goPrev} aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Select value={String(month)} onValueChange={(v) => onMonthChange(year, Number(v))}>
          <SelectTrigger className="w-[130px] h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            {MONTHS.map((m, i) => <SelectItem key={m} value={String(i)}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={String(year)} onValueChange={(v) => onMonthChange(Number(v), month)}>
          <SelectTrigger className="w-[90px] h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            {yearOptions.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="icon" variant="outline" onClick={goNext} aria-label="Next month">
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={goToday} className="gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" /> Today
        </Button>
      </div>

      <div className={cn("rounded-lg border bg-card p-3 pointer-events-auto", loading && "opacity-50")}>
        <DayPicker
          mode="single"
          month={monthDate}
          onMonthChange={(d) => onMonthChange(d.getFullYear(), d.getMonth())}
          selected={selected}
          onSelect={(d) => d && setSelected(d)}
          showOutsideDays
          hideNavigation
          captionLayout="label"
          modifiers={modifiers as any}
          modifiersClassNames={{
            present: "rdp-kind-present",
            late: "rdp-kind-late",
            incomplete: "rdp-kind-incomplete",
            absent: "rdp-kind-absent",
            leave: "rdp-kind-leave",
            sick: "rdp-kind-sick",
            none: "rdp-kind-none",
          }}
          classNames={{
            month_caption: "text-sm font-semibold text-center pb-2",
            weekdays: "flex",
            weekday: "flex-1 text-[10px] uppercase tracking-wide text-muted-foreground text-center",
            week: "flex w-full mt-1",
            day: "flex-1 aspect-square p-0.5",
            day_button: "w-full h-full rounded-md text-xs font-medium hover:ring-2 hover:ring-primary/40 transition relative",
            today: "ring-1 ring-primary",
            selected: "ring-2 ring-primary",
            outside: "opacity-30",
          }}
        />
        <Legend />
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selected?.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </DialogTitle>
            <DialogDescription>
              <span className="inline-flex items-center gap-1.5">
                <span className={cn("inline-block h-2.5 w-2.5 rounded-full", COLOR_BY_KIND[selectedKind])} />
                {LABEL_BY_KIND[selectedKind]}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm">
            {selectedLeave ? (
              <div className="rounded-md border bg-muted/30 p-3 space-y-1">
                <div className="font-medium capitalize">{selectedLeave.leave_type} leave</div>
                <div className="text-xs text-muted-foreground font-mono">
                  {selectedLeave.from_date} → {selectedLeave.to_date}
                </div>
                {selectedLeave.decision_note && (
                  <p className="text-xs text-muted-foreground">Note: {selectedLeave.decision_note}</p>
                )}
              </div>
            ) : null}

            {selectedAtt ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Clock In" value={fmtTime(selectedAtt.clock_in_at)} />
                <Field label="Clock Out" value={fmtTime(selectedAtt.clock_out_at)} />
                <Field label="Status" value={LABEL_BY_KIND[selectedKind]} />
                <Field label="Late?" value={selectedKind === "late" ? "Yes" : "No"} />
                {selectedAtt.notes && (
                  <div className="col-span-2">
                    <Field label="Notes" value={selectedAtt.notes} />
                  </div>
                )}
              </div>
            ) : !selectedLeave ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No attendance record for this day.</p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-card p-2.5">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-medium font-mono text-sm">{value}</div>
    </div>
  );
}

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function Legend() {
  const items: { kind: DayKind; label: string }[] = [
    { kind: "present", label: "Present" },
    { kind: "late", label: "Late" },
    { kind: "absent", label: "Absent" },
    { kind: "leave", label: "Leave" },
    { kind: "sick", label: "Sick" },
    { kind: "none", label: "No record" },
  ];
  return (
    <div className="flex flex-wrap gap-3 pt-3 mt-2 border-t text-[11px]">
      {items.map((i) => (
        <div key={i.kind} className="flex items-center gap-1.5">
          <span className={cn("h-2.5 w-2.5 rounded-full", COLOR_BY_KIND[i.kind])} />
          <span className="text-muted-foreground">{i.label}</span>
        </div>
      ))}
    </div>
  );
}
