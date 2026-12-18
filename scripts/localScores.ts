import { readFileSync } from "node:fs";
// Node 22.12 needs --experimental-sqlite. Keep the rest of Vite usable without it.
export const sqlite = process.getBuiltinModule("node:sqlite");

export function localScores(path: string) {
  const db = new sqlite.DatabaseSync(path);
  db.exec(readFileSync("migrations/0001_scores.sql", "utf8"));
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
