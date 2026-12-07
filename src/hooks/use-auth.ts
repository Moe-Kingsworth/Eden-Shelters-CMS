import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { primaryRole, type Role } from "@/lib/roles";
import type { Permission } from "@/lib/permissions";
import { resolveIdentity, type IdentityDb, type Profile } from "@/lib/auth-identity";

export type { Profile } from "@/lib/auth-identity";

export type AuthState = {
  user: User | null;
  profile: Profile | null;
  roles: Role[];
  /** `null` when the user has no recognised role — see `primaryRole`. */
  role: Role | null;
  permissions: Set<Permission>;
  loading: boolean;
  /** Set when the identity lookup failed (as opposed to genuinely missing). */
  error: string | null;
  hasRole: (r: Role | Role[]) => boolean;
  can: (p: Permission | Permission[]) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Set<Permission>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hydrate = async (u: User | null) => {
    setUser(u);
    setError(null);
    if (!u) {
      setProfile(null);
      setRoles([]);
      setPermissions(new Set());
      setLoading(false);
      return;
    }
    try {
      const identity = await resolveIdentity(supabase as unknown as IdentityDb, u.id);
      setProfile(identity.profile);
      setRoles(identity.roles);
      setPermissions(identity.permissions);
    } catch (err) {
      // A failed lookup is a backend problem, not an empty role list. Keep it
      // distinct so the UI does not tell the user to "ask for a role".
      console.error("[auth] failed to resolve identity", err);
      setProfile(null);
      setRoles([]);
      setPermissions(new Set());
      setError(err instanceof Error ? err.message : "Could not load your account.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    // Use `getUser()` (server-validated JWT) rather than trusting the locally
    // stored session object: the role lookup is keyed by this ID.
    const load = async () => {
      const { data } = await supabase.auth.getUser();
      if (mounted) await hydrate(data.user ?? null);
    };
    void load();

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => {
        if (!mounted) return;
        if (!session) {
          void hydrate(null);
          return;
        }
        void supabase.auth.getUser().then(({ data }) => {
          if (mounted) void hydrate(data.user ?? null);
        });
      }, 0);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const role = primaryRole(roles);
  const isSuper = roles.includes("super_admin");
  const hasRole = (r: Role | Role[]) => {
    const list = Array.isArray(r) ? r : [r];
    return roles.some((x) => list.includes(x));
  };
  const can = (p: Permission | Permission[]) => {
    if (isSuper) return true;
    const list = Array.isArray(p) ? p : [p];
    return list.some((x) => permissions.has(x));
  };
  const refresh = async () => {
    const { data } = await supabase.auth.getUser();
    await hydrate(data.user);
  };
  const signOut = async () => {
    await supabase.from("audit_logs").insert({ actor_id: user?.id, action: "user.logout" });
    await supabase.auth.signOut();
  };

  return {
    user,
    profile,
    roles,
    role,
    permissions,
    loading,
    error,
    hasRole,
    can,
    refresh,
    signOut,
  };
}
