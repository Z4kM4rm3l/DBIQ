import { parse, type Node } from "libpg-query";
import { describe, expect, it } from "vitest";
import { createIndexNonConcurrent, dropTable, setNotNull } from "../src/rules/stubs.js";
import { dropColumn } from "../src/rules/drop-column.js";

/** Parse a single SQL statement into the AST node a rule receives. */
async function stmt(sql: string): Promise<Node> {
  const { stmts = [] } = await parse(sql);
  const node = stmts[0]?.stmt;
  if (node === undefined) throw new Error(`no statement parsed from: ${sql}`);
  return node;
}

describe("drop-column", () => {
  it("flags ALTER TABLE ... DROP COLUMN", async () => {
    const v = dropColumn.check(await stmt("ALTER TABLE users DROP COLUMN email"));
    expect(v).toHaveLength(1);
    expect(v[0]?.message).toContain('"email"');
    expect(v[0]?.message).toContain('"users"');
  });

  it("flags every dropped column in one statement", async () => {
    const v = dropColumn.check(await stmt("ALTER TABLE users DROP COLUMN a, DROP COLUMN b"));
    expect(v).toHaveLength(2);
  });

  it("ignores ADD COLUMN", async () => {
    expect(dropColumn.check(await stmt("ALTER TABLE users ADD COLUMN age int"))).toEqual([]);
  });

  it("ignores unrelated statements", async () => {
    expect(dropColumn.check(await stmt("SELECT 1"))).toEqual([]);
  });
});

// Your turn: write these by hand, following the drop-column tests above.
describe("drop-table", () => {
  it("flags DROP TABLE", async () => {
    const v = dropTable.check(await stmt("DROP TABLE users"));
    expect(v).toHaveLength(1);
    expect(v[0]?.message).toContain('"users"');
  });

  it("flags every table in DROP TABLE a, b", async () => {
    expect(dropTable.check(await stmt("DROP TABLE a, b"))).toHaveLength(2);
  });

  it("keeps the schema in the name", async () => {
    const v = dropTable.check(await stmt("DROP TABLE public.users"));
    expect(v[0]?.message).toContain('"public.users"');
  });

  it("ignores DROP INDEX", async () => {
    expect(dropTable.check(await stmt("DROP INDEX ix_users_email"))).toEqual([]);
  });
});

describe("create-index-non-concurrent", () => {
  it("flags CREATE INDEX without CONCURRENTLY", async () => {
    const v = createIndexNonConcurrent.check(await stmt("CREATE INDEX ix_users_email ON users (email)"));
    expect(v).toHaveLength(1);
    expect(v[0]?.message).toContain('"ix_users_email"');
    expect(v[0]?.message).toContain('"users"');
  });

  it("flags CREATE UNIQUE INDEX without CONCURRENTLY", async () => {
    const v = createIndexNonConcurrent.check(await stmt("CREATE UNIQUE INDEX ix ON users (email)"));
    expect(v).toHaveLength(1);
  });

  it("keeps the schema in the table name", async () => {
    const v = createIndexNonConcurrent.check(await stmt("CREATE INDEX ix ON public.users (email)"));
    expect(v[0]?.message).toContain('"public.users"');
  });

  it("allows CREATE INDEX CONCURRENTLY", async () => {
    const v = createIndexNonConcurrent.check(await stmt("CREATE INDEX CONCURRENTLY ix ON users (email)"));
    expect(v).toEqual([]);
  });

  it("ignores unrelated statements", async () => {
    expect(createIndexNonConcurrent.check(await stmt("DROP INDEX ix"))).toEqual([]);
  });
});

describe("set-not-null", () => {
  it("flags ALTER COLUMN ... SET NOT NULL", async () => {
    const v = setNotNull.check(await stmt("ALTER TABLE users ALTER COLUMN email SET NOT NULL"));
    expect(v).toHaveLength(1);
    expect(v[0]?.message).toContain('"email"');
    expect(v[0]?.message).toContain('"users"');
  });

  it("flags every SET NOT NULL in one statement", async () => {
    const v = setNotNull.check(
      await stmt("ALTER TABLE public.users ALTER COLUMN a SET NOT NULL, ALTER COLUMN b SET NOT NULL"),
    );
    expect(v).toHaveLength(2);
    expect(v[0]?.message).toContain('"public.users"');
  });

  it("ignores DROP NOT NULL", async () => {
    expect(setNotNull.check(await stmt("ALTER TABLE users ALTER COLUMN email DROP NOT NULL"))).toEqual([]);
  });

  it("ignores unrelated statements", async () => {
    expect(setNotNull.check(await stmt("SELECT 1"))).toEqual([]);
  });
});

describe("alter-column-type", () => {
  it.todo("flags ALTER COLUMN ... TYPE");
});

describe("constraint-not-valid", () => {
  it.todo("flags ADD FOREIGN KEY without NOT VALID");
  it.todo("flags ADD CHECK without NOT VALID");
  it.todo("allows ADD FOREIGN KEY ... NOT VALID");
  it.todo("ignores ADD PRIMARY KEY and UNIQUE (different rule territory)");
});

describe("rename", () => {
  it.todo("flags ALTER TABLE ... RENAME TO");
  it.todo("flags ALTER TABLE ... RENAME COLUMN");
});
