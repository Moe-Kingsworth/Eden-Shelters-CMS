export type Role =
  | "super_admin"
  | "executive"
  | "hr_admin"
  | "finance"
  | "team_lead"
  | "secretary"
  | "staff";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  executive: "Executive",
  hr_admin: "HR / Admin",
  finance: "Finance",
  team_lead: "Team Lead",
  secretary: "Secretary",
  staff: "Staff",
};

export const ROLE_ORDER: Role[] = [
  "super_admin",
  "executive",
  "hr_admin",
  "finance",
  "team_lead",
  "secretary",
  "staff",
];

export type NavItem = { label: string; to: string; icon: string };

export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  super_admin: [
    { label: "Command Centre", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "User Management", to: "/users", icon: "Users" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Audit Log", to: "/audit", icon: "ScrollText" },
    { label: "Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Leave", to: "/leave", icon: "CalendarDays" },
  ],
  executive: [
    { label: "Dashboard", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "Analytics", to: "/dashboard", icon: "BarChart3" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Leave", to: "/leave", icon: "CalendarDays" },
  ],
  hr_admin: [
    { label: "Dashboard", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Leave Approvals", to: "/leave", icon: "CalendarDays" },
    { label: "Staff List", to: "/users", icon: "Users" },
  ],
  finance: [
    { label: "Dashboard", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Invoices", to: "/dashboard", icon: "FileText" },
  ],
  team_lead: [
    { label: "Dashboard", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Team Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Leave", to: "/leave", icon: "CalendarDays" },
  ],
  secretary: [
    { label: "Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Staff List", to: "/users", icon: "Users" },
  ],
  staff: [
    { label: "My Dashboard", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Leave", to: "/leave", icon: "CalendarDays" },
  ],
};
