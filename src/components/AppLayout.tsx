import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  ScrollText,
  ClipboardCheck,
  ClipboardList,
  CalendarDays,
  BarChart3,
  FileText,
  Bell,
  LogOut,
  ChevronDown,
} from "lucide-react";
import logo from "@/assets/logo.png";
import { NAV_BY_ROLE, ROLE_LABELS, ROLE_ORDER, type Role } from "@/lib/roles";
import { useSession, writeSession } from "@/lib/session";
import { STAFF } from "@/lib/mockData";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  ScrollText,
  ClipboardCheck,
  ClipboardList,
  CalendarDays,
  BarChart3,
  FileText,
};

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [session] = useSession();
  const location = useRouterState({ select: (s) => s.location.pathname });
  const nav = NAV_BY_ROLE[session.role];

  const exitImpersonation = () => {
    writeSession({
      userId: session.impersonatingFromId || "u-001",
      name: session.impersonatingFromName || "Adaeze Okafor",
      role: "super_admin",
    });
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside className="hidden md:flex md:w-64 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="px-5 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold">
              ES
            </div>
            <div className="leading-tight">
              <div className="font-bold text-primary tracking-wide">EDENCORE</div>
              <div className="text-xs text-sidebar-foreground/70">Eden Shelters Ltd</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {nav.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active = location === item.to;
            return (
              <Link
                key={item.label + item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="px-4 py-4 border-t border-sidebar-border text-xs text-sidebar-foreground/60">
          v0.1 · Phase 1
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {session.impersonatingFromId && (
          <div className="bg-secondary text-secondary-foreground px-4 py-2 flex items-center justify-between text-sm">
            <span>
              You are viewing as <strong>{session.name}</strong> — read only
            </span>
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent border-secondary-foreground/40 text-secondary-foreground hover:bg-secondary-foreground/10"
              onClick={exitImpersonation}
            >
              Exit
            </Button>
          </div>
        )}

        <header className="h-16 bg-card border-b border-border flex items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Eden Shelters Staff Portal" className="h-9 hidden sm:block" />
            <span className="sm:hidden font-bold text-primary">EDENCORE</span>
          </div>
          <div className="flex items-center gap-2">
            <RoleSwitcher current={session.role} />
            <Button variant="ghost" size="icon" aria-label="Notifications">
              <Bell className="h-5 w-5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-muted">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      {initials(session.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden md:block text-left leading-tight">
                    <div className="text-sm font-medium">{session.name}</div>
                    <div className="text-xs text-muted-foreground">{ROLE_LABELS[session.role]}</div>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Signed in</DropdownMenuLabel>
                <DropdownMenuItem disabled>{session.name}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => writeSession({ userId: "u-001", name: "Adaeze Okafor", role: "super_admin" })}>
                  <LogOut className="h-4 w-4 mr-2" /> Reset session
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}

function RoleSwitcher({ current }: { current: Role }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Badge variant="secondary" className="bg-primary/15 text-secondary border-0">
            Demo
          </Badge>
          {ROLE_LABELS[current]}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Switch role (demo)</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {ROLE_ORDER.map((r) => {
          const sample = STAFF.find((s) => s.role === r) ?? STAFF[0];
          return (
            <DropdownMenuItem
              key={r}
              onClick={() =>
                writeSession({ userId: sample.id, name: sample.name, role: r })
              }
            >
              {ROLE_LABELS[r]}
              <span className="ml-auto text-xs text-muted-foreground">{sample.name.split(" ")[0]}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
