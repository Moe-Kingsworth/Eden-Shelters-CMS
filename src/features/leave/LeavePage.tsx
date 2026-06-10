import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LEAVE_REQUESTS, type LeaveRequest } from "@/lib/mockData";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Check, X, Upload } from "lucide-react";

export function LeavePage() {
  const { can, profile } = useAuth();
  const canApprove = can("leave.approve");
  const canReject = can("leave.reject");
  const canViewAll = can(["leave.view_all", "leave.manage"]);
  const canRequest = can("leave.request");
  const myId = profile?.id ?? "";
  const myName = profile?.full_name ?? "";

  const [requests, setRequests] = useState<LeaveRequest[]>(LEAVE_REQUESTS);

  const mine = useMemo(
    () => requests.filter((r) => r.staffId === myId || r.staffName === myName),
    [requests, myId, myName],
  );
  const pending = useMemo(() => requests.filter((r) => r.status === "Pending"), [requests]);

  const setStatus = (id: string, status: LeaveRequest["status"]) => {
    setRequests((c) => c.map((r) => (r.id === id ? { ...r, status } : r)));
    toast.success(`Request ${status.toLowerCase()}`);
  };

  const showApprovals = canApprove || canReject || canViewAll;

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-6xl mx-auto">
      <div className="space-y-2">
        <p className="text-xs text-primary font-medium uppercase tracking-wider">Leave</p>
        <h1 className="text-xl md:text-3xl font-bold text-secondary">Leave Management</h1>
        <p className="text-sm text-muted-foreground">
          Submit requests and track balances. HR can approve or deny.
        </p>
      </div>

      <Tabs defaultValue={showApprovals ? "approvals" : canRequest ? "submit" : "mine"}>
        <TabsList className="w-full grid grid-cols-3 md:inline-flex md:w-auto">
          {canRequest && <TabsTrigger value="submit">Submit</TabsTrigger>}
          <TabsTrigger value="mine">My History</TabsTrigger>
          {showApprovals && (
            <TabsTrigger value="approvals">
              Approvals <Badge variant="secondary" className="ml-1.5">{pending.length}</Badge>
            </TabsTrigger>
          )}
        </TabsList>

        {canRequest && (
          <TabsContent value="submit" className="mt-4">
            <SubmitForm
              myId={myId}
              myName={myName}
              onSubmit={(r) => setRequests((c) => [r, ...c])}
            />
          </TabsContent>
        )}

        <TabsContent value="mine" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">My Leave Requests</CardTitle>
              <CardDescription>{mine.length} total</CardDescription>
            </CardHeader>
            <CardContent className="p-0 md:p-6 md:pt-0">
              {mine.length === 0 ? (
                <p className="py-10 text-center text-muted-foreground text-sm">No leave requests yet.</p>
              ) : (
                <RequestList rows={mine} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {showApprovals && (
          <TabsContent value="approvals" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base md:text-lg">Pending Approvals</CardTitle>
                <CardDescription>{pending.length} awaiting decision</CardDescription>
              </CardHeader>
              <CardContent className="p-0 md:p-6 md:pt-0">
                {pending.length === 0 ? (
                  <p className="py-10 text-center text-muted-foreground text-sm">All caught up.</p>
                ) : (
                  <div className="divide-y divide-border">
                    {pending.map((r) => (
                      <div key={r.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{r.staffName}</div>
                            <div className="text-xs text-muted-foreground">{r.type} · {r.days} day{r.days === 1 ? "" : "s"}</div>
                          </div>
                          <StatusPill status={r.status} />
                        </div>
                        <div className="text-xs text-muted-foreground">
                          <span className="font-mono">{r.from}</span> → <span className="font-mono">{r.to}</span>
                        </div>
                        <p className="text-sm text-foreground/80">{r.reason}</p>
                        {(canApprove || canReject) && (
                          <div className="flex gap-2">
                            {canReject && (
                              <Button size="sm" variant="outline" className="flex-1 min-h-11 text-destructive border-destructive/40 hover:bg-destructive/10"
                                onClick={() => setStatus(r.id, "Denied")}>
                                <X className="h-4 w-4 mr-1" /> Deny
                              </Button>
                            )}
                            {canApprove && (
                              <Button size="sm" className="flex-1 min-h-11 bg-primary text-primary-foreground hover:bg-primary/90"
                                onClick={() => setStatus(r.id, "Approved")}>
                                <Check className="h-4 w-4 mr-1" /> Approve
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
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

function StatusPill({ status }: { status: LeaveRequest["status"] }) {
  const map = {
    Pending: "bg-[color:var(--color-status-incomplete)]/15 text-[color:var(--color-status-incomplete)] border-[color:var(--color-status-incomplete)]/30",
    Approved: "bg-[color:var(--color-status-present)]/15 text-[color:var(--color-status-present)] border-[color:var(--color-status-present)]/30",
    Denied: "bg-[color:var(--color-status-absent)]/15 text-[color:var(--color-status-absent)] border-[color:var(--color-status-absent)]/30",
  } as const;
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${map[status]}`}>{status}</span>;
}

function RequestList({ rows }: { rows: LeaveRequest[] }) {
  return (
    <div className="divide-y divide-border">
      {rows.map((r) => (
        <div key={r.id} className="p-4 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="font-medium text-sm">{r.type} <span className="text-xs text-muted-foreground">· {r.days}d</span></div>
            <div className="text-xs text-muted-foreground font-mono">{r.from} → {r.to}</div>
            <p className="text-xs text-muted-foreground line-clamp-2">{r.reason}</p>
          </div>
          <StatusPill status={r.status} />
        </div>
      ))}
    </div>
  );
}

function SubmitForm({
  myId, myName, onSubmit,
}: { myId: string; myName: string; onSubmit: (r: LeaveRequest) => void }) {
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
      staffId: myId, staffName: myName,
      type, from, to, days, reason, status: "Pending",
    });
    toast.success("Leave request submitted");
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
          <Select value={type} onValueChange={(v) => setType(v as LeaveRequest["type"])}>
            <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["Annual","Sick","Compassionate","Maternity"] as const).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-11" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reason">Reason</Label>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Brief explanation…" rows={3} />
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Days: <strong className="text-foreground">{days}</strong></span>
          <Button type="button" variant="outline" size="sm" className="min-h-11">
            <Upload className="h-4 w-4 mr-2" /> Attach
          </Button>
        </div>
        <Button onClick={submit} className="w-full min-h-11 bg-primary text-primary-foreground hover:bg-primary/90">
          Submit request
        </Button>
      </CardContent>
    </Card>
  );
}
