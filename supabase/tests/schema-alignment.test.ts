import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Guards the schema-alignment proposal against drift:
 *  - every live table discovered by the read-only inventory is documented;
 *  - every inventory entry declares its columns;
 *  - the portal tables that are missing from the live project are named;
 *  - no new migration recreates a live table (which would duplicate it).
 */

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

type Inventory = {
  tables: Record<string, { columns: string[] }>;
};

const inventory = JSON.parse(
  readFileSync(join(ROOT, "supabase/diagnostics/live_schema_inventory.json"), "utf8"),
) as Inventory;

const proposal = readFileSync(join(ROOT, "docs/schema-alignment-proposal.md"), "utf8");
const liveTables = Object.keys(inventory.tables);

describe("schema alignment proposal", () => {
  it("covers the 21 live tables", () => {
    expect(liveTables).toHaveLength(21);
    for (const table of liveTables) {
      expect(proposal).toContain(`\`${table}\``);
    }
  });

  it("records at least one column for every live table", () => {
    for (const [table, entry] of Object.entries(inventory.tables)) {
      expect(entry.columns.length, table).toBeGreaterThan(0);
    }
  });

  it("names the portal tables that are absent from the live project", () => {
    for (const table of [
      "user_roles",
      "user_permissions",
      "role_permission_defaults",
      "attendance_records",
      "audit_logs",
    ]) {
      expect(proposal).toContain(table);
    }
  });

  it("detects a hypothetical duplicate table", () => {
    const duplicate = "CREATE TABLE IF NOT EXISTS public.staff (id int);";
    const pattern = new RegExp(
      `create\\s+table(?:\\s+if\\s+not\\s+exists)?\\s+(?:public\\.)?"?staff"?\\b`,
      "i",
    );
    expect(duplicate).toMatch(pattern);
  });

  it("does not recreate a live table in any new migration", () => {
    const dir = join(ROOT, "supabase/migrations");
    const newMigrations = readdirSync(dir).filter(
      (file) => file.endsWith(".sql") && file >= "20261207",
    );

    for (const file of newMigrations) {
      const sql = readFileSync(join(dir, file), "utf8");
      for (const table of liveTables) {
        const pattern = new RegExp(
          `create\\s+table(?:\\s+if\\s+not\\s+exists)?\\s+(?:public\\.)?"?${table}"?\\b`,
          "i",
        );
        expect(sql, `${file} must not recreate live table ${table}`).not.toMatch(pattern);
      }
    }
  });
});
