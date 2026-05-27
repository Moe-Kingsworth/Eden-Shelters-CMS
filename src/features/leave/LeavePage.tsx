import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LEAVE_REQUESTS, type LeaveRequest } from "@/lib/mockData";
import { useSession } from "@/lib/session";
import { toast } from "sonner";
import { Check, X, Upload } from "lucide-react";

export function LeavePage() {
  const [session] = useSession();
  const canApprove = session.role === "hr_admin" || session.role === "super_admin";

  const [requests, setRequests] = useState<LeaveRequest[]>(LEAVE_REQUESTS);

  const mine = useMemo(() => requests.filter((r) => r.staffId === session.userId), [requests, session.userId]);
  const pending = useMemo(() => requests.filter((r) => r.status === "Pending"), [requests]);

  const setStatus = (id: string, status: LeaveRequest["status"]) => {
    setRequests((c) => c.map((r) => (r.id === id ? { ...r, status } : r)));
    toast.success(`Request ${status.toLowerCase()}`);
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl mx-auto">
      <div>
        <p className="text-sm text-primary font-medium uppercase tracking-wider">Leave</p>
        <h1 className="text-2xl md:text-3xl font-bold text-secondary">Leave Management</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Submit requests and track balances. HR can approve or deny.
        </p>
      </div>

      <Tabs defaultValue={canApprove ? "approvals" : "submit"}>
        <TabsList>
          <TabsTrigger value="submit">Submit Request</TabsTrigger>
          <TabsTrigger value="mine">My History</TabsTrigger>
          {canApprove && <TabsTrigger value="approvals">Approvals <Badge variant="secondary" className="ml-2">{pending.length}</Badge></TabsTrigger>}
        </TabsList>

        <TabsContent value="submit" className="mt-4">
          <SubmitForm onSubmit={(r) => setRequests((c) => [r, ...c])} />
        </TabsContent>

        <TabsContent value="mine" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>My Leave Requests</CardTitle>
              <CardDescription>{mine.length} total</CardDescription>
            </CardHeader>
            <CardContent>
              {mine.length === 0 ? (
                <p className="py-10 text-center text-muted-foreground text-sm">No leave requests yet.</p>
              ) : (
                <RequestTable rows={mine} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {canApprove && (
          <TabsContent value="approvals" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Pending Approvals</CardTitle>
                <CardDescription>{pending.length} awaiting decision</CardDescription>
              </CardHeader>
              <CardContent>
                {pending.length === 0 ? (
                  <p className="py-10 text-center text-muted-foreground text-sm">All caught up.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Staff</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Days</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead className="text-right">Decision</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pending.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium">{r.staffName}</TableCell>
                          <TableCell>{r.type}</TableCell>
                          <TableCell className="text-sm">{r.from} → {r.to}</TableCell>
                          <TableCell>{r.days}</TableCell>
                          <TableCell className="max-w-xs text-sm text-muted-foreground">{r.reason}</TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button size="sm" variant="outline" className="text-destructive border-destructive/40 hover:bg-destructive/10"
                              onClick={() => setStatus(r.id, "Denied")}><X className="h-4 w-4 mr-1" /> Deny</Button>
                            <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90"
                              onClick={() => setStatus(r.id, "Approved")}><Check className="h-4 w-4 mr-1" /> Approve</Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function StatusPill({ status }: { status: LeaveRequest["status"] }) {
  const map = {
    Pending: "bg-[color:var(--color-status-incomplete)]/15 text-[color:var(--color-status-incomplete)] border-[color:var(--color-status-incomplete)]/30",
    Approved: "bg-[color:var(--color-status-present)]/15 text-[color:var(--color-status-present)] border-[color:var(--color-status-present)]/30",
    Denied: "bg-[color:var(--color-status-absent)]/15 text-[color:var(--color-status-absent)] border-[color:var(--color-status-absent)]/30",
  } as const;
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${map[status]}`}>{status}</span>;
}

function RequestTable({ rows }: { rows: LeaveRequest[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Type</TableHead>
          <TableHead>Dates</TableHead>
          <TableHead>Days</TableHead>
          <TableHead>Reason</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.id}>
            <TableCell>{r.type}</TableCell>
            <TableCell className="text-sm">{r.from} → {r.to}</TableCell>
            <TableCell>{r.days}</TableCell>
            <TableCell className="text-sm text-muted-foreground max-w-xs">{r.reason}</TableCell>
            <TableCell><StatusPill status={r.status} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function SubmitForm({ onSubmit }: { onSubmit: (r: LeaveRequest) => void }) {
  const [session] = useSession();
  const [type, setType] = useState<LeaveRequest["type"]>("Annual");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");

  const days = useMemo(() => {
    if (!from || !to) return 0;
    const a = new Date(from); const b = new Date(to);
    return Math.max(1, Math.round((+b - +a) / 86400000) + 1);
  }, [from, to]);

  const submit = () => {
    if (!from || !to || !reason) { toast.error("All fields are required"); return; }
    onSubmit({
      id: `lr-${Math.floor(Math.random() * 9999)}`,
      staffId: session.userId, staffName: session.name,
      type, from, to, days, reason, status: "Pending",
    });
    toast.success("Leave request submitted");
    setFrom(""); setTo(""); setReason("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>New Leave Request</CardTitle>
        <CardDescription>HR/Admin will be notified for review.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label>Leave type</Label>
            <Select value={type} onValueChange={(v) => setType(v as LeaveRequest["type"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(["Annual","Sick","Compassionate","Maternity"] as const).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reason">Reason</Label>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Brief explanation…" rows={3} />
        </div>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="text-sm text-muted-foreground">
            <Button type="button" variant="outline" size="sm"><Upload className="h-4 w-4 mr-2" /> Attach supporting document</Button>
            <span className="ml-3">Days requested: <strong className="text-foreground">{days}</strong></span>
          </div>
          <Button onClick={submit} className="bg-primary text-primary-foreground hover:bg-primary/90">Submit request</Button>
        </div>
      </CardContent>
    </Card>
  );
}
