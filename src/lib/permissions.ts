import type { Role } from "./roles";

export const ALL_PERMISSIONS = [
  // Attendance
  "attendance.view_own", "attendance.view_all", "attendance.manage",
  "attendance.clock_users", "attendance.edit_records", "attendance.approve_exceptions",
  // Leave
  "leave.request", "leave.view_own", "leave.view_all",
  "leave.approve", "leave.reject", "leave.manage",
  // Tasks
  "tasks.view_own", "tasks.view_all", "tasks.create",
  "tasks.assign", "tasks.edit", "tasks.complete", "tasks.delete",
  // Finance
  "finance.request_expense", "finance.view_own_requests", "finance.view_all_requests",
  "finance.approve", "finance.reject", "finance.release_funds",
  "finance.upload_receipts", "finance.manage",
  // Payroll
  "payroll.view_own", "payroll.view_all", "payroll.process",
  "payroll.approve", "payroll.export",
  // Employees
  "employees.view", "employees.create", "employees.edit",
  "employees.suspend", "employees.activate", "employees.terminate",
  // Reports
  "reports.view", "reports.export", "reports.manage",
  // Audit
  "audit.view", "audit.export",
  // System
  "users.create", "users.edit", "users.delete",
  "users.assign_roles", "users.assign_permissions", "users.reset_passwords",
  "settings.manage",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const PERMISSION_GROUPS: { title: string; keys: Permission[] }[] = [
  { title: "Attendance", keys: ["attendance.view_own","attendance.view_all","attendance.manage","attendance.clock_users","attendance.edit_records","attendance.approve_exceptions"] },
  { title: "Leave", keys: ["leave.request","leave.view_own","leave.view_all","leave.approve","leave.reject","leave.manage"] },
  { title: "Tasks", keys: ["tasks.view_own","tasks.view_all","tasks.create","tasks.assign","tasks.edit","tasks.complete","tasks.delete"] },
  { title: "Finance", keys: ["finance.request_expense","finance.view_own_requests","finance.view_all_requests","finance.approve","finance.reject","finance.release_funds","finance.upload_receipts","finance.manage"] },
  { title: "Payroll", keys: ["payroll.view_own","payroll.view_all","payroll.process","payroll.approve","payroll.export"] },
  { title: "Employees", keys: ["employees.view","employees.create","employees.edit","employees.suspend","employees.activate","employees.terminate"] },
  { title: "Reports", keys: ["reports.view","reports.export","reports.manage"] },
  { title: "Audit", keys: ["audit.view","audit.export"] },
  { title: "System Administration", keys: ["users.create","users.edit","users.delete","users.assign_roles","users.assign_permissions","users.reset_passwords","settings.manage"] },
];

export const PERMISSION_LABELS: Record<Permission, string> = {
  "attendance.view_own": "View personal attendance",
  "attendance.view_all": "View company attendance records",
  "attendance.manage": "Manage attendance",
  "attendance.clock_users": "Clock staff in and out",
  "attendance.edit_records": "Edit attendance records",
  "attendance.approve_exceptions": "Approve attendance adjustments",
  "leave.request": "Apply for leave",
  "leave.view_own": "View own leave requests",
  "leave.view_all": "View all leave requests",
  "leave.approve": "Approve leave requests",
  "leave.reject": "Reject leave requests",
  "leave.manage": "Manage leave settings",
  "tasks.view_own": "View assigned tasks",
  "tasks.view_all": "View all tasks",
  "tasks.create": "Create tasks",
  "tasks.assign": "Assign tasks",
  "tasks.edit": "Edit tasks",
  "tasks.complete": "Mark tasks completed",
  "tasks.delete": "Delete tasks",
  "finance.request_expense": "Submit expense requests",
  "finance.view_own_requests": "View own requests",
  "finance.view_all_requests": "View all requests",
  "finance.approve": "Approve expenses",
  "finance.reject": "Reject expenses",
  "finance.release_funds": "Authorize fund release",
  "finance.upload_receipts": "Upload proof of payment",
  "finance.manage": "Manage finance settings",
  "payroll.view_own": "View own payroll",
  "payroll.view_all": "View all payroll records",
  "payroll.process": "Process payroll",
  "payroll.approve": "Approve payroll",
  "payroll.export": "Export payroll reports",
  "employees.view": "View employee records",
  "employees.create": "Create employee records",
  "employees.edit": "Edit employee records",
  "employees.suspend": "Suspend employees",
  "employees.activate": "Activate employees",
  "employees.terminate": "Terminate employees",
  "reports.view": "View reports",
  "reports.export": "Export reports",
  "reports.manage": "Manage report configurations",
  "audit.view": "View audit logs",
  "audit.export": "Export audit logs",
  "users.create": "Create users",
  "users.edit": "Edit users",
  "users.delete": "Delete users",
  "users.assign_roles": "Assign roles",
  "users.assign_permissions": "Assign permissions",
  "users.reset_passwords": "Reset passwords",
  "settings.manage": "Manage system settings",
};

export const ROLE_DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  super_admin: [...ALL_PERMISSIONS],
  admin: [
    "finance.release_funds", "reports.view", "audit.view",
    "employees.view", "payroll.approve", "payroll.view_all",
  ],
  hr_admin: [
    "attendance.manage", "attendance.view_all", "leave.approve", "leave.reject",
    "leave.manage", "leave.view_all", "employees.view", "employees.edit",
  ],
  finance: [
    "finance.view_all_requests", "finance.approve", "finance.reject",
    "finance.upload_receipts", "payroll.process", "payroll.view_all",
  ],
  team_lead: [
    "finance.approve", "payroll.approve", "reports.view", "employees.view",
    "tasks.view_all", "tasks.create", "tasks.assign", "tasks.edit",
  ],
  secretary: [
    "attendance.view_own", "leave.request", "leave.view_own", "tasks.view_own",
    "tasks.complete", "finance.request_expense", "finance.view_own_requests",
    "payroll.view_own", "attendance.clock_users", "attendance.view_all",
  ],
  staff: [
    "attendance.view_own", "leave.request", "leave.view_own", "tasks.view_own",
    "tasks.complete", "finance.request_expense", "finance.view_own_requests",
    "payroll.view_own",
  ],
};

export const EMPLOYMENT_STATUSES = ["active","suspended","on_leave","resigned","terminated"] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const EMPLOYMENT_STATUS_LABELS: Record<EmploymentStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  on_leave: "On Leave",
  resigned: "Resigned",
  terminated: "Terminated",
};

export function canLogin(status: EmploymentStatus): boolean {
  return status === "active" || status === "on_leave";
}
