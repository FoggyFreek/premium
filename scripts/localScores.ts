import { readdirSync, readFileSync } from "node:fs";
// Node 22.12 needs --experimental-sqlite. Keep the rest of Vite usable without it.
export const sqlite = process.getBuiltinModule("node:sqlite");

export function localScores(path: string) {
  const db = new sqlite.DatabaseSync(path);
  // Like D1, apply each migration once. A board from before this counter starts
  // at 0, and repeating the first migration changes nothing.
  const applied = (
    db.prepare("PRAGMA user_version").get() as { user_version: number }
  ).user_version;
  const files = readdirSync("migrations").sort();
  for (const file of files.slice(applied))
    db.exec(readFileSync("migrations/" + file, "utf8"));
  db.exec("PRAGMA user_version = " + files.length);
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
