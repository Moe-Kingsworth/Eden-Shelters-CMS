import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Check, X, Upload, Send, Banknote, Lock } from "lucide-react";

type ExpenseStatus = "Pending" | "Approved" | "Rejected" | "Released";
type Expense = {
  id: string;
  requester: string;
  category: "Travel" | "Supplies" | "Utilities" | "Other";
  amount: number;
  description: string;
  status: ExpenseStatus;
  createdAt: string;
};

const SEED: Expense[] = [
  { id: "ex-001", requester: "Ngozi Eze", category: "Supplies", amount: 42500, description: "Office printer toner", status: "Pending", createdAt: "2026-06-08" },
  { id: "ex-002", requester: "Tunde Bello", category: "Travel", amount: 88000, description: "Site visit — Abuja", status: "Approved", createdAt: "2026-06-05" },
  { id: "ex-003", requester: "Amaka Obi", category: "Utilities", amount: 120000, description: "Diesel for generator", status: "Released", createdAt: "2026-06-01" },
];

const STATUS_STYLES: Record<ExpenseStatus, string> = {
  Pending: "bg-[color:var(--color-status-incomplete)]/15 text-[color:var(--color-status-incomplete)] border-[color:var(--color-status-incomplete)]/30",
  Approved: "bg-primary/15 text-primary border-primary/30",
  Rejected: "bg-[color:var(--color-status-absent)]/15 text-[color:var(--color-status-absent)] border-[color:var(--color-status-absent)]/30",
  Released: "bg-[color:var(--color-status-present)]/15 text-[color:var(--color-status-present)] border-[color:var(--color-status-present)]/30",
};

const NGN = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

export function FinancePage() {
  const { can, profile } = useAuth();
  const canRequest = can("finance.request_expense");
  const canViewAll = can(["finance.view_all_requests", "finance.manage"]);
  const canApprove = can("finance.approve");
  const canReject = can("finance.reject");
  const canRelease = can("finance.release_funds");
  const me = profile?.full_name ?? "";

  const [items, setItems] = useState<Expense[]>(SEED);

  const mine = useMemo(() => items.filter((x) => x.requester === me), [items, me]);
  const pending = useMemo(() => items.filter((x) => x.status === "Pending"), [items]);
  const approved = useMemo(() => items.filter((x) => x.status === "Approved"), [items]);

  const setStatus = (id: string, status: ExpenseStatus) => {
    setItems((c) => c.map((x) => (x.id === id ? { ...x, status } : x)));
    toast.success(`Marked ${status.toLowerCase()}`);
  };

  const showQueue = canViewAll || canApprove || canReject || canRelease;
  const totalPending = pending.reduce((s, x) => s + x.amount, 0);
  const totalApproved = approved.reduce((s, x) => s + x.amount, 0);

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-6xl mx-auto">
      <div className="space-y-2">
        <p className="text-xs text-primary font-medium uppercase tracking-wider">Finance</p>
        <h1 className="text-xl md:text-3xl font-bold text-secondary">Finance Workflows</h1>
        <p className="text-sm text-muted-foreground">Expense requests, approvals, and fund release.</p>
      </div>

      {showQueue && (
        <div className="grid grid-cols-2 gap-3">
          <Card><CardContent className="p-3 md:p-4">
            <p className="text-[10px] md:text-xs uppercase tracking-wider text-muted-foreground">Pending</p>
            <p className="text-lg md:text-2xl font-bold text-secondary">{NGN.format(totalPending)}</p>
            <p className="text-xs text-muted-foreground">{pending.length} request(s)</p>
          </CardContent></Card>
          <Card><CardContent className="p-3 md:p-4">
            <p className="text-[10px] md:text-xs uppercase tracking-wider text-muted-foreground">Approved · awaiting release</p>
            <p className="text-lg md:text-2xl font-bold text-secondary">{NGN.format(totalApproved)}</p>
            <p className="text-xs text-muted-foreground">{approved.length} request(s)</p>
          </CardContent></Card>
        </div>
      )}

      <Tabs defaultValue={showQueue ? "queue" : "mine"}>
        <TabsList className="w-full grid grid-cols-3 md:inline-flex md:w-auto">
          {canRequest && <TabsTrigger value="new">New</TabsTrigger>}
          <TabsTrigger value="mine">My Requests</TabsTrigger>
          {showQueue && <TabsTrigger value="queue">Queue</TabsTrigger>}
        </TabsList>

        {canRequest && (
          <TabsContent value="new" className="mt-4">
            <NewExpense me={me} onSubmit={(x) => setItems((c) => [x, ...c])} />
          </TabsContent>
        )}

        <TabsContent value="mine" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">My Requests</CardTitle>
              <CardDescription>{mine.length} total</CardDescription>
            </CardHeader>
            <CardContent className="p-0 md:p-6 md:pt-0">
              {mine.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No requests yet.</p>
              ) : (
                <ExpenseList items={mine} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {showQueue && (
          <TabsContent value="queue" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base md:text-lg">All Requests</CardTitle>
                <CardDescription>{items.length} total</CardDescription>
              </CardHeader>
              <CardContent className="p-0 md:p-6 md:pt-0">
                <div className="divide-y divide-border">
                  {items.map((x) => (
                    <div key={x.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{x.requester}</div>
                          <div className="text-xs text-muted-foreground">{x.category} · {x.createdAt}</div>
                        </div>
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[x.status]}`}>{x.status}</span>
                      </div>
                      <p className="text-sm">{x.description}</p>
                      <div className="text-lg font-semibold tabular-nums">{NGN.format(x.amount)}</div>
                      <div className="flex flex-wrap gap-2">
                        {x.status === "Pending" && canReject && (
                          <Button size="sm" variant="outline" className="flex-1 min-h-11 text-destructive border-destructive/40 hover:bg-destructive/10"
                            onClick={() => setStatus(x.id, "Rejected")}>
                            <X className="h-4 w-4 mr-1" /> Reject
                          </Button>
                        )}
                        {x.status === "Pending" && canApprove && (
                          <Button size="sm" className="flex-1 min-h-11 bg-primary text-primary-foreground hover:bg-primary/90"
                            onClick={() => setStatus(x.id, "Approved")}>
                            <Check className="h-4 w-4 mr-1" /> Approve
                          </Button>
                        )}
                        {x.status === "Approved" && canRelease && (
                          <Button size="sm" className="flex-1 min-h-11 bg-secondary text-secondary-foreground hover:bg-secondary/90"
                            onClick={() => setStatus(x.id, "Released")}>
                            <Banknote className="h-4 w-4 mr-1" /> Release funds
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {!canRequest && !showQueue && (
        <Card><CardContent className="p-4 flex items-center gap-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> You don't have permission to use finance workflows.
        </CardContent></Card>
      )}
    </div>
  );
}

function ExpenseList({ items }: { items: Expense[] }) {
  return (
    <div className="divide-y divide-border">
      {items.map((x) => (
        <div key={x.id} className="p-4 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="font-medium text-sm">{x.category} <span className="text-xs text-muted-foreground">· {x.createdAt}</span></div>
            <p className="text-xs text-muted-foreground line-clamp-2">{x.description}</p>
            <div className="text-base font-semibold tabular-nums">{NGN.format(x.amount)}</div>
          </div>
          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[x.status]}`}>{x.status}</span>
        </div>
      ))}
    </div>
  );
}

function NewExpense({ me, onSubmit }: { me: string; onSubmit: (x: Expense) => void }) {
  const { can } = useAuth();
  const canUpload = can("finance.upload_receipts");
  const [category, setCategory] = useState<Expense["category"]>("Supplies");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  const submit = () => {
    const n = Number(amount);
    if (!n || n <= 0) return toast.error("Amount must be greater than zero");
    if (!description.trim()) return toast.error("Description is required");
    onSubmit({
      id: `ex-${Math.floor(Math.random() * 9999)}`,
      requester: me || "Unknown",
      category,
      amount: n,
      description: description.trim(),
      status: "Pending",
      createdAt: new Date().toISOString().slice(0, 10),
    });
    toast.success("Expense submitted");
    setAmount(""); setDescription("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">New Expense Request</CardTitle>
        <CardDescription>Finance will review and approve.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as Expense["category"])}>
              <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(["Travel","Supplies","Utilities","Other"] as const).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="amt">Amount (NGN)</Label>
            <Input id="amt" type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="min-h-11" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="desc">Description</Label>
          <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this for?" rows={3} />
        </div>
        {canUpload && (
          <Button type="button" variant="outline" size="sm" className="min-h-11">
            <Upload className="h-4 w-4 mr-2" /> Attach receipt
          </Button>
        )}
        <Button onClick={submit} className="w-full min-h-11 bg-primary text-primary-foreground hover:bg-primary/90">
          <Send className="h-4 w-4 mr-2" /> Submit request
        </Button>
      </CardContent>
    </Card>
  );
}
