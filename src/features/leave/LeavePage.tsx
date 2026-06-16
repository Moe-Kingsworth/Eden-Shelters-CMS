import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Check, X, Ban } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listLeaveRequests, createLeaveRequest, decideLeaveRequest, cancelLeaveRequest,
  type LeaveType, type LeaveStatus, type LeaveRequestRow,
} from "@/lib/leave.functions";

const TYPES: { value: LeaveType; label: string }[] = [
  { value: "annual", label: "Annual" },
  { value: "sick", label: "Sick" },
  { value: "compassionate", label: "Compassionate" },
  { value: "maternity", label: "Maternity" },
  { value: "paternity", label: "Paternity" },
  { value: "unpaid", label: "Unpaid" },
];

export function LeavePage() {
  const { can } = useAuth();
  const canApprove = can("leave.approve");
  const canReject = can("leave.reject");
  const canViewAll = can(["leave.view_all", "leave.manage"]);
  const canRequest = can("leave.request");
  const showApprovals = canApprove || canReject || canViewAll;

  const qc = useQueryClient();
  const fetchList = useServerFn(listLeaveRequests);
  const submit = useServerFn(createLeaveRequest);
  const decide = useServerFn(decideLeaveRequest);
  const cancel = useServerFn(cancelLeaveRequest);

  const mineQ = useQuery({
    queryKey: ["leave", "mine"],
    queryFn: () => fetchList({ data: { scope: "mine" } }),
  });
  const pendingQ = useQuery({
    queryKey: ["leave", "all", "pending"],
    queryFn: () => fetchList({ data: { scope: "all", status: "pending" } }),
    enabled: showApprovals,
  });

  const submitMut = useMutation({
    mutationFn: submit,
    onSuccess: () => {
      toast.success("Leave request submitted");
      qc.invalidateQueries({ queryKey: ["leave"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Failed to submit"),
  });
  const decideMut = useMutation({
    mutationFn: decide,
    onSuccess: (_, vars) => {
      toast.success(`Request ${vars.data.decision}`);
      qc.invalidateQueries({ queryKey: ["leave"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Failed"),
  });
  const cancelMut = useMutation({
    mutationFn: cancel,
    onSuccess: () => {
      toast.success("Request cancelled");
      qc.invalidateQueries({ queryKey: ["leave"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Failed"),
  });

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-6xl mx-auto">
      <div className="space-y-2">
        <p className="text-xs text-primary font-medium uppercase tracking-wider">Leave</p>
        <h1 className="text-xl md:text-3xl font-bold text-secondary">Leave Management</h1>
        <p className="text-sm text-muted-foreground">Submit requests, track status, and approve.</p>
      </div>

      <Tabs defaultValue={showApprovals ? "approvals" : canRequest ? "submit" : "mine"}>
        <TabsList className="w-full grid grid-cols-3 md:inline-flex md:w-auto">
          {canRequest && <TabsTrigger value="submit">Submit</TabsTrigger>}
          <TabsTrigger value="mine">My History</TabsTrigger>
          {showApprovals && (
            <TabsTrigger value="approvals">
              Approvals
              <Badge variant="secondary" className="ml-1.5">{pendingQ.data?.length ?? 0}</Badge>
            </TabsTrigger>
          )}
        </TabsList>

        {canRequest && (
          <TabsContent value="submit" className="mt-4">
            <SubmitForm
              busy={submitMut.isPending}
              onSubmit={(payload) => submitMut.mutate({ data: payload })}
            />
          </TabsContent>
        )}

        <TabsContent value="mine" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">My Leave Requests</CardTitle>
              <CardDescription>{mineQ.data?.length ?? 0} total</CardDescription>
            </CardHeader>
            <CardContent className="p-0 md:p-6 md:pt-0">
              {mineQ.isLoading ? (
                <SkeletonList />
              ) : (mineQ.data?.length ?? 0) === 0 ? (
                <p className="py-10 text-center text-muted-foreground text-sm">No leave requests yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {mineQ.data!.map((r) => (
                    <MyRequestItem key={r.id} row={r} onCancel={(id) => cancelMut.mutate({ data: { id } })} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {showApprovals && (
          <TabsContent value="approvals" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base md:text-lg">Pending Approvals</CardTitle>
                <CardDescription>{pendingQ.data?.length ?? 0} awaiting decision</CardDescription>
              </CardHeader>
              <CardContent className="p-0 md:p-6 md:pt-0">
                {pendingQ.isLoading ? (
                  <SkeletonList />
                ) : (pendingQ.data?.length ?? 0) === 0 ? (
                  <p className="py-10 text-center text-muted-foreground text-sm">All caught up.</p>
                ) : (
                  <div className="divide-y divide-border">
                    {pendingQ.data!.map((r) => (
                      <ApprovalItem
                        key={r.id}
                        row={r}
                        canApprove={canApprove}
                        canReject={canReject}
                        onDecide={(decision, note) => decideMut.mutate({ data: { id: r.id, decision, note } })}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
    </div>
  );
}

function StatusPill({ status }: { status: LeaveStatus }) {
  const map: Record<LeaveStatus, string> = {
    pending: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
    approved: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
    denied: "bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-300",
    cancelled: "bg-muted-foreground/15 text-muted-foreground border-muted-foreground/20",
  };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${map[status]}`}>
      {status}
    </span>
  );
}

function MyRequestItem({ row, onCancel }: { row: LeaveRequestRow; onCancel: (id: string) => void }) {
  return (
    <div className="p-4 flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <div className="font-medium text-sm capitalize">
          {row.leave_type} <span className="text-xs text-muted-foreground">· {row.days}d</span>
        </div>
        <div className="text-xs text-muted-foreground font-mono">{row.from_date} → {row.to_date}</div>
        <p className="text-xs text-muted-foreground line-clamp-2">{row.reason}</p>
        {row.decision_note && (
          <p className="text-xs text-muted-foreground italic">Note: {row.decision_note}</p>
        )}
      </div>
      <div className="flex flex-col items-end gap-2">
        <StatusPill status={row.status} />
        {row.status === "pending" && (
          <Button size="sm" variant="ghost" onClick={() => onCancel(row.id)}>
            <Ban className="h-3.5 w-3.5 mr-1" /> Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

function ApprovalItem({
  row, canApprove, canReject, onDecide,
}: {
  row: LeaveRequestRow;
  canApprove: boolean;
  canReject: boolean;
  onDecide: (decision: "approved" | "denied", note?: string) => void;
}) {
  const [open, setOpen] = useState<"approve" | "deny" | null>(null);
  const [note, setNote] = useState("");

  const confirm = () => {
    if (open === "deny" && !note.trim()) {
      toast.error("A reason is required when denying");
      return;
    }
    onDecide(open === "approve" ? "approved" : "denied", note.trim() || undefined);
    setOpen(null); setNote("");
  };

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium truncate">{row.user_name}</div>
          <div className="text-xs text-muted-foreground capitalize">
            {row.leave_type} · {row.days} day{row.days === 1 ? "" : "s"} · {row.department ?? "—"}
          </div>
        </div>
        <StatusPill status={row.status} />
      </div>
      <div className="text-xs text-muted-foreground">
        <span className="font-mono">{row.from_date}</span> → <span className="font-mono">{row.to_date}</span>
      </div>
      <p className="text-sm text-foreground/80">{row.reason}</p>
      {(canApprove || canReject) && (
        <div className="flex gap-2">
          {canReject && (
            <Button
              size="sm" variant="outline"
              className="flex-1 min-h-11 text-destructive border-destructive/40 hover:bg-destructive/10"
              onClick={() => setOpen("deny")}
            >
              <X className="h-4 w-4 mr-1" /> Deny
            </Button>
          )}
          {canApprove && (
            <Button
              size="sm"
              className="flex-1 min-h-11 bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setOpen("approve")}
            >
              <Check className="h-4 w-4 mr-1" /> Approve
            </Button>
          )}
        </div>
      )}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{open === "approve" ? "Approve" : "Deny"} leave request</DialogTitle>
            <DialogDescription>
              {row.user_name} — {row.days} day{row.days === 1 ? "" : "s"} ({row.from_date} → {row.to_date})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{open === "deny" ? "Reason (required)" : "Note (optional)"}</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(null)}>Cancel</Button>
            <Button onClick={confirm}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SubmitForm({
  busy, onSubmit,
}: {
  busy: boolean;
  onSubmit: (p: { leave_type: LeaveType; from_date: string; to_date: string; reason: string }) => void;
}) {
  const [leave_type, setType] = useState<LeaveType>("annual");
  const [from_date, setFrom] = useState("");
  const [to_date, setTo] = useState("");
  const [reason, setReason] = useState("");

  const days = useMemo(() => {
    if (!from_date || !to_date) return 0;
    const a = new Date(from_date); const b = new Date(to_date);
    return Math.max(1, Math.round((+b - +a) / 86400000) + 1);
  }, [from_date, to_date]);

  const submit = () => {
    if (!from_date || !to_date || !reason.trim()) {
      toast.error("All fields are required");
      return;
    }
    onSubmit({ leave_type, from_date, to_date, reason });
    setFrom(""); setTo(""); setReason("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">New Leave Request</CardTitle>
        <CardDescription>HR will be notified for review.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Leave type</Label>
          <Select value={leave_type} onValueChange={(v) => setType(v as LeaveType)}>
            <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={from_date} onChange={(e) => setFrom(e.target.value)} className="min-h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={to_date} onChange={(e) => setTo(e.target.value)} className="min-h-11" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reason">Reason</Label>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Brief explanation…" rows={3} />
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Days: <strong className="text-foreground">{days}</strong></span>
        </div>
        <Button onClick={submit} disabled={busy} className="w-full min-h-11 bg-primary text-primary-foreground hover:bg-primary/90">
          {busy ? "Submitting…" : "Submit request"}
        </Button>
      </CardContent>
    </Card>
  );
}
