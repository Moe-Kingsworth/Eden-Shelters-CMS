export type Role =
  | "super_admin"
  | "admin"
  | "hr_admin"
  | "finance"
  | "team_lead"
  | "secretary"
  | "staff";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  hr_admin: "HR / Admin",
  finance: "Finance",
  team_lead: "Team Lead",
  secretary: "Secretary",
  staff: "Staff",
};

// Priority order — highest privilege first.
export const ROLE_ORDER: Role[] = [
  "super_admin",
  "admin",
  "hr_admin",
  "finance",
  "team_lead",
  "secretary",
  "staff",
];

/** Where each role lands after sign-in. */
export const ROLE_HOME: Record<Role, string> = {
  super_admin: "/dashboard",
  admin: "/dashboard",
  hr_admin: "/attendance",
  secretary: "/attendance",
  finance: "/finance",
  team_lead: "/tasks",
  staff: "/my-dashboard",
};

/**
 * Pick the highest-privilege role from a user's role list.
 *
 * Returns `null` when the list is empty or holds no recognised role. This is
 * deliberately NOT a silent fallback to "staff": an account with no `user_roles`
 * row is a misconfiguration, and quietly impersonating staff hides it behind
 * plausible-looking UI. Callers surface an explicit error state instead.
 */
export function primaryRole(roles: Role[]): Role | null {
  for (const r of ROLE_ORDER) if (roles.includes(r)) return r;
  return null;
}

export type NavItem = { label: string; to: string; icon: string };

export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  super_admin: [
    { label: "Command Centre", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "User Management", to: "/users", icon: "Users" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Leave", to: "/leave", icon: "CalendarDays" },
    { label: "Payroll", to: "/payroll", icon: "Wallet" },
    { label: "Finance", to: "/finance", icon: "Banknote" },
    { label: "Reports", to: "/reports", icon: "BarChart3" },
    { label: "Settings", to: "/settings", icon: "Settings" },
    { label: "Audit Log", to: "/audit", icon: "ScrollText" },
  ],
  admin: [
    { label: "Dashboard", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Leave", to: "/leave", icon: "CalendarDays" },
    { label: "Payroll", to: "/payroll", icon: "Wallet" },
    { label: "Finance", to: "/finance", icon: "Banknote" },
    { label: "Reports", to: "/reports", icon: "BarChart3" },
    { label: "Settings", to: "/settings", icon: "Settings" },
  ],
  hr_admin: [
    { label: "Dashboard", to: "/dashboard", icon: "LayoutDashboard" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Attendance", to: "/attendance", icon: "ClipboardCheck" },
    { label: "Leave Approvals", to: "/leave", icon: "CalendarDays" },
    { label: "Staff List", to: "/users", icon: "Users" },
  ],
  finance: [
    { label: "Dashboard", to: "/finance", icon: "LayoutDashboard" },
    { label: "Payroll", to: "/payroll", icon: "Wallet" },
    { label: "Finance", to: "/finance", icon: "Banknote" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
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
    { label: "My Dashboard", to: "/my-dashboard", icon: "LayoutDashboard" },
    { label: "Tasks", to: "/tasks", icon: "ClipboardList" },
    { label: "Leave", to: "/leave", icon: "CalendarDays" },
  ],
};
