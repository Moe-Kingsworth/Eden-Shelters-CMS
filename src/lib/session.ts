import { useEffect, useState } from "react";
import type { Role } from "./roles";

const KEY = "edencore.session.v1";

export type Session = {
  userId: string;
  name: string;
  role: Role;
  impersonatingFromId?: string;
  impersonatingFromName?: string;
};

const DEFAULT: Session = {
  userId: "u-001",
  name: "Adaeze Okafor",
  role: "super_admin",
};

export function readSession(): Session {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    return { ...DEFAULT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT;
  }
}

export function writeSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new CustomEvent("edencore:session"));
}

export function useSession(): [Session, (s: Session) => void] {
  const [s, setS] = useState<Session>(DEFAULT);
  useEffect(() => {
    setS(readSession());
    const onChange = () => setS(readSession());
    window.addEventListener("edencore:session", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("edencore:session", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  return [s, writeSession];
}
