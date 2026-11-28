import type { Rule } from "./types.js";

/*
 * YOUR RULES TO WRITE.
 * Each one is a small pure function. Use drop-column.ts as the pattern, and
 * dump a real statement's AST to see its shape:
 *
 *   node -e 'require("libpg-query").parse("CREATE INDEX i ON t(a)").then(r => console.log(JSON.stringify(r, null, 2)))'
 *
 * Then replace the `return []` and turn the matching `it.todo` in
 * test/rules.test.ts into a real test.
 */

export const dropTable: Rule = {
  id: "drop-table",
  description: "Dropping a table is irreversible and breaks any code still using it.",
  defaultSeverity: "error",
  check(stmt) {
    if (!("DropStmt" in stmt)) return [];
    const { removeType, objects = [] } = stmt.DropStmt;
    if (removeType !== "OBJECT_TABLE") return [];

    // Each object is a List of name parts: ["users"] or ["public", "users"].
    return objects.map((obj) => {
      const parts = "List" in obj ? (obj.List.items ?? []) : [];
      const name = parts
        .map((p) => ("String" in p ? (p.String.sval ?? "") : ""))
        .filter((s) => s !== "")
        .join(".");
      return {
        message:
          `Dropping table "${name || "<unknown>"}". ` +
          "Remove all code that uses the table and deploy first, then drop it in a later migration.",
      };
    });
  },
};

export const createIndexNonConcurrent: Rule = {
  id: "create-index-non-concurrent",
  description: "CREATE INDEX without CONCURRENTLY blocks writes to the table while it builds.",
  defaultSeverity: "error",
  check(stmt) {
    if (!("IndexStmt" in stmt)) return [];
    const { concurrent, idxname, relation } = stmt.IndexStmt;
    if (concurrent === true) return [];

    const table = [relation?.schemaname, relation?.relname].filter(Boolean).join(".");
    return [
      {
        message:
          `Creating index "${idxname ?? "<unnamed>"}" on "${table || "<unknown>"}" without CONCURRENTLY. ` +
          "Use CREATE INDEX CONCURRENTLY (outside a transaction) so writes keep flowing while it builds.",
      },
    ];
  },
};

export const setNotNull: Rule = {
  id: "set-not-null",
  description: "SET NOT NULL scans the whole table under an exclusive lock.",
  defaultSeverity: "warning",
  // Hint: AlterTableCmd subtype "AT_SetNotNull".
  check: () => [],
};

export const alterColumnType: Rule = {
  id: "alter-column-type",
  description: "Changing a column's type usually rewrites the entire table under an exclusive lock.",
  defaultSeverity: "error",
  // Hint: AlterTableCmd subtype "AT_AlterColumnType".
  check: () => [],
};

export const constraintNotValid: Rule = {
  id: "constraint-not-valid",
  description:
    "Adding a foreign key or check constraint validates every existing row under a lock. Add it NOT VALID, then VALIDATE separately.",
  defaultSeverity: "warning",
  // Hint: AlterTableCmd "AT_AddConstraint" whose Constraint contype is
  // CONSTR_FOREIGN or CONSTR_CHECK and `skip_validation` is not true.
  check: () => [],
};

export const rename: Rule = {
  id: "rename",
  description: "Renaming a table or column breaks running code that uses the old name.",
  defaultSeverity: "error",
  // Hint: RenameStmt with renameType "OBJECT_TABLE" or "OBJECT_COLUMN".
  check: () => [],
};
