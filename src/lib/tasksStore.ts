import { useEffect, useState } from "react";
import { TASKS, type TaskItem } from "./mockData";

const KEY = "edencore.tasks.v1";

function load(): TaskItem[] {
  if (typeof window === "undefined") return TASKS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return TASKS;
    return JSON.parse(raw) as TaskItem[];
  } catch {
    return TASKS;
  }
}

function save(items: TaskItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("edencore:tasks"));
}

export function useTasks(): {
  tasks: TaskItem[];
  create: (t: Omit<TaskItem, "id" | "status"> & { status?: TaskItem["status"] }) => void;
  update: (id: string, patch: Partial<TaskItem>) => void;
  remove: (id: string) => void;
} {
  const [tasks, setTasks] = useState<TaskItem[]>(TASKS);
  useEffect(() => {
    setTasks(load());
    const sync = () => setTasks(load());
    window.addEventListener("edencore:tasks", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("edencore:tasks", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return {
    tasks,
    create: (t) => {
      const next: TaskItem = {
        id: `t-${Date.now().toString(36)}`,
        status: t.status ?? "Not Started",
        ...t,
      };
      save([next, ...tasks]);
    },
    update: (id, patch) => save(tasks.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    remove: (id) => save(tasks.filter((x) => x.id !== id)),
  };
}
