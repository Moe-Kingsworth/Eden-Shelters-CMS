# Schema alignment proposal — live CMS vs. Staff Portal

Status: **proposal only**. No migration is included in this PR because every
executable option either duplicates a live table or changes operational tables
without enough call-site information. Items below need the owner's decision.

Project: `educveznypnobejyaial`
Captured: 2026-12-07
Method: read-only PostgREST probes with the public anon key (column existence
only). Catalog details (types, defaults, foreign keys, indexes, grants, policy
definitions) require the read-only queries in
`supabase/diagnostics/live_schema_inventory.sql`.

## 1. What the live project actually contains

The live project was created by `0001_auth.sql`, `0002_schema.sql` and
`0003_admin_and_jobs.sql` (recorded in `public._migrations`). It is a CMS
schema, not the schema in this repository's historical migrations.

| Live table | Role | Sensitive data |
| --- | --- | --- |
| `staff` | Staff directory, keyed by `user_id` (Supabase Auth UUID) | salary, bank account |
| `memberships` | Role + ownership, keyed by `user_id` | role, company ownership |
| `attendance` | Attendance records | employee activity |
| `leave_requests` | Leave requests | employee activity |
| `payroll_runs`, `payslips` | Payroll | compensation |
| `tasks` | Tasks | internal work |
| `performance_reviews` | Reviews | HR |
| `clients`, `properties`, `deals`, `payments` | CRM | client and financial data |
| `audit_log` | Audit trail | security |
| `job_postings`, `job_applications` | Recruitment | applicant PII |
| `user`, `session`, `account`, `verification` | Auth.js-style auth store | credentials, tokens |
| `workspaces` | Company profile | registration data |
| `_migrations` | Migration bookkeeping | none |

Column inventories are in `supabase/diagnostics/live_schema_inventory.json`.

## 2. What the repository's migrations expect

The historical portal migrations (`supabase/migrations/2026-06-*` and later)
expect a different set of tables:

| Portal table | Purpose | Live equivalent |
| --- | --- | --- |
| `profiles` | User profile, keyed by auth UUID | `staff` (different columns); a `profiles` table also exists live but its RLS policy recurses (42P17) and its columns are unverified |
| `user_roles` | Role assignment | `memberships.role` |
| `user_permissions` | Explicit grants | none (role defaults in app code) |
| `role_permission_defaults`, `permissions` | Permission catalogue | none |
| `attendance_records` | Attendance | `attendance` (column names differ) |
| `leave_requests` | Leave | `leave_requests` (different date/decision columns) |
| `tasks` | Tasks | `tasks` (assignee columns differ) |
| `audit_logs` | Audit | `audit_log` (fewer confirmed columns) |
| `salary_structures`, `payroll_line_items`, `payroll_runs`, `payslips`, `expense_reports` | Payroll plan | `payroll_runs`/`payslips` exist; the rest do not |
| `profiles`/`user_roles` seed migrations (2026-10) | Backfill | not applicable to the live schema |

The Staff Portal's authentication fix (PR #1) already reads `memberships` and
`staff` directly, so login and role resolution do **not** depend on
`user_roles`/`profiles`.

## 3. Recommended direction

1. **Keep `memberships` and `staff` as the canonical identity model.** PR #1
   resolves the Supabase Auth UUID against both tables. PR A's RLS policies
   allow self-read and the required administrative reads.
2. **Do not replay the historical portal migrations against the live project.**
   `profiles`, `leave_requests` and `tasks` already exist with different
   definitions; unconditional `CREATE TABLE` statements would fail or produce a
   second, divergent schema.
3. **Choose one operational data path per feature:**
   - Refactor the portal query layer to the live tables (`attendance`,
     `audit_log`, `leave_requests`, `tasks`, `payroll_runs`, `payslips`), with a
     mapping layer for column differences; or
   - add new tables under new names and migrate data deliberately.
   Do not create tables that shadow existing live tables.
4. **Decide the fate of `profiles`.** PR A repairs its recursive policy so it
   can be read safely, but the portal's resolver treats it as optional and falls
   back to `staff`. Either keep `profiles` as a compatibility view/table or
   retire it in favour of `staff`; do not maintain two profile stores.
5. **Add missing indexes and foreign keys only after the catalog review.** The
   PostgREST probes cannot confirm which constraints already exist.
6. **Do not create a second role system.** Any new feature must consume
   `memberships.role` through the existing `Role` union.

## 4. Known column differences to resolve before refactoring

| Concept | Portal column | Live column |
| --- | --- | --- |
| Attendance clock-in | `attendance_records.clock_in_at` | `attendance.clock_in` |
| Attendance clock-out | `attendance_records.clock_out_at` | `attendance.clock_out` |
| Leave date range | `leave_requests.from_date` / `to_date` | `leave_requests.start_date` / `end_date` |
| Leave decision | `decided_by`, `decided_at`, `decision_note` | not confirmed in live |
| Task assignee | `tasks.assignee_id` (FK to profiles) | `tasks.user_id` / `staff_id` |
| Audit actor/time | `audit_logs.actor_id`, `created_at` | not confirmed in live |
| Profile | `profiles` | `staff` |
| Role | `user_roles.role` | `memberships.role` |

## 5. Migration strategy once decisions are made

1. Apply the PR A RLS migration to a staging copy (or local Supabase) and run
   the full application test suite plus the PGlite security tests.
2. Add a **data-mapping migration** only for the chosen tables. Keep it
   idempotent and use `INSERT ... ON CONFLICT DO NOTHING`; never drop or rename
   live columns in the same release.
3. Add foreign keys `NOT VALID`, then validate after backfill, to avoid locking
   writes.
4. Keep the PR B SECURITY DEFINER hardening; confirm the two live function
   names with the diagnostic before tightening `authenticated` execution.

## 6. Open questions for the owner

1. Is the live `profiles` table a legacy duplicate of `staff`, or does it hold
   data not present in `staff`?
2. Which application (this Staff Portal or the CMS front end) owns
   `attendance`, `tasks`, `clients`, `properties`, `deals`, `payments`,
   `job_postings` and `job_applications`?
3. Are `user`, `session`, `account` and `verification` (Auth.js) still used by
   any deployed service? They are empty and unused by Supabase Auth.
4. What are the two SECURITY DEFINER function names reported by the audit? Run
   `supabase/diagnostics/security_definer_functions.sql` to obtain them.
5. Is the intended production backend this CMS schema, or a separate Supabase
   project containing the portal schema? If the latter, the deployment
   environment variables should point there instead.

## 7. Rollback

This PR is documentation and a read-only diagnostic. It changes no database
objects and has no runtime effect.
