import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { primaryRole, type Role } from "@/lib/roles";

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  employee_id: string | null;
  designation: string | null;
  department: string | null;
  employment_status: string;
  last_login: string | null;
  active: boolean;
  suspended: boolean;
};

export type AuthState = {
  user: User | null;
  profile: Profile | null;
  roles: Role[];
  role: Role;
  loading: boolean;
  hasRole: (r: Role | Role[]) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const hydrate = async (u: User | null) => {
    setUser(u);
    if (!u) {
      setProfile(null);
      setRoles([]);
      setLoading(false);
      return;
    }
    const [{ data: p }, { data: r }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", u.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", u.id),
    ]);
    setProfile((p as Profile | null) ?? null);
    setRoles(((r ?? []) as { role: Role }[]).map((x) => x.role));
    setLoading(false);
  };

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) hydrate(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      // Defer to avoid deadlocks per Supabase guidance.
      setTimeout(() => {
        if (mounted) hydrate(session?.user ?? null);
      }, 0);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const role = primaryRole(roles);
  const hasRole = (r: Role | Role[]) => {
    const list = Array.isArray(r) ? r : [r];
    return roles.some((x) => list.includes(x));
  };
  const refresh = async () => {
    const { data } = await supabase.auth.getUser();
    await hydrate(data.user);
  };
  const signOut = async () => {
    await supabase.from("audit_logs").insert({ actor_id: user?.id, action: "user.logout" });
    await supabase.auth.signOut();
  };

  return { user, profile, roles, role, loading, hasRole, refresh, signOut };
}
