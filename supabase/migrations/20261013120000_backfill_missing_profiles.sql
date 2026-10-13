-- Backfill every auth user that is missing its configuration rows.
--
-- 20261013090000 fixed the founder specifically. This closes the underlying
-- class of bug: public.handle_new_user() only fires for signups that happen
-- *after* it was installed, and nothing ever back-filled accounts created
-- before then. Those accounts have no profiles row — and because the app used
-- to default an empty role list to "staff", nobody noticed.
--
-- That fallback is gone as of 0aa31b4, so a role-less account now surfaces
-- "Account not configured" instead of a working staff view. Seeding the profile
-- without also seeding a role would therefore leave these users worse off than
-- before, so this migration mirrors all three inserts handle_new_user() makes.
--
-- Idempotent and safe to re-run. Each statement is anchored on its own table,
-- so the order of the three does not matter, and existing rows are never
-- updated — only missing ones are created.

-- 1. Staff role for any account with no role at all. Without this the account
--    cannot resolve a home route (see ROLE_HOME / primaryRole).
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'staff'::public.app_role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
WHERE r.user_id IS NULL
ON CONFLICT (user_id, role) DO NOTHING;

-- 2. Default permissions for staff accounts, per role_permission_defaults.
--    can() consults user_permissions, so a staff row without these is inert.
--    Anchored per (user, permission) pair so it only ever adds what is missing
--    — a staff user who has been granted extras keeps them.
INSERT INTO public.user_permissions (user_id, permission_key)
SELECT r.user_id, d.permission_key
FROM public.user_roles r
JOIN public.role_permission_defaults d ON d.role = r.role
LEFT JOIN public.user_permissions up
  ON up.user_id = r.user_id AND up.permission_key = d.permission_key
WHERE r.role = 'staff'::public.app_role
  AND up.user_id IS NULL
ON CONFLICT (user_id, permission_key) DO NOTHING;

-- 3. Profile row, mirroring handle_new_user's column list and name fallback.
--    `must_change_password` is set false rather than the column default of
--    true: these are pre-existing accounts that already hold a working
--    password, not admin-created accounts on a temporary one. Forcing a reset
--    would bounce every back-filled user to /change-password on next login.
--    (Contrast 20261013090000, which makes the same choice for the founder.)
INSERT INTO public.profiles (id, full_name, email, employment_status, must_change_password)
SELECT u.id,
       COALESCE(NULLIF(u.raw_user_meta_data->>'full_name', ''), split_part(u.email, '@', 1)),
       u.email,
       'active',
       false
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
  AND u.email IS NOT NULL  -- full_name and email are both NOT NULL; a
                           -- phone-only auth user would abort the whole run.
ON CONFLICT DO NOTHING;    -- bare target: also absorbs any email UNIQUE clash
