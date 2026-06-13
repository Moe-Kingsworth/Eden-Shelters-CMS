import { useEffect, useState } from "react";

function periodOfDay(date: Date): "Morning" | "Afternoon" | "Evening" {
  const h = date.getHours();
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  return "Evening";
}

function firstName(fullName: string | null | undefined): string {
  if (!fullName) return "there";
  const trimmed = fullName.trim();
  if (!trimmed) return "there";
  return trimmed.split(/\s+/)[0];
}

/** Returns "Good Morning, Moses 👋" — refreshes if the period of day changes. */
export function useGreeting(fullName: string | null | undefined): string {
  const [period, setPeriod] = useState(() => periodOfDay(new Date()));
  useEffect(() => {
    const tick = () => setPeriod(periodOfDay(new Date()));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return `Good ${period}, ${firstName(fullName)} 👋`;
}
