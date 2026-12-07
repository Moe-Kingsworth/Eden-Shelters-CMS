import {
  canLogin,
  ROLE_DEFAULT_PERMISSIONS,
  type EmploymentStatus,
  type Permission,
} from "@/lib/permissions";
import { ROLE_HOME, ROLE_ORDER, primaryRole, type Role } from "@/lib/roles";

/**
 * Identity resolution for the Staff Portal.
 *
 * The portal was originally written against the schema in `supabase/migrations`
 * (`public.profiles`, `public.user_roles`, `public.user_permissions`). The live
 * Supabase project (educveznypnobejyaial) is the Eden Shelters CMS project and
 * carries the CMS identity schema instead:
 *
 *   public.staff        — one row per staff member, keyed by `user_id` (the
 *                         Supabase Auth UUID)
 *   public.memberships  — one row per user, holding `role`
 *
 * `public.user_roles` does not exist in that project and `public.profiles`
 * exists but its RLS policy recurses infinitely (Postgres 42P17). Both lookups
 * therefore fail, and the old code discarded the errors and treated the result
 * as "no rows" — surfacing "This account has no role assigned" for a perfectly
 * valid Super Admin.
 *
 * This module is the single place that answers "who is this auth user and what
 * role do they have?". It reads the canonical rows by the Supabase Auth user ID
 * (never by email or a secondary application ID), prefers the portal tables when
 * they are available, and falls back to the CMS tables only when the portal
 * tables are absent/incompatible. Genuine lookup failures are raised rather than
 * being reported as a missing role.
 */

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  employee_id: string | null;
  designation: string | null;
  department: string | null;
  employment_status: EmploymentStatus;
  last_login: string | null;
  active: boolean;
  suspended: boolean;
  must_change_password: boolean;
  is_founder: boolean;
  is_owner: boolean;
};

export type IdentitySource = "user_roles" | "memberships" | "none";
export type ProfileSource = "profiles" | "staff" | "none";

export type Identity = {
  /** Supabase Auth `auth.users.id` / JWT `sub`. */
  userId: string;
  profile: Profile | null;
  roles: Role[];
  /** `null` when the account has no recognised role. */
  primaryRole: Role | null;
  permissions: Set<Permission>;
  sources: { roles: IdentitySource; profile: ProfileSource };
};

export type DbError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
} | null;

export type QueryResult<T> = { data: T | null; error: DbError };

/** Minimal structural view of the Supabase query builder used here. */
export interface IdentityFilter extends PromiseLike<QueryResult<unknown[]>> {
  eq(column: string, value: unknown): IdentityFilter;
  maybeSingle(): Promise<QueryResult<unknown>>;
}

export interface IdentityDb {
  from(table: string): { select(columns?: string): IdentityFilter };
}

export class IdentityLookupError extends Error {
  readonly table: string;
  readonly dbError: DbError;

  constructor(table: string, dbError: DbError) {
    super(
      `Could not resolve account details from ${table}` +
        (dbError?.message ? `: ${dbError.message}` : ""),
    );
    this.name = "IdentityLookupError";
    this.table = table;
    this.dbError = dbError;
  }
}

const ROLE_ALIASES: Record<string, Role> = {
  // The portal's enum was renamed from `executive` to `admin`; old rows may
  // still carry the previous label.
  executive: "admin",
};

/** Map a database role string onto the portal's single `Role` union. */
export function toRole(value: unknown): Role | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  if (ROLE_ALIASES[key]) return ROLE_ALIASES[key];
  return (ROLE_ORDER as readonly string[]).includes(key) ? (key as Role) : null;
}

function toEmploymentStatus(value: unknown): EmploymentStatus {
  if (typeof value !== "string") return "active";
  const status = value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  switch (status) {
    case "active":
    case "on_leave":
    case "resigned":
    case "terminated":
    case "suspended":
      return status;
    case "inactive":
    case "disabled":
    case "deactivated":
      return "suspended";
    default:
      // Unknown status must not be treated as active.
      return "suspended";
  }
}

/**
 * Schema-level failures that mean "this deployment has a different schema",
 * as opposed to "the query was rejected" (RLS, network, bad credentials).
 * Only these are safe to fall back on.
 */
function isSchemaUnavailable(error: DbError): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  if (code === "PGRST205" || code === "PGRST204" || code === "42P01") return true;
  // 42P17: infinite recursion in policy — profiles in the CMS project.
  if (code === "42P17" || code === "42703") return true;
  return /could not find the table|does not exist|infinite recursion/i.test(error.message ?? "");
}

type LegacyProfileRow = {
  id?: string;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  employee_id?: string | null;
  designation?: string | null;
  department?: string | null;
  employment_status?: string | null;
  last_login?: string | null;
  active?: boolean | null;
  suspended?: boolean | null;
  must_change_password?: boolean | null;
  is_founder?: boolean | null;
};

type CmsStaffRow = {
  id?: number | string | null;
  user_id?: string | null;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  department?: string | null;
  status?: string | null;
  is_owner?: boolean | null;
  is_founder_account?: boolean | null;
};

function mapLegacyProfile(row: LegacyProfileRow, userId: string): Profile {
  const status = toEmploymentStatus(row.employment_status);
  return {
    id: String(row.id ?? userId),
    full_name: row.full_name?.trim() || row.email?.split("@")[0] || "",
    email: row.email ?? "",
    phone: row.phone ?? null,
    employee_id: row.employee_id ?? null,
    designation: row.designation ?? null,
    department: row.department ?? null,
    employment_status: status,
    last_login: row.last_login ?? null,
    active: row.active ?? canLogin(status),
    suspended: row.suspended ?? !canLogin(status),
    must_change_password: row.must_change_password === true,
    is_founder: row.is_founder === true,
    is_owner: false,
  };
}

function mapCmsStaffProfile(row: CmsStaffRow, userId: string): Profile {
  const status = toEmploymentStatus(row.status);
  return {
    id: String(row.user_id ?? userId),
    full_name: row.full_name?.trim() || row.email?.split("@")[0] || "",
    email: row.email ?? "",
    phone: row.phone ?? null,
    employee_id: row.id != null ? String(row.id) : null,
    designation: null,
    department: row.department ?? null,
    employment_status: status,
    last_login: null,
    active: canLogin(status),
    suspended: !canLogin(status),
    must_change_password: false,
    is_founder: row.is_founder_account === true,
    is_owner: row.is_owner === true,
  };
}

async function loadRoles(
  db: IdentityDb,
  userId: string,
): Promise<{ roles: Role[]; source: IdentitySource }> {
  // 1. Portal schema. When available it is authoritative — an empty result is
  //    a genuine "no role assigned", not a schema mismatch.
  const legacy = await db.from("user_roles").select("role").eq("user_id", userId);
  if (!legacy.error) {
    const roles = (legacy.data ?? [])
      .map((row) => toRole((row as { role?: unknown })?.role))
      .filter((role): role is Role => role !== null);
    return { roles, source: "user_roles" };
  }
  if (!isSchemaUnavailable(legacy.error)) {
    throw new IdentityLookupError("user_roles", legacy.error);
  }

  // 2. CMS schema: membership rows are keyed by the same Supabase Auth UUID.
  const live = await db
    .from("memberships")
    .select("role, company_owner_id, staff_id")
    .eq("user_id", userId);
  if (live.error) {
    throw new IdentityLookupError("memberships", live.error);
  }
  const roles = (live.data ?? [])
    .map((row) => toRole((row as { role?: unknown })?.role))
    .filter((role): role is Role => role !== null);
  return { roles, source: "memberships" };
}

async function loadProfile(
  db: IdentityDb,
  userId: string,
): Promise<{ profile: Profile | null; source: ProfileSource }> {
  const legacy = await db
    .from("profiles")
    .select(
      "id, full_name, email, phone, employee_id, designation, department, employment_status, last_login, active, suspended, must_change_password, is_founder",
    )
    .eq("id", userId)
    .maybeSingle();

  if (legacy.data) {
    return {
      profile: mapLegacyProfile(legacy.data as LegacyProfileRow, userId),
      source: "profiles",
    };
  }
  if (legacy.error && !isSchemaUnavailable(legacy.error)) {
    throw new IdentityLookupError("profiles", legacy.error);
  }
  const legacyAvailable = !legacy.error;

  // CMS schema. `staff.user_id` is the Supabase Auth UUID.
  const live = await db
    .from("staff")
    .select(
      "id, user_id, full_name, email, phone, department, status, is_owner, is_founder_account",
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (live.error) {
    // The portal schema is usable but has no row for this user, and the CMS
    // table is not present: that is a missing profile, not a broken lookup.
    if (legacyAvailable && isSchemaUnavailable(live.error)) {
      return { profile: null, source: "none" };
    }
    // Both schemas are unusable: this is a real configuration error, not a
    // missing role, so surface it instead of pretending the user has none.
    throw new IdentityLookupError("staff", live.error);
  }
  return live.data
    ? { profile: mapCmsStaffProfile(live.data as CmsStaffRow, userId), source: "staff" }
    : { profile: null, source: "none" };
}

function defaultPermissions(roles: Role[]): Set<Permission> {
  const permissions = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_DEFAULT_PERMISSIONS[role] ?? []) {
      permissions.add(permission);
    }
  }
  return permissions;
}

async function loadPermissions(
  db: IdentityDb,
  userId: string,
  roles: Role[],
): Promise<Set<Permission>> {
  const explicit = await db.from("user_permissions").select("permission_key").eq("user_id", userId);

  if (!explicit.error) {
    // Preserve the portal's existing semantics: explicit grants are the source
    // of truth when the table exists. Do not broaden them with defaults.
    return new Set(
      (explicit.data ?? [])
        .map((row) => (row as { permission_key?: unknown })?.permission_key)
        .filter((key): key is Permission => typeof key === "string"),
    );
  }
  if (!isSchemaUnavailable(explicit.error)) {
    throw new IdentityLookupError("user_permissions", explicit.error);
  }
  // CMS schema has no per-user permission table; the role defaults encode the
  // same grants the portal trigger would have seeded.
  return defaultPermissions(roles);
}

/**
 * Resolve the signed-in user's profile, roles and permissions using the
 * Supabase Auth user ID. Always pass `session.user.id` / `getUser().data.user.id`.
 */
export async function resolveIdentity(db: IdentityDb, userId: string): Promise<Identity> {
  if (!userId) {
    throw new IdentityLookupError("auth.users", { message: "Missing Supabase Auth user ID" });
  }

  const roleInfo = await loadRoles(db, userId);
  const [profileInfo, permissions] = await Promise.all([
    loadProfile(db, userId),
    loadPermissions(db, userId, roleInfo.roles),
  ]);

  return {
    userId,
    profile: profileInfo.profile,
    roles: roleInfo.roles,
    primaryRole: primaryRole(roleInfo.roles),
    permissions,
    sources: { roles: roleInfo.source, profile: profileInfo.source },
  };
}

export type SignInOutcome =
  | { kind: "ok"; home: string; primaryRole: Role }
  | { kind: "inactive"; profile: Profile | null }
  | { kind: "must_change_password" }
  | { kind: "no_role"; profile: Profile | null };

/**
 * Apply the portal's sign-in rules to a resolved identity. Kept pure so the
 * post-login redirect can be regression-tested without a browser or network.
 */
export function evaluateSignIn(identity: Identity): SignInOutcome {
  const status = identity.profile?.employment_status ?? "active";
  if (!canLogin(status)) {
    return { kind: "inactive", profile: identity.profile };
  }
  if (identity.profile?.must_change_password) {
    return { kind: "must_change_password" };
  }
  if (!identity.primaryRole) {
    return { kind: "no_role", profile: identity.profile };
  }
  return {
    kind: "ok",
    home: ROLE_HOME[identity.primaryRole],
    primaryRole: identity.primaryRole,
  };
}
