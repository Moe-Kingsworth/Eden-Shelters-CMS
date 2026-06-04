## Goal

Switch EdenCore from self-registration to super-admin-controlled user provisioning, and layer fine-grained permissions on top of the existing role labels.

## Scope

### 1. Disable public registration
- Remove the "Sign up" tab/form on `/auth` — leave only sign-in + forgot password.
- Lock down signups at the backend via `configure_auth({ disable_signup: true })`.
- Keep email confirmation off for admin-created users (they sign in with the temp password immediately); email confirmation stays on globally for any stray signup attempt that slips through.

### 2. Database changes (one migration)
- Extend `employment_status` allowed values to: `active`, `suspended`, `on_leave`, `resigned`, `terminated` (CHECK constraint).
- Add `must_change_password boolean default true` on `profiles`.
- New table `public.permissions` — flat list of permission keys (seeded with the full list from the spec).
- New table `public.user_permissions(user_id, permission_key)` with RLS:
  - Select: self or super_admin
  - Insert/Update/Delete: super_admin only
- New table `public.role_permission_defaults(role, permission_key)` — seeded with the recommended sets (Staff / Secretary / HR / Finance / GM=team_lead / CEO=admin / Super Admin=all).
- Security-definer fn `public.has_permission(_user_id uuid, _key text)` (checks `user_permissions` OR super_admin shortcut).
- Update `handle_new_user` trigger to also seed default permissions for the assigned role.
- Audit-log triggers on `user_permissions` and on `profiles.employment_status` changes.

### 3. Permission helpers (frontend)
- `src/lib/permissions.ts` — typed `Permission` union, `PERMISSION_GROUPS` for the admin UI, default sets per role.
- Extend `useAuth` to load `permissions: Set<Permission>` and expose `can(key)` / `canAny(keys)`.
- Replace role-only gates in nav (`NAV_BY_ROLE`) with permission-driven visibility (super_admin sees everything).

### 4. Super-admin User Management page (`/users`)
- List users with status badge and role chips.
- "Create user" dialog collecting: full name, email, phone, employee ID, department, designation, employment status, role, permission checkboxes (prefilled from role defaults), temp password.
  - Creates the auth user via a `createServerFn` using `supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } })`.
  - Inserts profile fields, role row, permission rows.
  - Sets `must_change_password = true`.
- Per-user actions (super_admin only): edit profile, change role, edit permissions, reset password (generates new temp + flips `must_change_password`), suspend/reactivate/terminate (updates `employment_status`).

### 5. Force password change on first login
- New route `/change-password` (public, requires session).
- After sign-in, `useAuth` checks `profile.must_change_password` — if true, redirect to `/change-password` and block all other authenticated routes.
- On submit: `supabase.auth.updateUser({ password })` + flip `must_change_password = false` + audit log.

### 6. Suspended users cannot log in
- On sign-in success, fetch profile; if `employment_status` ∈ {`suspended`, `resigned`, `terminated`}, immediately `signOut()` and show toast "Account is not active".

### 7. Audit
- Log `user.created`, `user.role_changed`, `user.permissions_changed`, `user.password_reset`, `user.status_changed`, `user.password_changed_self`.

## Technical notes

- Admin user creation must run server-side (service role). New file `src/lib/users.functions.ts` with `createServerFn` handlers (`adminCreateUser`, `adminResetPassword`, `adminSetStatus`, `adminSetRole`, `adminSetPermissions`). Each handler uses `requireSupabaseAuth` to confirm the caller is super_admin via `has_role`, then dynamically imports `client.server` inside the handler (per import-graph rules).
- Keep roles as organizational labels — all access decisions in UI/RLS shift to `has_permission`. Existing role-based RLS policies stay as a safety net; new tables (finance, payroll, leave, etc.) added later will use `has_permission`.
- This turn delivers the framework; rewiring each existing feature page (attendance/leave/tasks/finance/payroll) to permission gates can follow in the next pass to keep this change reviewable.

## Out of scope (next turn)
- Mobile redesign of feature pages.
- Replacing role checks inside attendance/leave/tasks/finance/payroll feature pages with `can(...)` (the nav-level gating is done now; per-button gating comes next).
- Email delivery of credentials to the new user (super_admin shares them out-of-band for now; can add transactional email later).
