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
import { useTasks } from "@/lib/tasksStore";
import { STAFF, type TaskItem } from "@/lib/mockData";
import { useAuth } from "@/hooks/use-auth";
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
  const { can, profile } = useAuth();
  const canCreate = can("tasks.create");
  const canDelete = can("tasks.delete");
  const canViewAll = can(["tasks.view_all", "tasks.assign", "tasks.edit"]);
  const canComplete = can("tasks.complete");
  const myId = profile?.id ?? "";

  const { tasks, create, update, remove } = useTasks();
  const [filter, setFilter] = useState<"all" | "mine">(canViewAll ? "all" : "mine");
  const [prioFilter, setPrioFilter] = useState<"all" | TaskItem["priority"]>("all");

  const visible = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === "mine" && t.assignee !== myId) return false;
      if (prioFilter !== "all" && t.priority !== prioFilter) return false;
      return true;
    });
  }, [tasks, filter, prioFilter, myId]);

  const grouped = useMemo(() => {
    const m: Record<TaskItem["status"], TaskItem[]> = {
      "Not Started": [], "In Progress": [], "Completed": [], "Overdue": [],
    };
    visible.forEach((t) => m[t.status].push(t));
    return m;
  }, [visible]);

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs text-primary font-medium uppercase tracking-wider">Operations</p>
          <h1 className="text-xl md:text-3xl font-bold text-secondary">Tasks</h1>
          <p className="text-sm text-muted-foreground">
            Assign work, track progress, and keep deliverables moving.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={prioFilter} onValueChange={(v) => setPrioFilter(v as typeof prioFilter)}>
            <SelectTrigger className="w-full md:w-[160px] min-h-11"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
          {canCreate && <CreateTaskDialog onCreate={create} />}
        </div>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
        <TabsList>
          <TabsTrigger value="mine">My Tasks</TabsTrigger>
          {canViewAll && <TabsTrigger value="all">All Tasks</TabsTrigger>}
        </TabsList>

        <TabsContent value={filter} className="space-y-5 mt-4">
          <Kpis tasks={visible} />

          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">Board</CardTitle>
              <CardDescription>Move a task forward when status changes.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {STATUSES.map((st) => (
                  <Column
                    key={st}
                    status={st}
                    items={grouped[st]}
                    onAdvance={(t) => {
                      if (!canComplete && t.assignee !== myId) return;
                      const idx = STATUSES.indexOf(t.status);
                      const next = STATUSES[Math.min(idx + 1, 2)];
                      update(t.id, { status: next });
                      toast.success(`Moved to ${next}`);
                    }}
                    onRemove={(id) => {
                      if (!canDelete) return;
                      remove(id);
                      toast.success("Task removed");
                    }}
                    canDelete={canDelete}
                    canAdvance={(t) => canComplete || t.assignee === myId}
                  />
                ))}
              </div>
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
    { label: "Done", value: tasks.filter((t) => t.status === "Completed").length },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {data.map((d) => (
        <Card key={d.label} className={d.danger && d.value > 0 ? "border-destructive" : undefined}>
          <CardContent className="p-3 md:p-4">
            <p className="text-[10px] md:text-xs uppercase tracking-wider text-muted-foreground">{d.label}</p>
            <p className="text-xl md:text-2xl font-bold text-secondary">{d.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function Column({
  status, items, onAdvance, onRemove, canDelete, canAdvance,
}: {
  status: TaskItem["status"];
  items: TaskItem[];
  onAdvance: (t: TaskItem) => void;
  onRemove: (id: string) => void;
  canDelete: boolean;
  canAdvance: (t: TaskItem) => boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 min-h-[160px]">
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
                    {canAdvance(t) && (
                      <Button size="sm" variant="outline" className="h-9 text-xs flex-1"
                        onClick={() => onAdvance(t)}>
                        <ArrowRight className="h-3 w-3 mr-1" /> Advance
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="ghost" className="h-9 w-9 p-0"
                        onClick={() => onRemove(t.id)} aria-label="Remove task">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                )}
                <Badge className={`${STATUS_COLOR[t.status]} text-[10px] mt-2`}>{t.status}</Badge>
              </div>
            );
          })
        )}
      </div>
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
    if (!title.trim()) { toast.error("Title is required"); return; }
    onCreate({ title: title.trim(), assignee, due, priority });
    toast.success("Task created");
    setOpen(false);
    setTitle(""); setDesc("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="min-h-11"><Plus className="h-4 w-4 mr-2" />New Task</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
          <DialogDescription>Assign a deliverable with a clear owner.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="t-title">Title</Label>
            <Input id="t-title" value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Site inspection — Maitama" className="min-h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-desc">Details (optional)</Label>
            <Textarea id="t-desc" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Assignee</Label>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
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
                <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label htmlFor="t-due">Due date</Label>
              <Input id="t-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="min-h-11" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} className="min-h-11">Cancel</Button>
          <Button onClick={submit} className="min-h-11">Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Suppress unused-icon lint
void ClipboardList;
