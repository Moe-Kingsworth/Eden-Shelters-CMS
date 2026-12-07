import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, ScrollText, ClipboardCheck, ClipboardList,
  CalendarDays, BarChart3, FileText, Bell, LogOut, ChevronDown,
  Wallet, Banknote, Settings as SettingsIcon, Menu, Home, UserCircle2,
} from "lucide-react";
import { EdenLogo } from "@/components/EdenLogo";
import { AccountNotConfigured } from "@/components/AccountNotConfigured";
import { NAV_BY_ROLE, ROLE_LABELS, ROLE_HOME } from "@/lib/roles";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Users, ScrollText, ClipboardCheck, ClipboardList,
  CalendarDays, BarChart3, FileText, Wallet, Banknote, Settings: SettingsIcon, Home,
};

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, role, roles, loading, error, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useRouterState({ select: (s) => s.location.pathname });

  const nav = role ? NAV_BY_ROLE[role] : [];

  const name = profile?.full_name ?? "—";

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    navigate({ to: "/auth" });
  };

  // A signed-in user with no recognised role is a misconfiguration. Surface it
  // rather than rendering staff navigation with a blank name.
  if (!loading && user && (error || !role)) {
    return (
      <AccountNotConfigured
        email={profile?.email ?? user.email}
        reason={error ? "lookup-error" : "no-role"}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-64 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="px-5 py-5 border-b border-sidebar-border">
          <EdenLogo />
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {nav.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active = location === item.to;
            return (
              <Link key={item.label + item.to} to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60"
                }`}>
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="px-4 py-4 border-t border-sidebar-border text-xs text-sidebar-foreground/60">
          v0.2 · Phase 3
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-card border-b border-border flex items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            {/* Mobile drawer */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0 bg-sidebar text-sidebar-foreground">
                <SheetHeader className="px-5 py-4 border-b border-sidebar-border">
                  <SheetTitle className="text-left"><EdenLogo /></SheetTitle>
                </SheetHeader>
                <nav className="p-3 space-y-1">
                  {nav.map((item) => {
                    const Icon = ICONS[item.icon] ?? LayoutDashboard;
                    const active = location === item.to;
                    return (
                      <Link key={item.label + item.to} to={item.to}
                        className={`flex items-center gap-3 px-3 py-3 rounded-md text-sm min-h-11 ${
                          active ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "text-sidebar-foreground/85"
                        }`}>
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                  <button onClick={handleSignOut}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-md text-sm min-h-11 text-sidebar-foreground/85 hover:bg-sidebar-accent/60">
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </nav>
              </SheetContent>
            </Sheet>

            <EdenLogo className="hidden sm:flex" />
            <EdenLogo variant="mark" className="sm:hidden" />
          </div>

          <div className="flex items-center gap-2">
            {!loading && role && (
              <Badge variant="secondary" className="bg-primary/15 text-secondary border-0 hidden sm:inline-flex">
                {ROLE_LABELS[role]}
              </Badge>
            )}
            <Button variant="ghost" size="icon" aria-label="Notifications" className="min-h-11 min-w-11">
              <Bell className="h-5 w-5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-muted min-h-11">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      {initials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden md:block text-left leading-tight">
                    <div className="text-sm font-medium">{name}</div>
                    <div className="text-xs text-muted-foreground">{role ? ROLE_LABELS[role] : ""}</div>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
                <DropdownMenuItem disabled className="opacity-100">
                  <div className="leading-tight">
                    <div className="text-sm font-medium">{name}</div>
                    <div className="text-xs text-muted-foreground">{profile?.email}</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {roles.length > 1 && (
                  <DropdownMenuItem disabled className="text-xs">
                    Roles: {roles.map((r) => ROLE_LABELS[r]).join(", ")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => role && navigate({ to: ROLE_HOME[role] })}>
                  <Home className="h-4 w-4 mr-2" /> My home
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleSignOut}>
                  <LogOut className="h-4 w-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden pb-20 md:pb-0">{children}</main>

        {/* Mobile bottom navigation */}
        <MobileBottomNav role={role} pathname={location} />
      </div>
    </div>
  );
}

function MobileBottomNav({ role, pathname }: { role: ReturnType<typeof useAuth>["role"]; pathname: string }) {
  const home = role ? ROLE_HOME[role] : "/auth";
  // De-duplicate: if the role's home IS the profile route, use a distinct profile target.
  const profileTo = home === "/my-dashboard" ? "/settings" : "/my-dashboard";
  const items = [
    { to: home, label: "Home", icon: Home },
    { to: "/tasks", label: "Tasks", icon: ClipboardList },
    { to: "/attendance", label: "Attendance", icon: ClipboardCheck },
    { to: "/leave", label: "Requests", icon: CalendarDays },
    { to: profileTo, label: "Profile", icon: UserCircle2 },
  ];
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border h-16 flex items-stretch justify-around">
      {items.map((item, idx) => {
        const Icon = item.icon;
        // Only one item is ever active: the first item whose target exactly matches the current path.
        const firstMatchIdx = items.findIndex((it) => it.to === pathname);
        const active = firstMatchIdx === idx;
        return (
          <Link key={item.label} to={item.to}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] min-h-11 ${
              active ? "text-primary font-medium" : "text-muted-foreground"
            }`}>
            <Icon className="h-5 w-5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
