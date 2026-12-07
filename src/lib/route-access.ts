import type { Role } from "@/lib/roles";

/**
 * Roles allowed to reach role-gated routes. Keep this in sync with
 * `NAV_BY_ROLE` in `src/lib/roles.ts` — the nav already hides these entries
 * from roles that should not see them, and the route guard must not be weaker
 * than the UI.
 *
 * These are defence-in-depth: the server functions and RLS policies remain the
 * authoritative authorization boundary.
 */
export const ROUTE_ALLOWED_ROLES: Record<string, Role[]> = {
  // Super Admin console. HR and secretaries get the read-only staff list;
  // account mutations are separately restricted to Super Admin server-side.
  "/users": ["super_admin", "hr_admin", "secretary"],
  // Audit trail: only roles whose nav exposes it / whose RLS policy allows it.
  "/audit": ["super_admin", "admin"],
  "/settings": ["super_admin", "admin"],
};

/** Does any of `roles` grant access to `pathname`? Unknown paths are allowed. */
export function canAccessRoute(pathname: string, roles: Role[]): boolean {
  const allowed = ROUTE_ALLOWED_ROLES[pathname];
  if (!allowed) return true;
  return roles.some((role) => allowed.includes(role));
}
