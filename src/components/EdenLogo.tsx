import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";

export function EdenLogo({
  variant = "full",
  className,
}: {
  variant?: "full" | "mark";
  className?: string;
}) {
  if (variant === "mark") {
    return <img src={logo} alt="Eden Shelters" className={cn("h-8 w-8 object-contain", className)} />;
  }
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <img src={logo} alt="" aria-hidden="true" className="h-9 w-9 object-contain shrink-0" />
      <div className="leading-tight min-w-0">
        <div className="font-bold text-primary tracking-tight text-sm">Eden Shelters</div>
        <div className="text-[11px] text-muted-foreground truncate">Staff Portal</div>
      </div>
    </div>
  );
}
