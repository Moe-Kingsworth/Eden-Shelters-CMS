import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports — Eden Shelters Staff Portal" }] }),
  component: () => (
    <AppLayout>
      <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Reports</h1>
        <Card><CardHeader><CardTitle className="text-base">Reports</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Cross-module reporting coming in Phase 4.</CardContent></Card>
      </div>
    </AppLayout>
  ),
});
