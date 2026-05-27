import { createFileRoute, Link } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { useSession } from "@/lib/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import logo from "@/assets/logo.png";
import { ROLE_LABELS } from "@/lib/roles";

export const Route = createFileRoute("/")({ component: Index });

function Index() {
  const [s] = useSession();
  return (
    <AppLayout>
      <div className="p-6 md:p-10 max-w-6xl mx-auto">
        <div className="flex flex-col items-start gap-6">
          <img src={logo} alt="Eden Shelters" className="h-16" />
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-secondary">
              Welcome to EdenCore
            </h1>
            <p className="mt-2 text-muted-foreground max-w-2xl">
              The internal operations management system for Eden Shelters Limited. You are signed in as{" "}
              <strong className="text-foreground">{s.name}</strong> — {ROLE_LABELS[s.role]}.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full mt-4">
            <QuickCard to="/dashboard" title="Dashboard" desc="Open the dashboard for your role." />
            <QuickCard to="/attendance" title="Attendance" desc="Daily attendance interface." />
            <QuickCard to="/leave" title="Leave" desc="Submit or review leave requests." />
            {s.role === "super_admin" && (
              <>
                <QuickCard to="/users" title="User Management" desc="Create, suspend, promote, impersonate." />
                <QuickCard to="/audit" title="Audit Log" desc="Every system action with timestamps." />
              </>
            )}
          </div>

          <p className="mt-8 text-xs text-muted-foreground">
            Phase 1 UI runs on mock data. Authentication and Lovable Cloud wiring come in Phase 4.
          </p>
        </div>
      </div>
    </AppLayout>
  );
}

function QuickCard({ to, title, desc }: { to: string; title: string; desc: string }) {
  return (
    <Link to={to}>
      <Card className="hover:border-primary transition-colors h-full">
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            {title}
            <ArrowRight className="h-4 w-4 text-primary" />
          </CardTitle>
          <CardDescription>{desc}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}
