import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ROLE_LABELS, ROLE_ORDER, type Role } from "@/lib/roles";
import {
  PERMISSION_GROUPS, PERMISSION_LABELS, ROLE_DEFAULT_PERMISSIONS,
  EMPLOYMENT_STATUSES, EMPLOYMENT_STATUS_LABELS, type EmploymentStatus, type Permission,
} from "@/lib/permissions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  adminCreateUser, adminResetPassword, adminSetRole, adminSetStatus, adminSetPermissions,
} from "@/lib/users.functions";
import { toast } from "sonner";
import { MoreHorizontal, Plus, Search, KeyRound, UserPlus, ShieldCheck, Power, RefreshCcw } from "lucide-react";

type Row = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  employee_id: string | null;
  designation: string | null;
  department: string | null;
  employment_status: EmploymentStatus;
  role: Role;
  permissions: Permission[];
  is_founder: boolean;
};

const DEPARTMENTS = ["Executive","Sales","Operations","Finance","HR","Legal","Marketing"];

function randomPassword(): string {
  const c = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  let out = "";
  for (let i = 0; i < 14; i++) out += c[Math.floor(Math.random() * c.length)];
  return out;
}

export function UserManagement() {
  const { can } = useAuth();
  const isSuper = can("users.create");

  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [editPerms, setEditPerms] = useState<Row | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: profiles }, { data: roleRows }, { data: permRows }] = await Promise.all([
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("user_permissions").select("user_id, permission_key"),
    ]);
    const roleMap = new Map<string, Role>();
    for (const r of (roleRows ?? []) as { user_id: string; role: Role }[]) {
      const existing = roleMap.get(r.user_id);
      if (!existing || ROLE_ORDER.indexOf(r.role) < ROLE_ORDER.indexOf(existing)) {
        roleMap.set(r.user_id, r.role);
      }
    }
    const permMap = new Map<string, Permission[]>();
    for (const p of (permRows ?? []) as { user_id: string; permission_key: Permission }[]) {
      const arr = permMap.get(p.user_id) ?? [];
      arr.push(p.permission_key);
      permMap.set(p.user_id, arr);
    }
    const out: Row[] = ((profiles ?? []) as any[]).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: p.email,
      phone: p.phone,
      employee_id: p.employee_id,
      designation: p.designation,
      department: p.department,
      employment_status: p.employment_status,
      role: roleMap.get(p.id) ?? "staff",
      permissions: permMap.get(p.id) ?? [],
      is_founder: !!p.is_founder,
    }));
    setRows(out);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return rows;
    return rows.filter((u) =>
      [u.full_name, u.email, u.department ?? "", ROLE_LABELS[u.role]].some((f) => f.toLowerCase().includes(s)),
    );
  }, [rows, q]);

  const setRoleFn = useServerFn(adminSetRole);
  const setStatusFn = useServerFn(adminSetStatus);
  const resetPwFn = useServerFn(adminResetPassword);

  const setRole = async (id: string, role: Role) => {
    try {
      await setRoleFn({ data: { user_id: id, role } });
      toast.success(`Role set to ${ROLE_LABELS[role]}`);
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const setStatus = async (id: string, status: EmploymentStatus) => {
    try {
      await setStatusFn({ data: { user_id: id, status } });
      toast.success(`Status: ${EMPLOYMENT_STATUS_LABELS[status]}`);
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const resetPassword = async (u: Row) => {
    const newPw = randomPassword();
    try {
      await resetPwFn({ data: { user_id: u.id, new_password: newPw } });
      toast.success(`New temporary password: ${newPw}`, { duration: 30000 });
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-sm text-primary font-medium uppercase tracking-wider">User Management</p>
          <h1 className="text-2xl md:text-3xl font-bold text-secondary">Staff Accounts</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isSuper
              ? "Create users, assign roles, edit permissions, and manage account status."
              : "View staff. Account changes are restricted to Super Admin."}
          </p>
        </div>
        {isSuper && (
          <Dialog open={openCreate} onOpenChange={setOpenCreate}>
            <DialogTrigger asChild>
              <Button className="bg-primary text-primary-foreground hover:bg-primary/90 min-h-11">
                <Plus className="h-4 w-4 mr-2" /> Create user
              </Button>
            </DialogTrigger>
            <CreateUserDialog onCreated={() => { setOpenCreate(false); load(); }} />
          </Dialog>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <CardTitle>All Staff</CardTitle>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email, department…" className="pl-9" />
            </div>
          </div>
          <CardDescription>
            {loading ? "Loading…" : `${filtered.length} of ${rows.length} users`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Mobile card list */}
          <div className="space-y-3 md:hidden">
            {filtered.map((u) => (
              <div key={u.id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">{u.full_name}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </div>
                  <StatusBadgeUI status={u.employment_status} />
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Badge variant="outline">{ROLE_LABELS[u.role]}</Badge>
                  {u.department && <Badge variant="outline">{u.department}</Badge>}
                  <Badge variant="outline">{u.permissions.length} perms</Badge>
                  {u.is_founder && <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30">Founder · Protected</Badge>}
                </div>
                {isSuper && (
                  <RowActions
                    u={u}
                    onRole={setRole}
                    onStatus={setStatus}
                    onResetPw={resetPassword}
                    onEditPerms={setEditPerms}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="overflow-x-auto hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Permissions</TableHead>
                  {isSuper && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isSuper ? 6 : 5} className="py-12 text-center text-muted-foreground">
                      No users match.
                    </TableCell>
                  </TableRow>
                ) : filtered.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium">{u.full_name}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </TableCell>
                    <TableCell>{u.department ?? "—"}</TableCell>
                    <TableCell>
                      {isSuper ? (
                        <Select value={u.role} onValueChange={(v) => setRole(u.id, v as Role)}>
                          <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ROLE_ORDER.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="outline">{ROLE_LABELS[u.role]}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {isSuper ? (
                        <Select value={u.employment_status} onValueChange={(v) => setStatus(u.id, v as EmploymentStatus)}>
                          <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {EMPLOYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{EMPLOYMENT_STATUS_LABELS[s]}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : <StatusBadgeUI status={u.employment_status} />}
                    </TableCell>
                    <TableCell><Badge variant="outline">{u.permissions.length}</Badge></TableCell>
                    {isSuper && (
                      <TableCell className="text-right">
                        <RowActions u={u} onRole={setRole} onStatus={setStatus} onResetPw={resetPassword} onEditPerms={setEditPerms} compact />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {editPerms && (
        <EditPermissionsDialog
          user={editPerms}
          onClose={() => setEditPerms(null)}
          onSaved={() => { setEditPerms(null); load(); }}
        />
      )}
    </div>
  );
}

function StatusBadgeUI({ status }: { status: EmploymentStatus }) {
  const variants: Record<EmploymentStatus, string> = {
    active: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
    on_leave: "bg-amber-500/15 text-amber-700 border-amber-500/30",
    suspended: "bg-rose-500/15 text-rose-700 border-rose-500/30",
    resigned: "bg-slate-500/15 text-slate-700 border-slate-500/30",
    terminated: "bg-slate-700/15 text-slate-800 border-slate-700/30",
  };
  return <Badge className={variants[status]}>{EMPLOYMENT_STATUS_LABELS[status]}</Badge>;
}

function RowActions({
  u, onRole, onStatus, onResetPw, onEditPerms, compact,
}: {
  u: Row;
  onRole: (id: string, role: Role) => void;
  onStatus: (id: string, status: EmploymentStatus) => void;
  onResetPw: (u: Row) => void;
  onEditPerms: (u: Row) => void;
  compact?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={compact ? "ghost" : "outline"} size={compact ? "icon" : "sm"} className={compact ? "" : "w-full"}>
          {compact ? <MoreHorizontal className="h-4 w-4" /> : <>Manage <MoreHorizontal className="h-4 w-4 ml-2" /></>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Manage</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => onEditPerms(u)}>
          <ShieldCheck className="h-4 w-4 mr-2" /> Edit permissions
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onResetPw(u)}>
          <KeyRound className="h-4 w-4 mr-2" /> Reset password
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {u.is_founder ? (
          <DropdownMenuItem disabled className="text-xs">
            Founder account · status & role locked
          </DropdownMenuItem>
        ) : (
          <>
            {u.employment_status === "active" ? (
              <DropdownMenuItem onClick={() => onStatus(u.id, "suspended")} className="text-destructive focus:text-destructive">
                <Power className="h-4 w-4 mr-2" /> Suspend
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => onStatus(u.id, "active")}>
                <RefreshCcw className="h-4 w-4 mr-2" /> Reactivate
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => onStatus(u.id, "on_leave")}>On leave</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onStatus(u.id, "resigned")}>Mark resigned</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onStatus(u.id, "terminated")} className="text-destructive focus:text-destructive">
              Terminate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs">Change role</DropdownMenuLabel>
            {ROLE_ORDER.map((r) => (
              <DropdownMenuItem key={r} onClick={() => onRole(u.id, r)} disabled={u.role === r}>
                {ROLE_LABELS[r]}
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function CreateUserDialog({ onCreated }: { onCreated: () => void }) {
  const createFn = useServerFn(adminCreateUser);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState<string>("Operations");
  const [status, setStatus] = useState<EmploymentStatus>("active");
  const [role, setRole] = useState<Role>("staff");
  const [perms, setPerms] = useState<Set<Permission>>(new Set(ROLE_DEFAULT_PERMISSIONS.staff));
  const [password, setPassword] = useState(randomPassword());
  const [busy, setBusy] = useState(false);

  const applyRoleDefaults = (r: Role) => {
    setRole(r);
    setPerms(new Set(ROLE_DEFAULT_PERMISSIONS[r]));
  };

  const togglePerm = (p: Permission, checked: boolean) => {
    setPerms((cur) => {
      const next = new Set(cur);
      if (checked) next.add(p); else next.delete(p);
      return next;
    });
  };

  const submit = async () => {
    const trimmedEmail = email.trim();
    if (!fullName.trim() || !trimmedEmail) return toast.error("Full name and email are required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) return toast.error("Please enter a valid email address");
    if (password.length < 8) return toast.error("Password must be at least 8 characters");
    setBusy(true);
    try {
      await createFn({ data: {
        full_name: fullName.trim(), email: trimmedEmail, phone: phone || null, employee_id: employeeId || null,
        designation: designation || null, department: department || null,
        employment_status: status, role, permissions: Array.from(perms), password,
      } });
      toast.success(`User created. Temp password: ${password}`, { duration: 30000 });
      onCreated();
    } catch (e: any) {
      toast.error(e.message ?? "Failed to create user");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-primary" /> Create user</DialogTitle>
        <DialogDescription>The user signs in with this temporary password and must change it on first login.</DialogDescription>
      </DialogHeader>

      <ScrollArea className="flex-1 pr-4">
        <div className="space-y-4">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-secondary">Basic information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Full name" value={fullName} onChange={setFullName} required />
              <Field label="Email" type="email" value={email} onChange={setEmail} required />
              <Field label="Phone" value={phone} onChange={setPhone} />
              <Field label="Employee ID" value={employeeId} onChange={setEmployeeId} />
              <Field label="Position / Job title" value={designation} onChange={setDesignation} />
              <div className="space-y-1.5">
                <Label>Department</Label>
                <Select value={department} onValueChange={setDepartment}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Employment status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as EmploymentStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{EMPLOYMENT_STATUS_LABELS[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-secondary">Access</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Role (organizational label)</Label>
                <Select value={role} onValueChange={(v) => applyRoleDefaults(v as Role)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLE_ORDER.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Selecting a role pre-fills the recommended permissions below.</p>
              </div>
              <Field label="Temporary password" value={password} onChange={setPassword}
                rightSlot={<Button type="button" variant="outline" size="sm" onClick={() => setPassword(randomPassword())}>Regenerate</Button>} />
            </div>
            <PermissionGrid selected={perms} onToggle={togglePerm} />
          </section>
        </div>
      </ScrollArea>

      <DialogFooter className="mt-3">
        <Button onClick={submit} disabled={busy} className="bg-primary text-primary-foreground hover:bg-primary/90 min-h-11">
          {busy ? "Creating…" : "Create user"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

function EditPermissionsDialog({ user, onClose, onSaved }: { user: Row; onClose: () => void; onSaved: () => void }) {
  const setPermsFn = useServerFn(adminSetPermissions);
  const [perms, setPerms] = useState<Set<Permission>>(new Set(user.permissions));
  const [busy, setBusy] = useState(false);

  const togglePerm = (p: Permission, checked: boolean) => {
    setPerms((cur) => {
      const next = new Set(cur);
      if (checked) next.add(p); else next.delete(p);
      return next;
    });
  };

  const submit = async () => {
    setBusy(true);
    try {
      await setPermsFn({ data: { user_id: user.id, permissions: Array.from(perms) } });
      toast.success("Permissions updated");
      onSaved();
    } catch (e: any) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  const applyDefaults = () => setPerms(new Set(ROLE_DEFAULT_PERMISSIONS[user.role]));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Permissions — {user.full_name}</DialogTitle>
          <DialogDescription>
            Role is <strong>{ROLE_LABELS[user.role]}</strong>. Permissions determine actual access.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="flex-1 pr-4">
          <PermissionGrid selected={perms} onToggle={togglePerm} />
        </ScrollArea>
        <DialogFooter className="mt-3 gap-2">
          <Button variant="outline" onClick={applyDefaults}>Reset to role defaults</Button>
          <Button onClick={submit} disabled={busy} className="bg-primary text-primary-foreground hover:bg-primary/90">
            {busy ? "Saving…" : "Save permissions"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PermissionGrid({
  selected, onToggle,
}: { selected: Set<Permission>; onToggle: (p: Permission, checked: boolean) => void }) {
  return (
    <div className="space-y-4">
      {PERMISSION_GROUPS.map((g) => (
        <div key={g.title} className="border rounded-lg p-3">
          <div className="text-sm font-semibold text-secondary mb-2">{g.title}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {g.keys.map((k) => (
              <label key={k} className="flex items-start gap-2 text-sm cursor-pointer">
                <Checkbox checked={selected.has(k)} onCheckedChange={(v) => onToggle(k, !!v)} className="mt-0.5" />
                <span>
                  <span className="block">{PERMISSION_LABELS[k]}</span>
                  <span className="block text-xs text-muted-foreground font-mono">{k}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Field({
  label, value, onChange, type = "text", required, rightSlot,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; required?: boolean; rightSlot?: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}{required && <span className="text-destructive"> *</span>}</Label>
      <div className="flex gap-2">
        <Input
          type={type} value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          className="min-h-10"
        />
        {rightSlot}
      </div>
    </div>
  );
}
