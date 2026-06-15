import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  label: string;
  value: number | string;
  sub?: string;
  accent?: boolean;
  loading?: boolean;
  className?: string;
};

export function KpiCard({ icon: Icon, label, value, sub, accent, loading, className }: Props) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
        "before:absolute before:inset-0 before:opacity-0 before:transition-opacity hover:before:opacity-100",
        accent
          ? "border-primary/40 before:bg-gradient-to-br before:from-primary/10 before:to-transparent"
          : "before:bg-gradient-to-br before:from-muted/40 before:to-transparent",
        className,
      )}
    >
      <CardContent className="p-4 md:p-5 relative">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] md:text-xs uppercase tracking-wider text-muted-foreground font-medium truncate">
              {label}
            </p>
            {loading ? (
              <Skeleton className="h-7 w-20 mt-1.5" />
            ) : (
              <p className="text-xl md:text-2xl font-bold text-secondary mt-1 truncate">{value}</p>
            )}
            {sub && !loading && (
              <p className="text-[11px] text-muted-foreground mt-1 truncate">{sub}</p>
            )}
          </div>
          <div
            className={cn(
              "h-9 w-9 md:h-10 md:w-10 rounded-full flex items-center justify-center shrink-0",
              accent ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
            )}
          >
            <Icon className="h-4 w-4 md:h-5 md:w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
