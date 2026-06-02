import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTasks } from "@/lib/tasksStore";
import { STAFF, type TaskItem } from "@/lib/mockData";
import { useSession } from "@/lib/session";
import { toast } from "sonner";
import { Plus, ClipboardList, Trash2, ArrowRight } from "lucide-react";

const STATUSES: TaskItem["status"][] = ["Not Started", "In Progress", "Completed", "Overdue"];
const PRIORITIES: TaskItem["priority"][] = ["Low", "Medium", "High"];

const PRIORITY_COLOR: Record<TaskItem["priority"], string> = {
  Low: "bg-muted text-secondary",
  Medium: "bg-[color:var(--color-status-incomplete)] text-secondary",
  High: "bg-destructive text-destructive-foreground",
};

const STATUS_COLOR: Record<TaskItem["status"], string> = {
  "Not Started": "bg-muted text-secondary",
  "In Progress": "bg-primary/20 text-secondary",
  "Completed": "bg-[color:var(--color-status-present)] text-white",
  "Overdue": "bg-destructive text-destructive-foreground",
};

export function TasksPage() {
  const [s] = useSession();
  const { tasks, create, update, remove } = useTasks();
  const [filter, setFilter] = useState<"all" | "mine">(
    s.role === "staff" || s.role === "secretary" ? "mine" : "all",
  );
  const [prioFilter, setPrioFilter] = useState<"all" | TaskItem["priority"]>("all");

  const canManage = ["super_admin", "executive", "hr_admin", "team_lead"].includes(s.role);

  const visible = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === "mine" && t.assignee !== s.userId) return false;
      if (prioFilter !== "all" && t.priority !== prioFilter) return false;
      return true;
    });
  }, [tasks, filter, prioFilter, s.userId]);

  const grouped = useMemo(() => {
    const m: Record<TaskItem["status"], TaskItem[]> = {
      "Not Started": [], "In Progress": [], "Completed": [], "Overdue": [],
    };
    visible.forEach((t) => m[t.status].push(t));
    return m;
  }, [visible]);

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-sm text-primary font-medium uppercase tracking-wider">Operations</p>
          <h1 className="text-2xl md:text-3xl font-bold text-secondary">Tasks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Assign work, track progress, and keep deliverables moving across departments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={prioFilter} onValueChange={(v) => setPrioFilter(v as typeof prioFilter)}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
          {canManage && <CreateTaskDialog onCreate={create} />}
        </div>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
        <TabsList>
          <TabsTrigger value="mine">My Tasks</TabsTrigger>
          {canManage && <TabsTrigger value="all">All Tasks</TabsTrigger>}
        </TabsList>

        <TabsContent value={filter} className="space-y-6 mt-6">
          <Kpis tasks={visible} />

          <Card>
            <CardHeader>
              <CardTitle>Board</CardTitle>
              <CardDescription>Move a task forward when status changes.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                {STATUSES.map((st) => (
                  <Column
                    key={st}
                    status={st}
                    items={grouped[st]}
                    onAdvance={(t) => {
                      const idx = STATUSES.indexOf(t.status);
                      const next = STATUSES[Math.min(idx + 1, 2)];
                      update(t.id, { status: next });
                      toast.success(`Moved to ${next}`);
                    }}
                    onRemove={(id) => {
                      if (!canManage) return;
                      remove(id);
                      toast.success("Task removed");
                    }}
                    canManage={canManage}
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>All entries</CardTitle>
              <CardDescription>Tabular view</CardDescription>
            </CardHeader>
            <CardContent>
              {visible.length === 0 ? (
                <Empty />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Assignee</TableHead>
                      <TableHead>Due</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((t) => {
                      const a = STAFF.find((x) => x.id === t.assignee);
                      return (
                        <TableRow key={t.id}>
                          <TableCell className="font-medium">{t.title}</TableCell>
                          <TableCell>{a?.name ?? "—"}</TableCell>
                          <TableCell>{t.due}</TableCell>
                          <TableCell><Badge className={PRIORITY_COLOR[t.priority]}>{t.priority}</Badge></TableCell>
                          <TableCell><Badge className={STATUS_COLOR[t.status]}>{t.status}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Kpis({ tasks }: { tasks: TaskItem[] }) {
  const data = [
    { label: "Open", value: tasks.filter((t) => t.status !== "Completed").length },
    { label: "In progress", value: tasks.filter((t) => t.status === "In Progress").length },
    { label: "Overdue", value: tasks.filter((t) => t.status === "Overdue").length, danger: true },
    { label: "Completed", value: tasks.filter((t) => t.status === "Completed").length },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {data.map((d) => (
        <Card key={d.label} className={d.danger && d.value > 0 ? "border-destructive" : undefined}>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{d.label}</p>
            <p className="text-2xl font-bold text-secondary">{d.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function Column({
  status, items, onAdvance, onRemove, canManage,
}: {
  status: TaskItem["status"];
  items: TaskItem[];
  onAdvance: (t: TaskItem) => void;
  onRemove: (id: string) => void;
  canManage: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 min-h-[200px]">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-secondary">{status}</span>
        <Badge variant="secondary">{items.length}</Badge>
      </div>
      <div className="space-y-2">
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">Empty</p>
        ) : (
          items.map((t) => {
            const a = STAFF.find((x) => x.id === t.assignee);
            return (
              <div key={t.id} className="bg-card border border-border rounded-md p-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{t.title}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {a?.name ?? "—"} · Due {t.due}
                    </div>
                  </div>
                  <Badge className={`${PRIORITY_COLOR[t.priority]} text-[10px] px-1.5 py-0`}>
                    {t.priority}
                  </Badge>
                </div>
                {(status !== "Completed") && (
                  <div className="flex gap-1 mt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs flex-1"
                      onClick={() => onAdvance(t)}
                    >
                      <ArrowRight className="h-3 w-3 mr-1" /> Advance
                    </Button>
                    {canManage && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0"
                        onClick={() => onRemove(t.id)}
                        aria-label="Remove task"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="text-center py-12">
      <ClipboardList className="h-10 w-10 mx-auto text-muted-foreground" />
      <p className="mt-3 text-sm text-muted-foreground">No tasks match your filters.</p>
    </div>
  );
}

function CreateTaskDialog({
  onCreate,
}: { onCreate: (t: Omit<TaskItem, "id" | "status">) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [assignee, setAssignee] = useState(STAFF[0]?.id ?? "");
  const [due, setDue] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<TaskItem["priority"]>("Medium");

  const submit = () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    onCreate({ title: title.trim(), assignee, due, priority });
    toast.success("Task created");
    setOpen(false);
    setTitle(""); setDesc("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-2" />New Task</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
          <DialogDescription>Assign a deliverable with a clear owner and due date.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="t-title">Title</Label>
            <Input id="t-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Site inspection — Maitama" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-desc">Details (optional)</Label>
            <Textarea id="t-desc" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Assignee</Label>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAFF.filter((s) => s.active).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as TaskItem["priority"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label htmlFor="t-due">Due date</Label>
              <Input id="t-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
