import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STAFF, type Staff } from "@/lib/mockData";
import { ROLE_LABELS, ROLE_ORDER, type Role } from "@/lib/roles";
import { writeSession, useSession } from "@/lib/session";
import { toast } from "sonner";
import { MoreHorizontal, Plus, Search, Eye, ShieldPlus, KeyRound, Ban, RotateCcw, UserPlus } from "lucide-react";

export function UserManagement() {
  const [session] = useSession();
  const [staff, setStaff] = useState<Staff[]>(STAFF);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const isSuperAdmin = session.role === "super_admin";

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return staff;
    return staff.filter((u) =>
      [u.name, u.email, u.department, ROLE_LABELS[u.role]].some((f) => f.toLowerCase().includes(s)),
    );
  }, [staff, q]);

  const setRole = (id: string, role: Role) => {
    setStaff((cur) => cur.map((u) => (u.id === id ? { ...u, role } : u)));
    toast.success("Role updated");
  };
  const toggleActive = (id: string) => {
    setStaff((cur) => cur.map((u) => (u.id === id ? { ...u, active: !u.active } : u)));
    toast.success("Account status changed");
  };
  const resetPassword = (u: Staff) => toast.success(`Password reset link sent to ${u.email}`);
  const impersonate = (u: Staff) => {
    writeSession({
      userId: u.id, name: u.name, role: u.role,
      impersonatingFromId: session.userId, impersonatingFromName: session.name,
    });
    toast.info(`Now viewing as ${u.name}`);
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-sm text-primary font-medium uppercase tracking-wider">User Management</p>
          <h1 className="text-2xl md:text-3xl font-bold text-secondary">Staff Accounts</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isSuperAdmin
              ? "Create, suspend, promote and impersonate users. Every action is audited."
              : "View staff. Account changes are restricted to Super Admin."}
          </p>
        </div>
        {isSuperAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
                <Plus className="h-4 w-4 mr-2" /> New Account
              </Button>
            </DialogTrigger>
            <NewAccountDialog onCreate={(u) => { setStaff((c) => [u, ...c]); setOpen(false); }} />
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
          <CardDescription>{filtered.length} of {staff.length} staff</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  {isSuperAdmin && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isSuperAdmin ? 5 : 4} className="py-12 text-center text-muted-foreground">
                      No staff match your search.
                    </TableCell>
                  </TableRow>
                ) : filtered.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium">{u.name}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </TableCell>
                    <TableCell>{u.department}</TableCell>
                    <TableCell>
                      {isSuperAdmin ? (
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
                      {u.active ? (
                        <Badge className="bg-[color:var(--color-status-present)]/15 text-[color:var(--color-status-present)] border-[color:var(--color-status-present)]/30">Active</Badge>
                      ) : (
                        <Badge className="bg-[color:var(--color-status-absent)]/15 text-[color:var(--color-status-absent)] border-[color:var(--color-status-absent)]/30">Suspended</Badge>
                      )}
                    </TableCell>
                    {isSuperAdmin && (
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuLabel>Manage</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => impersonate(u)}>
                              <Eye className="h-4 w-4 mr-2" /> View as {u.name.split(" ")[0]}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setRole(u.id, "super_admin")}>
                              <ShieldPlus className="h-4 w-4 mr-2" /> Promote to Super Admin
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => resetPassword(u)}>
                              <KeyRound className="h-4 w-4 mr-2" /> Reset password
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {u.active ? (
                              <DropdownMenuItem onClick={() => toggleActive(u.id)} className="text-destructive focus:text-destructive">
                                <Ban className="h-4 w-4 mr-2" /> Suspend account
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => toggleActive(u.id)}>
                                <RotateCcw className="h-4 w-4 mr-2" /> Reactivate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function NewAccountDialog({ onCreate }: { onCreate: (u: Staff) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("Sales");
  const [role, setRole] = useState<Role>("staff");

  const submit = () => {
    if (!name || !email) { toast.error("Full name and email are required"); return; }
    const id = `u-${Math.floor(Math.random() * 9000) + 1000}`;
    onCreate({ id, name, email, department: department as Staff["department"], role, active: true });
    toast.success("Account created — one-time login link sent");
    setName(""); setEmail("");
  };

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-primary" /> Create staff account</DialogTitle>
        <DialogDescription>A one-time login link is sent to the staff email. They must change password on first login.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aisha Bello" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="aisha@edenshelters.ng" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Department</Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Executive","Sales","Operations","Finance","HR","Legal","Marketing"].map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ROLE_ORDER.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button onClick={submit} className="bg-primary text-primary-foreground hover:bg-primary/90">Create account</Button>
      </DialogFooter>
    </DialogContent>
  );
}
