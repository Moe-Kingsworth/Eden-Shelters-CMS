import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

/**
 * Isolated database security tests.
 *
 * These run against an in-process PostgreSQL (PGlite), never the production
 * project. The fixture recreates the live column inventory discovered through
 * read-only PostgREST probes, then applies the RLS migration from
 * supabase/migrations and exercises permitted and denied operations.
 */

const MIGRATION = readFileSync(
  fileURLToPath(
    new URL("../migrations/20261207100000_rls_security_remediation.sql", import.meta.url),
  ),
  "utf8",
);

const FOUNDER = "11111111-1111-4111-8111-111111111111";
const HR = "22222222-2222-4222-8222-222222222222";
const FINANCE = "33333333-3333-4333-8333-333333333333";
const STAFF_A = "44444444-4444-4444-8444-444444444444";
const STAFF_B = "55555555-5555-4555-8555-555555555555";
const ANON = null;

const BOOTSTRAP = String.raw`
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;

CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

CREATE TABLE public.staff (
  id int PRIMARY KEY,
  user_id uuid NOT NULL,
  full_name text,
  email text,
  phone text,
  role text,
  department text,
  employment_type text,
  salary_ngn numeric,
  hire_date date,
  status text,
  is_owner boolean DEFAULT false,
  is_founder_account boolean DEFAULT false,
  bank_name text,
  account_number text,
  notes text,
  created_at timestamptz DEFAULT now(),
  must_change_password boolean DEFAULT false,
  employee_id text,
  position text
);

CREATE TABLE public.memberships (
  user_id uuid PRIMARY KEY,
  company_owner_id uuid NOT NULL,
  staff_id int,
  role text NOT NULL
);

CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  staff_id int,
  status text,
  notes text,
  work_date date,
  clock_in text,
  clock_out text
);

CREATE TABLE public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid,
  staff_id int,
  status text,
  leave_type text,
  reason text,
  start_date date,
  end_date date
);

CREATE TABLE public.payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  status text,
  period_year int,
  period_month int,
  processed_at timestamptz
);

CREATE TABLE public.payslips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  staff_id int,
  run_id uuid
);

CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid,
  staff_id int,
  status text,
  title text,
  description text,
  property_id uuid,
  client_id uuid,
  due_date date,
  priority text
);

CREATE TABLE public.performance_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid,
  staff_id int,
  notes text
);

CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid,
  email text,
  phone text,
  full_name text,
  notes text,
  type text,
  stage text,
  source text
);

CREATE TABLE public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid,
  title text,
  description text,
  type text,
  status text,
  address text,
  bedrooms int,
  bathrooms int,
  price_ngn numeric
);

CREATE TABLE public.deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid,
  staff_id int,
  status text,
  notes text,
  issued_at timestamptz,
  property_id uuid,
  client_id uuid,
  reference text
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid,
  method text,
  paid_at timestamptz,
  client_id uuid,
  deal_id uuid,
  amount_ngn numeric
);

CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text,
  target text
);

CREATE TABLE public.job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  status text,
  title text,
  description text,
  department text,
  employment_type text,
  location text,
  requirements text,
  responsibilities text,
  created_by uuid
);

CREATE TABLE public.job_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  email text,
  full_name text,
  status text,
  phone text,
  cover_letter text,
  job_posting_id uuid,
  linkedin_url text,
  portfolio_url text,
  rejection_reason text
);

CREATE TABLE public."user" (
  id text PRIMARY KEY,
  name text,
  email text,
  "emailVerified" timestamptz,
  image text,
  "createdAt" timestamptz DEFAULT now(),
  "updatedAt" timestamptz DEFAULT now()
);

CREATE TABLE public.session (
  id text PRIMARY KEY,
  "userId" text,
  token text
);

CREATE TABLE public.account (
  id text PRIMARY KEY,
  "userId" text,
  scope text,
  password text
);

CREATE TABLE public.verification (
  id text PRIMARY KEY,
  identifier text,
  value text,
  "createdAt" timestamptz DEFAULT now(),
  "updatedAt" timestamptz DEFAULT now()
);

CREATE TABLE public.workspaces (
  user_id uuid PRIMARY KEY,
  company_name text,
  tagline text,
  address text,
  phone text,
  email text,
  rc_number text,
  seeded_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public._migrations (
  name text PRIMARY KEY,
  applied_at timestamptz DEFAULT now()
);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  full_name text,
  email text,
  phone text,
  employment_status text,
  must_change_password boolean DEFAULT false,
  is_founder boolean DEFAULT false
);

INSERT INTO public.staff
  (id, user_id, full_name, email, phone, role, department, employment_type,
   salary_ngn, hire_date, status, is_owner, is_founder_account, bank_name,
   account_number, notes, position)
VALUES
  (1, '${FOUNDER}', 'Moses Kingsworth', 'moekingsworth@gmail.com', '+234 803 441 2201',
   'super_admin', 'Executive', 'Full-time', 1800000, '2019-03-01', 'active', true, true,
   'GTBank', '0123456789', 'Founder', 'Managing Director'),
  (2, '${HR}', 'HR Person', 'hr@example.com', null, 'hr_admin', 'HR', 'Full-time',
   900000, '2021-01-10', 'active', false, false, 'Access Bank', '1111111111', null, 'HR Lead'),
  (3, '${FINANCE}', 'Finance Person', 'finance@example.com', null, 'finance', 'Finance',
   'Full-time', 950000, '2021-02-10', 'active', false, false, 'Zenith', '2222222222', null,
   'Finance Lead'),
  (4, '${STAFF_A}', 'Staff A', 'staff.a@example.com', null, 'staff', 'Sales', 'Full-time',
   500000, '2022-05-01', 'active', false, false, 'UBA', '3333333333', null, 'Sales Agent'),
  (5, '${STAFF_B}', 'Staff B', 'staff.b@example.com', null, 'staff', 'Sales', 'Full-time',
   520000, '2022-06-01', 'active', false, false, 'UBA', '4444444444', null, 'Sales Agent');

INSERT INTO public.memberships (user_id, company_owner_id, staff_id, role) VALUES
  ('${FOUNDER}', '${FOUNDER}', 1, 'super_admin'),
  ('${HR}', '${FOUNDER}', 2, 'hr_admin'),
  ('${FINANCE}', '${FOUNDER}', 3, 'finance'),
  ('${STAFF_A}', '${FOUNDER}', 4, 'staff'),
  ('${STAFF_B}', '${FOUNDER}', 5, 'staff');

INSERT INTO public.attendance (user_id, staff_id, status, work_date, notes) VALUES
  ('${STAFF_A}', 4, 'present', '2026-12-01', 'A record'),
  ('${STAFF_B}', 5, 'present', '2026-12-01', 'B record');

INSERT INTO public.leave_requests (user_id, staff_id, status, leave_type, reason, start_date, end_date) VALUES
  ('${STAFF_A}', 4, 'pending', 'annual', 'A leave', '2026-12-10', '2026-12-12'),
  ('${STAFF_B}', 5, 'pending', 'annual', 'B leave', '2026-12-10', '2026-12-12');

INSERT INTO public.payroll_runs (id, user_id, status, period_year, period_month) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '${FINANCE}', 'draft', 2026, 12);

INSERT INTO public.payslips (user_id, staff_id, run_id) VALUES
  ('${STAFF_A}', 4, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('${STAFF_B}', 5, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

INSERT INTO public.tasks (user_id, staff_id, status, title) VALUES
  ('${STAFF_A}', 4, 'open', 'A task'),
  ('${STAFF_B}', 5, 'open', 'B task');

INSERT INTO public.performance_reviews (user_id, staff_id, notes) VALUES
  ('${STAFF_A}', 4, 'A review');

INSERT INTO public.clients (id, user_id, email, full_name) VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '${STAFF_A}', 'client@example.com', 'Client A');

INSERT INTO public.properties (id, user_id, title, status) VALUES
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '${STAFF_A}', 'Property A', 'available');

INSERT INTO public.deals (id, user_id, staff_id, status, property_id, client_id) VALUES
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '${STAFF_A}', 4, 'open',
   'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

INSERT INTO public.payments (id, user_id, client_id, deal_id, amount_ngn, method) VALUES
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', '${STAFF_A}',
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
   100000, 'transfer');

INSERT INTO public.audit_log (action, target) VALUES
  ('user.login', '1'),
  ('user.role_changed', '4');

INSERT INTO public.job_postings (id, status, title) VALUES
  ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'published', 'Published Role'),
  ('99999999-9999-4999-8999-999999999999', 'draft', 'Draft Role');

INSERT INTO public.job_applications (email, full_name, job_posting_id) VALUES
  ('applicant@example.com', 'Applicant', 'ffffffff-ffff-4fff-8fff-ffffffffffff');

INSERT INTO public."user" (id, name, email) VALUES
  ('${STAFF_A}', 'Staff A', 'staff.a@example.com'),
  ('${STAFF_B}', 'Staff B', 'staff.b@example.com');

INSERT INTO public.session (id, "userId", token) VALUES
  ('s1', '${STAFF_A}', 'secret-session-token');
INSERT INTO public.account (id, "userId", scope, password) VALUES
  ('a1', '${STAFF_A}', 'openid', 'hashed-password');
INSERT INTO public.verification (id, identifier, value) VALUES
  ('v1', 'staff.a@example.com', 'verification-token');

INSERT INTO public.workspaces (user_id, company_name) VALUES
  ('${FOUNDER}', 'Eden Shelters');

INSERT INTO public._migrations (name) VALUES ('0001_auth.sql');

INSERT INTO public.profiles (id, full_name, email, employment_status, must_change_password) VALUES
  ('${STAFF_A}', 'Staff A', 'staff.a@example.com', 'active', false),
  ('${STAFF_B}', 'Staff B', 'staff.b@example.com', 'active', false);

-- Simulate the insecure Supabase defaults the audit found.
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Reproduce the live 42P17 recursion: profiles <-> memberships policies.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY rec_profiles ON public.profiles
  USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.user_id = profiles.id));
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY rec_memberships ON public.memberships
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = memberships.user_id));
`;

type Role = "anon" | "authenticated" | null;

async function asRole(db: PGlite, role: Role, uid: string | null = null) {
  await db.exec("RESET ROLE;");
  if (role) await db.exec(`SET ROLE ${role};`);
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [uid ?? ""]);
}

async function count(db: PGlite, sql: string, params: unknown[] = []): Promise<number> {
  const result = await db.query<{ n: number }>(sql, params);
  return Number(result.rows[0]?.n ?? 0);
}

async function denied(db: PGlite, sql: string, params: unknown[] = []) {
  await expect(db.query(sql, params)).rejects.toThrow();
}

describe("RLS security remediation", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(BOOTSTRAP);

    // Baseline: the recursive profiles policy must fail before remediation.
    await asRole(db, "authenticated", FOUNDER);
    await expect(db.query("SELECT id FROM public.profiles")).rejects.toThrow(
      /infinite recursion|42P17/i,
    );

    await asRole(db, null);
    await db.exec(MIGRATION);
    await asRole(db, null);
  }, 60000);

  afterAll(async () => {
    await db.close();
  });

  describe("anonymous visitors", () => {
    it("cannot read staff, compensation, payroll or auth tables", async () => {
      await asRole(db, "anon");
      await denied(db, "SELECT id, full_name FROM public.staff");
      await denied(db, "SELECT salary_ngn FROM public.staff");
      await denied(db, "SELECT id FROM public.payroll_runs");
      await denied(db, "SELECT id FROM public.payslips");
      await denied(db, "SELECT id FROM public.account");
      await denied(db, "SELECT id FROM public.session");
      await denied(db, "SELECT id FROM public.verification");
      await denied(db, "SELECT id FROM public.audit_log");
    });

    it("can read published job adverts but not drafts", async () => {
      await asRole(db, "anon");
      const rows = await db.query<{ title: string; status: string }>(
        "SELECT title, status FROM public.job_postings ORDER BY title",
      );
      expect(rows.rows).toEqual([{ title: "Published Role", status: "published" }]);
    });

    it("can submit a job application but cannot read applications", async () => {
      await asRole(db, "anon");
      await db.query(
        `INSERT INTO public.job_applications (email, full_name, job_posting_id)
         VALUES ($1, $2, $3)`,
        ["anon-applicant@example.com", "Anon Applicant", "ffffffff-ffff-4fff-8fff-ffffffffffff"],
      );
      await denied(db, "SELECT id, email FROM public.job_applications");
    });
  });

  describe("ordinary staff", () => {
    beforeAll(async () => {
      await asRole(db, "authenticated", STAFF_A);
    });

    it("can read only their own staff directory row", async () => {
      const own = await count(
        db,
        "SELECT count(*)::int AS n FROM public.staff WHERE user_id = $1",
        [STAFF_A],
      );
      const other = await count(
        db,
        "SELECT count(*)::int AS n FROM public.staff WHERE user_id = $1",
        [STAFF_B],
      );
      expect(own).toBe(1);
      expect(other).toBe(0);
    });

    it("cannot read salary or bank columns directly", async () => {
      await denied(db, "SELECT salary_ngn FROM public.staff");
      await denied(db, "SELECT bank_name, account_number FROM public.staff");
    });

    it("can read only their own attendance, leave, tasks and payslips", async () => {
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.attendance WHERE user_id = $1", [
          STAFF_A,
        ]),
      ).toBe(1);
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.attendance WHERE user_id = $1", [
          STAFF_B,
        ]),
      ).toBe(0);
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.leave_requests WHERE user_id = $1", [
          STAFF_B,
        ]),
      ).toBe(0);
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.payslips WHERE user_id = $1", [
          STAFF_B,
        ]),
      ).toBe(0);
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.tasks WHERE title = $1", ["A task"]),
      ).toBe(1);
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.tasks WHERE title = $1", ["B task"]),
      ).toBe(0);
    });

    it("cannot escalate their own membership role or create a super_admin row", async () => {
      const update = await db.query(
        "UPDATE public.memberships SET role = 'super_admin' WHERE user_id = $1",
        [STAFF_A],
      );
      expect(update.affectedRows ?? 0).toBe(0);

      await denied(
        db,
        `INSERT INTO public.memberships (user_id, company_owner_id, staff_id, role)
         VALUES ($1, $1, 4, 'super_admin')`,
        [STAFF_A],
      );
    });

    it("cannot change staff role/status through column grants", async () => {
      await denied(db, "UPDATE public.staff SET role = 'super_admin' WHERE user_id = $1", [
        STAFF_A,
      ]);
      await denied(db, "UPDATE public.staff SET status = 'suspended' WHERE user_id = $1", [
        STAFF_A,
      ]);
      const allowed = await db.query("UPDATE public.staff SET phone = $1 WHERE user_id = $2", [
        "+234 000",
        STAFF_A,
      ]);
      expect(allowed.affectedRows ?? 0).toBe(1);
    });

    it("cannot read or mutate audit records", async () => {
      expect(await count(db, "SELECT count(*)::int AS n FROM public.audit_log")).toBe(0);
      await denied(db, "INSERT INTO public.audit_log (action, target) VALUES ('forged', '1')");
      await denied(db, "UPDATE public.audit_log SET action = 'tampered'");
      await denied(db, "DELETE FROM public.audit_log");
    });

    it("cannot set recruitment status through application intake grants", async () => {
      await denied(
        db,
        "INSERT INTO public.job_applications (email, full_name, status) VALUES ('x@example.com', 'X', 'hired')",
      );
    });

    it("can resolve its own membership and staff row (PR #1 identity path)", async () => {
      const membership = await db.query<{ role: string }>(
        "SELECT role FROM public.memberships WHERE user_id = $1",
        [STAFF_A],
      );
      expect(membership.rows).toEqual([{ role: "staff" }]);

      const staff = await db.query<{ full_name: string }>(
        "SELECT full_name FROM public.staff WHERE user_id = $1",
        [STAFF_A],
      );
      expect(staff.rows).toEqual([{ full_name: "Staff A" }]);
    });

    it("can only read their own compensation through the guarded RPC", async () => {
      const own = await db.query<{ salary_ngn: string }>(
        "SELECT salary_ngn FROM public.get_staff_compensation($1)",
        [STAFF_A],
      );
      expect(Number(own.rows[0]?.salary_ngn)).toBe(500000);

      await expect(
        db.query("SELECT salary_ngn FROM public.get_staff_compensation($1)", [STAFF_B]),
      ).rejects.toThrow(/Forbidden|permission denied/i);
    });

    it("cannot access the Auth.js credential tables", async () => {
      await denied(db, "SELECT id, token FROM public.session");
      await denied(db, "SELECT id, password FROM public.account");
      await denied(db, "SELECT id, value FROM public.verification");
      await denied(db, "SELECT name FROM public._migrations");
    });

    it("sees only their own portal profile", async () => {
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.profiles WHERE id = $1", [STAFF_A]),
      ).toBe(1);
      expect(
        await count(db, "SELECT count(*)::int AS n FROM public.profiles WHERE id = $1", [STAFF_B]),
      ).toBe(0);
    });
  });

  describe("HR", () => {
    beforeAll(async () => {
      await asRole(db, "authenticated", HR);
    });

    it("can read the staff directory and leave records", async () => {
      expect(await count(db, "SELECT count(*)::int AS n FROM public.staff")).toBe(5);
      expect(await count(db, "SELECT count(*)::int AS n FROM public.leave_requests")).toBe(2);
      expect(await count(db, "SELECT count(*)::int AS n FROM public.attendance")).toBe(2);
    });

    it("cannot read salary or bank columns", async () => {
      await denied(db, "SELECT salary_ngn FROM public.staff");
      await denied(db, "SELECT bank_name FROM public.staff");
    });

    it("cannot read payroll or audit administrative tables", async () => {
      expect(await count(db, "SELECT count(*)::int AS n FROM public.payroll_runs")).toBe(0);
      expect(await count(db, "SELECT count(*)::int AS n FROM public.audit_log")).toBe(0);
    });
  });

  describe("Finance", () => {
    beforeAll(async () => {
      await asRole(db, "authenticated", FINANCE);
    });

    it("can read payroll runs and payslips", async () => {
      expect(await count(db, "SELECT count(*)::int AS n FROM public.payroll_runs")).toBe(1);
      expect(await count(db, "SELECT count(*)::int AS n FROM public.payslips")).toBe(2);
    });

    it("can read compensation through the guarded RPC but not directly", async () => {
      await denied(db, "SELECT salary_ngn FROM public.staff");
      const result = await db.query<{ salary_ngn: string }>(
        "SELECT salary_ngn FROM public.get_staff_compensation($1)",
        [STAFF_B],
      );
      expect(Number(result.rows[0]?.salary_ngn)).toBe(520000);
    });
  });

  describe("Super Admin", () => {
    beforeAll(async () => {
      await asRole(db, "authenticated", FOUNDER);
    });

    it("retains administrative access to staff, payroll and audit records", async () => {
      expect(await count(db, "SELECT count(*)::int AS n FROM public.staff")).toBe(5);
      expect(await count(db, "SELECT count(*)::int AS n FROM public.payroll_runs")).toBe(1);
      expect(await count(db, "SELECT count(*)::int AS n FROM public.audit_log")).toBe(2);
    });

    it("can read any compensation through the guarded RPC", async () => {
      const result = await db.query<{ salary_ngn: string }>(
        "SELECT salary_ngn FROM public.get_staff_compensation($1)",
        [STAFF_B],
      );
      expect(Number(result.rows[0]?.salary_ngn)).toBe(520000);
    });

    it("can manage memberships but cannot delete the founder membership", async () => {
      await expect(
        db.query("DELETE FROM public.memberships WHERE user_id = $1", [FOUNDER]),
      ).rejects.toThrow(/founder|company-owner/i);
    });
  });

  describe("membership ownership", () => {
    it("prevents an ordinary staff member changing another membership", async () => {
      await asRole(db, "authenticated", STAFF_A);
      const result = await db.query(
        "UPDATE public.memberships SET role = 'admin' WHERE user_id = $1",
        [STAFF_B],
      );
      expect(result.affectedRows ?? 0).toBe(0);
    });

    it("prevents an ordinary staff member deleting a membership", async () => {
      await asRole(db, "authenticated", STAFF_A);
      const result = await db.query("DELETE FROM public.memberships WHERE user_id = $1", [STAFF_B]);
      expect(result.affectedRows ?? 0).toBe(0);
    });
  });
});

describe("recursive profiles policy is repaired", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(BOOTSTRAP);
  }, 60000);

  afterAll(async () => {
    await db.close();
  });

  it("no longer raises 42P17 after the migration", async () => {
    await asRole(db, "authenticated", STAFF_A);
    await expect(db.query("SELECT id FROM public.profiles")).rejects.toThrow(
      /infinite recursion|42P17/i,
    );

    await asRole(db, null);
    await db.exec(MIGRATION);

    await asRole(db, "authenticated", STAFF_A);
    const result = await db.query<{ id: string }>("SELECT id FROM public.profiles");
    expect(result.rows).toEqual([{ id: STAFF_A }]);
  });
});
