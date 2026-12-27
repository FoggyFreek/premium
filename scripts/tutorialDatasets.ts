// Plays both sides of every lesson comparison and stores the outcome for the
// tutorial's charts. Run it after a simulation, balance or lesson change:
//   node --import tsx scripts/tutorialDatasets.ts [lesson ...]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { lessons } from "../src/lib/tutorial/lessons";
import { compare, type Dataset } from "../src/lib/tutorial/play";

const path = "src/config/tutorial.json";
const only = process.argv.slice(2);
const old: Record<string, Dataset> = existsSync(path)
  ? JSON.parse(readFileSync(path, "utf8"))
  : {};
const next: Record<string, Dataset> = {};
for (const lesson of lessons) {
  if (!lesson.compare) continue;
  if (only.length && !only.includes(lesson.id)) {
    if (old[lesson.id]) next[lesson.id] = old[lesson.id];
    continue;
  }
  const set = (next[lesson.id] = compare(lesson));
  const end = (t: Dataset["with"]) => t.ending || t.values.at(-1);
  console.log(lesson.id, "|", end(set.without), "|", end(set.with));
}
writeFileSync(
  path,
  "{\n" +
    Object.entries(next)
      .map(([id, set]) => `  "${id}": ${JSON.stringify(set)}`)
      .join(",\n") +
    "\n}\n",
);
