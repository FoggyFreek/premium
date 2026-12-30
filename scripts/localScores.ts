import { readdirSync, readFileSync } from "node:fs";
// Node 22.12 needs --experimental-sqlite. Keep the rest of Vite usable without it.
export const sqlite = process.getBuiltinModule("node:sqlite");

export function localScores(path: string) {
  const db = new sqlite.DatabaseSync(path);
  try {
    // Serialize local server startups and commit the schema and counter together.
    db.exec("PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE");
    const applied = (
      db.prepare("PRAGMA user_version").get() as { user_version: number }
    ).user_version;
    const files = readdirSync("migrations").sort();
    for (const file of files.slice(applied)) {
      let sql = readFileSync("migrations/" + file, "utf8");
      // Older local servers could stop after any ADD COLUMN. Resume those
      // scripts without skipping the rest, including the new board index.
      if (file === "0002_runs.sql" || file === "0003_conduct.sql") {
        const columns = new Set(
          db
            .prepare("PRAGMA table_info(scores)")
            .all()
            .map((row) => row.name),
        );
        sql = sql.replace(
          /^ALTER TABLE scores ADD COLUMN (\w+) [^;]+;/gm,
          (statement, name) => (columns.has(name) ? "" : statement),
        );
      }
      db.exec(sql);
    }
    if (applied < files.length)
      db.exec("PRAGMA user_version = " + files.length);
    db.exec("COMMIT");
  } catch (error) {
    db.close(); // Rolls back the open transaction.
    throw error;
  }
  return {
    close: () => db.close(),
    prepare: (sql: string) => ({
      bind: (...args: (string | number)[]) => ({
        async all<T>() {
          return { results: db.prepare(sql).all(...args) as T[] };
        },
      }),
    }),
  };
}
