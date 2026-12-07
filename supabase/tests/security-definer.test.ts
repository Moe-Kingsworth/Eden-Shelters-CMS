import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

/**
 * Isolated tests for SECURITY DEFINER hardening. Runs against in-process
 * PostgreSQL (PGlite), never production.
 */

const MIGRATION = readFileSync(
  fileURLToPath(
    new URL("../migrations/20261207101000_security_definer_hardening.sql", import.meta.url),
  ),
  "utf8",
);

const BOOTSTRAP = String.raw`
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;

CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE public.t (id int PRIMARY KEY);
INSERT INTO public.t VALUES (1);

CREATE FUNCTION public.read_fn() RETURNS text
LANGUAGE sql SECURITY DEFINER AS $$ SELECT 'ok' $$;

CREATE FUNCTION public.invoker_fn() RETURNS text
LANGUAGE sql AS $$ SELECT 'invoker-ok' $$;

CREATE FUNCTION public.trigger_fn() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN NEW; END $$;

CREATE FUNCTION public.policy_fn() RETURNS boolean
LANGUAGE sql SECURITY DEFINER AS $$ SELECT true $$;

ALTER TABLE public.t ENABLE ROW LEVEL SECURITY;
CREATE POLICY anon_policy ON public.t FOR SELECT TO anon USING (public.policy_fn());
GRANT SELECT ON public.t TO anon;

-- Simulate the insecure default (EXECUTE is granted to PUBLIC by default, and
-- the audit found explicit anon/authenticated grants too).
GRANT EXECUTE ON FUNCTION public.read_fn() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invoker_fn() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trigger_fn() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.policy_fn() TO PUBLIC, anon, authenticated;
`;

async function privilege(db: PGlite, role: string, fn: string): Promise<boolean> {
  const result = await db.query<{ ok: boolean }>(
    "SELECT has_function_privilege($1, $2, 'EXECUTE') AS ok",
    [role, fn],
  );
  return result.rows[0]?.ok === true;
}

describe("SECURITY DEFINER hardening", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(BOOTSTRAP);
    await db.exec(MIGRATION);
  }, 60000);

  afterAll(async () => {
    await db.close();
  });

  it("revokes anonymous execution from non-policy SECURITY DEFINER functions", async () => {
    expect(await privilege(db, "anon", "public.read_fn()")).toBe(false);
    // Authenticated behaviour is preserved for RPCs and RLS helpers.
    expect(await privilege(db, "authenticated", "public.read_fn()")).toBe(true);
    expect(await privilege(db, "service_role", "public.read_fn()")).toBe(true);
  });

  it("revokes both client roles from trigger functions", async () => {
    expect(await privilege(db, "anon", "public.trigger_fn()")).toBe(false);
    expect(await privilege(db, "authenticated", "public.trigger_fn()")).toBe(false);
    // Trigger functions still fire; PostgreSQL does not check EXECUTE at fire time.
    expect(await privilege(db, "service_role", "public.trigger_fn()")).toBe(true);
  });

  it("sets a safe search_path on trigger functions", async () => {
    const result = await db.query<{ proconfig: string[] | null }>(
      "SELECT proconfig FROM pg_proc WHERE proname = 'trigger_fn'",
    );
    expect(result.rows[0]?.proconfig?.some((c) => c.startsWith("search_path="))).toBe(true);
  });

  it("keeps anon execution when an anon-facing RLS policy calls the function", async () => {
    expect(await privilege(db, "anon", "public.policy_fn()")).toBe(true);
    expect(await privilege(db, "authenticated", "public.policy_fn()")).toBe(true);
  });

  it("preserves anon RLS reads that depend on a SECURITY DEFINER helper", async () => {
    await db.exec("RESET ROLE; SET ROLE anon;");
    const result = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.t");
    expect(Number(result.rows[0]?.n)).toBe(1);
    await db.exec("RESET ROLE;");
  });

  it("does not touch ordinary (SECURITY INVOKER) functions", async () => {
    expect(await privilege(db, "anon", "public.invoker_fn()")).toBe(true);
  });

  it("blocks anonymous RPC calls and allows authenticated calls", async () => {
    await db.exec("RESET ROLE; SET ROLE anon;");
    await expect(db.query("SELECT public.read_fn()")).rejects.toThrow(/permission denied/i);

    await db.exec("RESET ROLE; SET ROLE authenticated;");
    const result = await db.query<{ read_fn: string }>("SELECT public.read_fn()");
    expect(result.rows[0]?.read_fn).toBe("ok");
    await db.exec("RESET ROLE;");
  });
});
