import { describe, expect, it } from "vitest";
import {
  evaluateSignIn,
  resolveIdentity,
  IdentityLookupError,
  type DbError,
  type IdentityDb,
} from "@/lib/auth-identity";
import { ALL_PERMISSIONS } from "@/lib/permissions";
import { canAccessRoute } from "@/lib/route-access";

/** The Supabase Auth user ID from the production report. */
const AUTH_UID = "15104f4f-7923-4fa0-be9d-2d884dd6adcb";

type TableResponse =
  | { data?: unknown; error?: DbError }
  | ((filters: Record<string, unknown>) => { data?: unknown; error?: DbError });

type QueryCall = { table: string; filters: Record<string, unknown> };

/**
 * Tiny stand-in for the Supabase query builder. It records the filters so the
 * tests can prove lookups are keyed by the Auth user ID, and lets a table
 * answer conditionally (e.g. return no row for someone else's ID).
 */
function fakeDb(responses: Record<string, TableResponse>) {
  const calls: QueryCall[] = [];

  const db = {
    from(table: string) {
      const filters: Record<string, unknown> = {};

      const settle = () => {
        calls.push({ table, filters: { ...filters } });
        const response = responses[table] ?? { data: [] };
        return typeof response === "function" ? response(filters) : response;
      };

      const builder = {
        eq(column: string, value: unknown) {
          filters[column] = value;
          return builder;
        },
        async maybeSingle() {
          const result = settle();
          return { data: result.data ?? null, error: result.error ?? null };
        },
        then(
          onFulfilled: (value: { data: unknown[]; error: DbError }) => unknown,
          onRejected: (reason: unknown) => unknown,
        ) {
          const result = settle();
          const rows = Array.isArray(result.data)
            ? result.data
            : result.data == null
              ? []
              : [result.data];
          return Promise.resolve({ data: rows, error: result.error ?? null }).then(
            onFulfilled,
            onRejected,
          );
        },
      };

      return { select: () => builder };
    },
  };

  return { db: db as unknown as IdentityDb, calls };
}

const missing = (table: string): { error: DbError } => ({
  error: {
    code: "PGRST205",
    message: `Could not find the table 'public.${table}' in the schema cache`,
  },
});

const liveFounderResponses = (): Record<string, TableResponse> => ({
  user_roles: missing("user_roles"),
  profiles: {
    error: {
      code: "42P17",
      message: 'infinite recursion detected in policy for relation "profiles"',
    },
  },
  user_permissions: missing("user_permissions"),
  memberships: {
    data: [{ user_id: AUTH_UID, role: "super_admin", company_owner_id: AUTH_UID, staff_id: 1 }],
  },
  staff: {
    data: {
      id: 1,
      user_id: AUTH_UID,
      full_name: "Moses Kingsworth",
      email: "moekingsworth@gmail.com",
      phone: "+234 803 441 2201",
      department: "Executive",
      status: "active",
      is_owner: true,
      is_founder_account: true,
    },
  },
});

describe("resolveIdentity", () => {
  it("resolves the founder's Super Admin role from the deployed CMS schema", async () => {
    const { db, calls } = fakeDb(liveFounderResponses());

    const identity = await resolveIdentity(db, AUTH_UID);

    expect(identity.userId).toBe(AUTH_UID);
    expect(identity.roles).toEqual(["super_admin"]);
    expect(identity.primaryRole).toBe("super_admin");
    expect(identity.sources).toEqual({ roles: "memberships", profile: "staff" });
    expect(identity.profile).toMatchObject({
      full_name: "Moses Kingsworth",
      email: "moekingsworth@gmail.com",
      employment_status: "active",
      is_founder: true,
      is_owner: true,
      active: true,
    });
    // Super Admin defaults cover the full permission catalogue.
    expect(identity.permissions.size).toBe(ALL_PERMISSIONS.length);

    // The lookup is keyed by the Supabase Auth user ID, not staff.id, email, etc.
    expect(calls).toContainEqual({ table: "memberships", filters: { user_id: AUTH_UID } });
    expect(calls).toContainEqual({ table: "staff", filters: { user_id: AUTH_UID } });
  });

  it("recognises the existing Super Admin account as a successful sign-in", async () => {
    const { db } = fakeDb(liveFounderResponses());
    const identity = await resolveIdentity(db, AUTH_UID);

    expect(evaluateSignIn(identity)).toEqual({
      kind: "ok",
      home: "/dashboard",
      primaryRole: "super_admin",
    });
  });

  it("does not match records belonging to a different Auth user ID", async () => {
    const responses = liveFounderResponses();
    responses.memberships = (filters) =>
      filters.user_id === AUTH_UID ? { data: [{ role: "super_admin" }] } : { data: [] };
    responses.staff = (filters) =>
      filters.user_id === AUTH_UID
        ? {
            data: {
              user_id: AUTH_UID,
              full_name: "Moses Kingsworth",
              email: "moekingsworth@gmail.com",
              status: "active",
            },
          }
        : { data: null };

    const { db } = fakeDb(responses);
    const identity = await resolveIdentity(db, "00000000-0000-4000-8000-000000000000");

    expect(identity.roles).toEqual([]);
    expect(identity.profile).toBeNull();
    expect(evaluateSignIn(identity).kind).toBe("no_role");
  });

  it("resolves ordinary staff and their role-default permissions", async () => {
    const staffUid = "22222222-2222-4222-8222-222222222222";
    const { db } = fakeDb({
      ...liveFounderResponses(),
      memberships: { data: [{ user_id: staffUid, role: "staff" }] },
      staff: {
        data: {
          id: 7,
          user_id: staffUid,
          full_name: "Ordinary Staff",
          email: "staff@example.com",
          department: "Sales",
          status: "active",
          is_owner: false,
          is_founder_account: false,
        },
      },
    });

    const identity = await resolveIdentity(db, staffUid);

    expect(identity.primaryRole).toBe("staff");
    expect(identity.permissions.has("attendance.view_own")).toBe(true);
    expect(identity.permissions.has("employees.view")).toBe(false);
    expect(evaluateSignIn(identity)).toEqual({
      kind: "ok",
      home: "/my-dashboard",
      primaryRole: "staff",
    });
  });

  it("reports no_role when an active account genuinely has no membership row", async () => {
    const { db } = fakeDb({
      ...liveFounderResponses(),
      memberships: { data: [] },
    });

    const identity = await resolveIdentity(db, AUTH_UID);

    expect(identity.roles).toEqual([]);
    expect(identity.profile?.employment_status).toBe("active");
    expect(evaluateSignIn(identity).kind).toBe("no_role");
  });

  it("does not fall back to memberships when the portal's user_roles table exists but is empty", async () => {
    const { db, calls } = fakeDb({
      user_roles: { data: [] },
      memberships: { data: [{ role: "super_admin" }] },
      profiles: {
        data: {
          id: AUTH_UID,
          full_name: "Test",
          email: "test@example.com",
          employment_status: "active",
          is_founder: false,
          must_change_password: false,
        },
      },
      user_permissions: { data: [] },
    });

    const identity = await resolveIdentity(db, AUTH_UID);

    expect(identity.roles).toEqual([]);
    expect(identity.sources.roles).toBe("user_roles");
    expect(calls.some((c) => c.table === "memberships")).toBe(false);
  });

  it("rejects suspended accounts", async () => {
    const { db } = fakeDb({
      ...liveFounderResponses(),
      staff: {
        data: {
          id: 1,
          user_id: AUTH_UID,
          full_name: "Moses Kingsworth",
          email: "moekingsworth@gmail.com",
          status: "suspended",
        },
      },
    });

    const identity = await resolveIdentity(db, AUTH_UID);

    expect(identity.profile?.employment_status).toBe("suspended");
    expect(evaluateSignIn(identity).kind).toBe("inactive");
  });

  it("treats unknown role labels as no role instead of granting access", async () => {
    const { db } = fakeDb({
      ...liveFounderResponses(),
      memberships: { data: [{ role: "wizard" }] },
    });

    const identity = await resolveIdentity(db, AUTH_UID);
    expect(identity.roles).toEqual([]);
    expect(evaluateSignIn(identity).kind).toBe("no_role");
  });

  it("raises a lookup error instead of reporting a missing role on a denied query", async () => {
    const { db } = fakeDb({
      user_roles: {
        error: { code: "42501", message: "permission denied for table user_roles" },
      },
    });

    await expect(resolveIdentity(db, AUTH_UID)).rejects.toBeInstanceOf(IdentityLookupError);
  });

  it("falls back to staff when profiles exists but has no row for the user", async () => {
    const { db } = fakeDb({
      user_roles: { data: [{ role: "staff" }] },
      profiles: { data: null },
      staff: {
        data: {
          id: 7,
          user_id: AUTH_UID,
          full_name: "Ordinary Staff",
          email: "staff@example.com",
          status: "active",
          is_founder_account: false,
        },
      },
      user_permissions: { data: [] },
    });

    const identity = await resolveIdentity(db, AUTH_UID);

    expect(identity.sources).toEqual({ roles: "user_roles", profile: "staff" });
    expect(identity.profile?.full_name).toBe("Ordinary Staff");
    expect(evaluateSignIn(identity).kind).toBe("ok");
  });

  it("tolerates a missing profile without turning it into a role failure", async () => {
    const { db } = fakeDb({
      user_roles: { data: [{ role: "staff" }] },
      profiles: { data: null },
      staff: missing("staff"),
      user_permissions: { data: [] },
    });

    const identity = await resolveIdentity(db, AUTH_UID);

    expect(identity.roles).toEqual(["staff"]);
    expect(identity.profile).toBeNull();
    expect(evaluateSignIn(identity).kind).toBe("ok");
  });

  it("still supports the portal schema when it is deployed", async () => {
    const { db } = fakeDb({
      user_roles: { data: [{ role: "super_admin" }] },
      profiles: {
        data: {
          id: AUTH_UID,
          full_name: "Moses Kingsworth",
          email: "moekingsworth@gmail.com",
          employment_status: "active",
          is_founder: true,
          must_change_password: false,
        },
      },
      user_permissions: { data: [{ permission_key: "audit.view" }] },
      memberships: { data: [] },
      staff: { data: null },
    });

    const identity = await resolveIdentity(db, AUTH_UID);

    expect(identity.sources).toEqual({ roles: "user_roles", profile: "profiles" });
    expect(identity.roles).toEqual(["super_admin"]);
    expect(identity.profile?.is_founder).toBe(true);
    // Explicit grants remain authoritative; defaults are not silently added.
    expect([...identity.permissions]).toEqual(["audit.view"]);
    expect(evaluateSignIn(identity).kind).toBe("ok");
  });

  it("honours the must_change_password flag from the portal schema", async () => {
    const { db } = fakeDb({
      user_roles: { data: [{ role: "staff" }] },
      profiles: {
        data: {
          id: AUTH_UID,
          full_name: "Test",
          email: "test@example.com",
          employment_status: "active",
          must_change_password: true,
        },
      },
      user_permissions: { data: [] },
    });

    const identity = await resolveIdentity(db, AUTH_UID);
    expect(evaluateSignIn(identity).kind).toBe("must_change_password");
  });
});

describe("canAccessRoute", () => {
  it("allows Super Admin into the users and audit consoles", () => {
    expect(canAccessRoute("/users", ["super_admin"])).toBe(true);
    expect(canAccessRoute("/audit", ["super_admin"])).toBe(true);
    expect(canAccessRoute("/settings", ["super_admin"])).toBe(true);
  });

  it("allows HR/secretaries the read-only staff list but not the audit log", () => {
    expect(canAccessRoute("/users", ["hr_admin"])).toBe(true);
    expect(canAccessRoute("/users", ["secretary"])).toBe(true);
    expect(canAccessRoute("/audit", ["hr_admin"])).toBe(false);
    expect(canAccessRoute("/audit", ["secretary"])).toBe(false);
  });

  it("prevents ordinary staff from reaching Super Admin routes", () => {
    expect(canAccessRoute("/users", ["staff"])).toBe(false);
    expect(canAccessRoute("/audit", ["staff"])).toBe(false);
    expect(canAccessRoute("/settings", ["staff"])).toBe(false);
  });

  it("leaves ungated routes available", () => {
    expect(canAccessRoute("/my-dashboard", ["staff"])).toBe(true);
  });
});
