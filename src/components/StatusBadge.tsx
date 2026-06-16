export type AttendanceStatus = "present" | "incomplete" | "absent" | "leave" | "sick" | "holiday";

const MAP: Record<AttendanceStatus, { label: string; cls: string }> = {
  present: { label: "Present", cls: "bg-[color:var(--color-status-present)]/15 text-[color:var(--color-status-present)] border-[color:var(--color-status-present)]/30" },
  incomplete: { label: "Incomplete", cls: "bg-[color:var(--color-status-incomplete)]/15 text-[color:var(--color-status-incomplete)] border-[color:var(--color-status-incomplete)]/40" },
  absent: { label: "Absent", cls: "bg-[color:var(--color-status-absent)]/15 text-[color:var(--color-status-absent)] border-[color:var(--color-status-absent)]/30" },
  leave: { label: "On Leave", cls: "bg-[color:var(--color-status-leave)]/15 text-[color:var(--color-status-leave)] border-[color:var(--color-status-leave)]/30" },
  sick: { label: "Sick Leave", cls: "bg-[color:var(--color-status-sick)]/15 text-[color:var(--color-status-sick)] border-[color:var(--color-status-sick)]/30" },
  holiday: { label: "Holiday", cls: "bg-muted text-muted-foreground border-border" },
};

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const m = MAP[status] ?? MAP.absent;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${m.cls}`}>
      {m.label}
    </span>
  );
}
