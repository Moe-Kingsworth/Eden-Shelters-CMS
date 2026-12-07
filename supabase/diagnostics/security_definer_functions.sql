-- Read-only diagnostics: SECURITY DEFINER functions and their callers.
--
-- Run this in the Supabase SQL editor (or psql as a read-only role) against the
-- live project. It does not modify anything.
--
-- Purpose
-- -------
-- The production audit reported two SECURITY DEFINER functions executable by
-- anon and authenticated but did not name them. PostgREST's schema-cache
-- endpoint is service-role-only, so the names could not be recovered with the
-- public anon key. This query supplies the authoritative list.

-- 1. Every SECURITY DEFINER function in the public schema, with the effective
--    EXECUTE privileges and its full definition.
SELECT
  n.nspname                                   AS schema,
  p.proname                                   AS function,
  pg_get_function_identity_arguments(p.oid)   AS arguments,
  pg_get_userbyid(p.proowner)                 AS owner,
  p.prorettype::regtype                       AS returns,
  p.proconfig                                 AS function_config,
  p.proacl                                    AS acl,
  has_function_privilege('anon', p.oid, 'EXECUTE')          AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute,
  has_function_privilege('service_role', p.oid, 'EXECUTE')  AS service_role_can_execute,
  pg_get_functiondef(p.oid)                   AS definition
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prosecdef
ORDER BY anon_can_execute DESC, authenticated_can_execute DESC, p.proname;

-- 2. Functions referenced by RLS policies. Those functions must remain callable
--    by the roles in `roles`; do not revoke EXECUTE from them.
SELECT
  schemaname,
  tablename,
  policyname,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND (
    coalesce(qual, '') ~ '[a-z_][a-z0-9_]*\s*\('
    OR coalesce(with_check, '') ~ '[a-z_][a-z0-9_]*\s*\('
  )
ORDER BY tablename, policyname;

-- 3. Table-level RLS state (confirm the companion migration is needed/applied).
SELECT
  c.relname                AS table_name,
  c.relrowsecurity         AS rls_enabled,
  c.relforcerowsecurity    AS rls_forced,
  pg_get_userbyid(c.relowner) AS owner,
  count(p.polname)         AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policy p ON p.polrelid = c.oid
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
GROUP BY c.relname, c.relrowsecurity, c.relforcerowsecurity, c.relowner
ORDER BY rls_enabled, table_name;
