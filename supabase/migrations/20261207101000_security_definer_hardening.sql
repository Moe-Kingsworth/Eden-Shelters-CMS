-- SECURITY DEFINER function hardening.
--
-- The production audit found two SECURITY DEFINER functions executable by
-- anon and authenticated. Anon can reach PostgREST RPC endpoints; no application
-- RPC legitimately requires anonymous execution (the only anonymous operations
-- are published job reads and job application inserts, which are direct table
-- operations covered by the RLS migration).
--
-- This migration applies a conservative, catalog-driven policy:
--
--   1. REVOKE EXECUTE from PUBLIC and anon on every SECURITY DEFINER function
--      in public.
--   2. Restore EXECUTE to authenticated and service_role for non-trigger
--      functions, so legitimate RLS helpers and server-side RPCs keep working.
--      Exception: if an anon RLS policy references the function, anon keeps
--      EXECUTE (revoking it would break that policy).
--   3. Trigger functions are never callable by clients. They keep EXECUTE only
--      for service_role; triggers still fire because PostgreSQL does not check
--      EXECUTE at fire time.
--   4. Trigger functions with no explicit search_path get a safe one.
--
-- The catalog-driven approach intentionally does not guess the two live function
-- names. Run supabase/diagnostics/security_definer_functions.sql first and
-- confirm the list. If either flagged function is a non-trigger helper that no
-- application RPC uses, revoke authenticated EXECUTE explicitly:
--
--   REVOKE EXECUTE ON FUNCTION public.<name>(<args>) FROM authenticated;
--
-- This migration has been exercised against an isolated PGlite fixture in
-- supabase/tests/security-definer.test.ts. It is not applied to production.

BEGIN;

DO $$
DECLARE
  f record;
  anon_policy_caller boolean;
  is_trigger boolean;
BEGIN
  FOR f IN
    SELECT p.oid,
           p.proname,
           pg_get_function_identity_arguments(p.oid) AS identity_args,
           p.prorettype,
           p.proconfig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
  LOOP
    is_trigger := f.prorettype = 'pg_catalog.trigger'::regtype;

    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC, anon',
      f.proname,
      f.identity_args
    );

    IF is_trigger THEN
      -- Never callable by a client role.
      EXECUTE format(
        'REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM authenticated',
        f.proname,
        f.identity_args
      );
    ELSE
      -- Preserve the pre-existing authenticated behaviour, minus anon.
      EXECUTE format(
        'GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated',
        f.proname,
        f.identity_args
      );

      -- An anon-facing RLS policy needs the function to remain executable.
      SELECT EXISTS (
        SELECT 1
        FROM pg_policy pol
        WHERE (
          (
            coalesce(pol.polqual::text, '') || ' ' ||
            coalesce(pol.polwithcheck::text, '')
          ) ILIKE '%' || f.proname || '%'
          OR (
            coalesce(pol.polqual::text, '') || ' ' ||
            coalesce(pol.polwithcheck::text, '')
          ) ~ ('funcid ' || f.oid::text || '([^0-9]|$)')
        )
          AND (
            pol.polroles = '{0}'::oid[]
            OR EXISTS (
              SELECT 1
              FROM unnest(pol.polroles) AS pr(role_oid)
              WHERE pr.role_oid = 'anon'::regrole
            )
          )
      ) INTO anon_policy_caller;

      IF anon_policy_caller THEN
        EXECUTE format(
          'GRANT EXECUTE ON FUNCTION public.%I(%s) TO anon',
          f.proname,
          f.identity_args
        );
      END IF;
    END IF;

    -- Trigger functions are the highest-risk SECURITY DEFINER surface because
    -- they normally run while inserting/updating rows. Pin search_path when the
    -- function does not already declare one.
    IF is_trigger AND NOT EXISTS (
      SELECT 1 FROM unnest(coalesce(f.proconfig, ARRAY[]::text[])) AS c
      WHERE c LIKE 'search_path=%'
    ) THEN
      EXECUTE format(
        'ALTER FUNCTION public.%I(%s) SET search_path = public, auth, extensions, pg_temp',
        f.proname,
        f.identity_args
      );
    END IF;

    -- Service role is trusted server-side and retains execution everywhere.
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION public.%I(%s) TO service_role',
      f.proname,
      f.identity_args
    );
  END LOOP;
END
$$;

COMMIT;
