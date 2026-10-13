-- Backfill the founder account's profile and role.
--
-- moekingsworth@gmail.com is referenced by two earlier migrations —
-- 20260604160336 seeds its `user_roles` row and 20260613051304 sets
-- `profiles.is_founder` — but both are dependent on the auth user already
-- existing at the time they ran, and public.handle_new_user() only fires for
-- *future* signups. With neither row present the app fell back to staff
-- navigation, and the top bar showed a "—" display name.
--
-- Scoped to this single email by design. Other accounts created before the
-- trigger existed have the same gap, but those records are left untouched.
-- Idempotent — safe to re-run.

-- 1. Profile row. Carries the founder flag here rather than in a follow-up
--    UPDATE: protect_founder_profile is a BEFORE UPDATE trigger, so it does not
--    fire on INSERT.
INSERT INTO public.profiles (id, full_name, email, employment_status, must_change_password, is_founder)
SELECT u.id,
       COALESCE(NULLIF(u.raw_user_meta_data->>'full_name', ''), split_part(u.email, '@', 1)),
       u.email,
       'active',
       false,
       true
FROM auth.users u
WHERE lower(u.email) = 'moekingsworth@gmail.com'
ON CONFLICT (id) DO NOTHING;

-- 2. If the profile row already existed, make sure the founder flag is set.
UPDATE public.profiles
SET is_founder = true
WHERE lower(email) = 'moekingsworth@gmail.com'
  AND is_founder IS DISTINCT FROM true;

-- 3. Super Admin role, so primaryRole() resolves and the full sidebar renders.
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'super_admin'::public.app_role
FROM auth.users u
WHERE lower(u.email) = 'moekingsworth@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;
