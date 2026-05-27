import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AUDIT_LOG } from "@/lib/mockData";
import { ROLE_LABELS } from "@/lib/roles";
import { useSession } from "@/lib/session";

export function AuditLogPage() {
  const [s] = useSession();
  if (s.role !== "super_admin") {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Restricted</CardTitle>
            <CardDescription>The audit log is visible to Super Admins only.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }
  return (
    <div className="p-6 md:p-8 space-y-6 max-w-5xl mx-auto">
      <div>
        <p className="text-sm text-primary font-medium uppercase tracking-wider">Audit Log</p>
        <h1 className="text-2xl md:text-3xl font-bold text-secondary">System Activity</h1>
        <p className="text-sm text-muted-foreground mt-1">Every privileged action across the platform.</p>
      </div>
      <Card>
        <CardContent className="p-0">
          <ul className="divide-y divide-border">
            {AUDIT_LOG.map((e) => (
              <li key={e.id} className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                <div>
                  <div className="font-medium">{e.action}</div>
                  <div className="text-sm text-muted-foreground">
                    By <span className="text-foreground">{e.actor}</span> · {ROLE_LABELS[e.actorRole]}
                    {e.target && <> · target: <span className="text-foreground">{e.target}</span></>}
                  </div>
                  {e.reason && <div className="text-xs italic mt-1 text-muted-foreground">Reason: {e.reason}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{new Date(e.timestamp).toLocaleString()}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
