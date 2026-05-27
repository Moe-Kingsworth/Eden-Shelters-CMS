import type { Role } from "./roles";

export type Department =
  | "Executive"
  | "Sales"
  | "Operations"
  | "Finance"
  | "HR"
  | "Legal"
  | "Marketing";

export type Staff = {
  id: string;
  name: string;
  email: string;
  department: Department;
  role: Role;
  active: boolean;
};

export const STAFF: Staff[] = [
  { id: "u-001", name: "Adaeze Okafor", email: "adaeze@edenshelters.ng", department: "Executive", role: "super_admin", active: true },
  { id: "u-002", name: "Tunde Bakare", email: "tunde@edenshelters.ng", department: "Executive", role: "executive", active: true },
  { id: "u-003", name: "Ngozi Eze", email: "ngozi@edenshelters.ng", department: "HR", role: "hr_admin", active: true },
  { id: "u-004", name: "Ibrahim Musa", email: "ibrahim@edenshelters.ng", department: "Finance", role: "finance", active: true },
  { id: "u-005", name: "Chioma Nwosu", email: "chioma@edenshelters.ng", department: "Sales", role: "team_lead", active: true },
  { id: "u-006", name: "Funke Adeyemi", email: "funke@edenshelters.ng", department: "Operations", role: "secretary", active: true },
  { id: "u-007", name: "Emeka Obi", email: "emeka@edenshelters.ng", department: "Sales", role: "staff", active: true },
  { id: "u-008", name: "Halima Sani", email: "halima@edenshelters.ng", department: "Sales", role: "staff", active: true },
  { id: "u-009", name: "Yusuf Bello", email: "yusuf@edenshelters.ng", department: "Operations", role: "staff", active: true },
  { id: "u-010", name: "Blessing Okon", email: "blessing@edenshelters.ng", department: "Marketing", role: "staff", active: true },
  { id: "u-011", name: "Tobi Adewale", email: "tobi@edenshelters.ng", department: "Legal", role: "staff", active: true },
  { id: "u-012", name: "Rita Uche", email: "rita@edenshelters.ng", department: "Operations", role: "staff", active: false },
];

export type AttendanceStatus = "present" | "incomplete" | "absent" | "leave" | "sick";

export type AttendanceEntry = {
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  clockIn?: string; // HH:MM
  clockOut?: string;
};

// Build a current-month attendance grid for one staff member
export function buildMonthAttendance(seed: number): AttendanceEntry[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const out: AttendanceEntry[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dow = date.getDay();
    if (dow === 0 || dow === 6) continue; // skip weekends
    if (d > now.getDate()) continue; // future days
    const rnd = (seed * 7 + d * 13) % 100;
    let status: AttendanceStatus = "present";
    let clockIn: string | undefined = "08:05";
    let clockOut: string | undefined = "17:10";
    if (rnd < 5) {
      status = "absent";
      clockIn = undefined;
      clockOut = undefined;
    } else if (rnd < 10) {
      status = "leave";
      clockIn = undefined;
      clockOut = undefined;
    } else if (rnd < 13) {
      status = "sick";
      clockIn = undefined;
      clockOut = undefined;
    } else if (rnd < 22) {
      status = "incomplete";
      clockIn = "08:20";
      clockOut = undefined;
    } else if (rnd < 38) {
      clockIn = "08:42"; // late but present
    }
    out.push({ date: iso, status, clockIn, clockOut });
  }
  return out;
}

export type LeaveRequest = {
  id: string;
  staffId: string;
  staffName: string;
  type: "Annual" | "Sick" | "Compassionate" | "Maternity";
  from: string;
  to: string;
  days: number;
  reason: string;
  status: "Pending" | "Approved" | "Denied";
};

export const LEAVE_REQUESTS: LeaveRequest[] = [
  { id: "lr-1", staffId: "u-007", staffName: "Emeka Obi", type: "Annual", from: "2026-06-02", to: "2026-06-06", days: 5, reason: "Family trip", status: "Pending" },
  { id: "lr-2", staffId: "u-008", staffName: "Halima Sani", type: "Sick", from: "2026-05-25", to: "2026-05-26", days: 2, reason: "Malaria", status: "Approved" },
  { id: "lr-3", staffId: "u-010", staffName: "Blessing Okon", type: "Compassionate", from: "2026-05-20", to: "2026-05-22", days: 3, reason: "Family bereavement", status: "Pending" },
  { id: "lr-4", staffId: "u-009", staffName: "Yusuf Bello", type: "Annual", from: "2026-07-01", to: "2026-07-10", days: 8, reason: "Hajj", status: "Pending" },
  { id: "lr-5", staffId: "u-011", staffName: "Tobi Adewale", type: "Annual", from: "2026-04-12", to: "2026-04-16", days: 5, reason: "Personal", status: "Denied" },
];

export type AuditEntry = {
  id: string;
  actor: string;
  actorRole: Role;
  action: string;
  target?: string;
  reason?: string;
  timestamp: string;
};

export const AUDIT_LOG: AuditEntry[] = [
  { id: "a-1", actor: "Adaeze Okafor", actorRole: "super_admin", action: "Promoted to Super Admin", target: "Tunde Bakare", timestamp: "2026-05-26T09:14:00Z" },
  { id: "a-2", actor: "Funke Adeyemi", actorRole: "secretary", action: "Clock-in recorded", target: "Emeka Obi", timestamp: "2026-05-27T08:11:00Z" },
  { id: "a-3", actor: "Ngozi Eze", actorRole: "hr_admin", action: "Approved leave request", target: "Halima Sani", timestamp: "2026-05-24T15:42:00Z" },
  { id: "a-4", actor: "Adaeze Okafor", actorRole: "super_admin", action: "Attendance override", target: "Yusuf Bello", reason: "Server outage prevented clock-out", timestamp: "2026-05-23T18:02:00Z" },
  { id: "a-5", actor: "Ibrahim Musa", actorRole: "finance", action: "Approved invoice INV-0034", target: "Vendor: Cementor Ltd", timestamp: "2026-05-22T11:30:00Z" },
  { id: "a-6", actor: "Adaeze Okafor", actorRole: "super_admin", action: "Suspended account", target: "Rita Uche", reason: "Pending HR investigation", timestamp: "2026-05-20T10:05:00Z" },
];

export type TaskItem = {
  id: string;
  title: string;
  assignee: string;
  due: string;
  priority: "Low" | "Medium" | "High";
  status: "Not Started" | "In Progress" | "Completed" | "Overdue";
};

export const TASKS: TaskItem[] = [
  { id: "t-1", title: "Site inspection — Maitama Estate", assignee: "u-007", due: "2026-05-29", priority: "High", status: "In Progress" },
  { id: "t-2", title: "Prepare client viewing roster", assignee: "u-008", due: "2026-05-28", priority: "Medium", status: "Not Started" },
  { id: "t-3", title: "Update CRM contacts", assignee: "u-007", due: "2026-05-26", priority: "Low", status: "Overdue" },
  { id: "t-4", title: "Draft tenancy agreement — Lekki Phase 2", assignee: "u-011", due: "2026-06-02", priority: "High", status: "In Progress" },
];
