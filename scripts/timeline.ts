// Turns benchmark runs into one self-contained page of stacked timelines.
//
//   node --import tsx scripts/timeline.ts <file...> [--top N] [--match text] [--out file.html]
//
// Accepted files:
//   .jsonl  rows with a `timeline` (rankedLab.mjs <batch> --timeline) or a `playtest`
//   .json   one such row, a saved playtest, or an array of either
// Playtests are replayed against the current engine and balance.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { parseArgs } from "node:util";
import { act } from "../src/engine/actions";
import { create } from "../src/engine/model";
import type { Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { setLanguage, translator } from "../src/lib/i18n";
import { nl } from "../src/lib/locales/nl";
import { tracer, type Timeline } from "./timeline/trace";

type Row = {
  name?: string;
  openingPair?: string;
  seed?: number;
  version?: string;
  timeline?: Timeline;
  playtest?: Playtest;
  logs?: Playtest["logs"];
};

function replayed(run: Playtest) {
  const g = create(run.seed, run.initial);
  g.campaign = run.campaign ?? null;
  const trace = tracer(g);
  const advance = (day: number) => {
    while (g.day < day && !g.ending) {
      tick(g);
      trace.day();
    }
  };
  for (const entry of run.logs) {
    if (entry.kind !== "decision" || !entry.action) continue;
    advance(entry.day);
    act(g, entry.action);
  }
  advance(run.day);
  if (g.day < run.day)
    console.warn(
      "Replay ended on day " +
        g.day +
        " of " +
        run.day +
        ": the playtest does not match the current engine.",
    );
  return trace.done();
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "reports/timeline.html" },
    top: { type: "string" },
    match: { type: "string" },
  },
});
if (!positionals.length) {
  console.error(
    "Usage: node --import tsx scripts/timeline.ts <file...> [--top N] [--match text] [--out file.html]",
  );
  process.exit(1);
}

const rows: (Row & { name: string })[] = [];
for (const file of positionals) {
  const text = readFileSync(file, "utf8");
  const parsed: Row[] = file.endsWith(".jsonl")
    ? text
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [JSON.parse(text)].flat();
  parsed.forEach((row, i) =>
    rows.push({
      ...row,
      name:
        row.name ??
        basename(file).replace(/\.jsonl?$/, "") +
          (parsed.length > 1 ? " #" + (i + 1) : ""),
    }),
  );
}

let runs = rows
  .filter((row) => !values.match || row.name.includes(values.match))
  .map((row) => {
    const playtest =
      row.playtest ?? (row.logs ? (row as unknown as Playtest) : undefined);
    const timeline = row.timeline ?? (playtest && replayed(playtest));
    if (!timeline)
      throw Error(
        row.name + " has no timeline or playtest. Rerun it with --timeline.",
      );
    return {
      name: row.name,
      seed: row.seed ?? playtest?.seed,
      version: row.timeline ? row.version : undefined,
      ...timeline,
    };
  });
if (values.top)
  runs = runs
    .sort((a, b) => b.total.profit - a.total.profit)
    .slice(0, Number(values.top));
if (!runs.length) throw Error("No runs to draw.");

const template = readFileSync(
  new URL("./timeline/page.html", import.meta.url),
  "utf8",
);
// Resolve the event labels once so the offline page only needs its own messages.
setLanguage("nl");
const tr = translator("benchmark");
// Opening pairs use the catalogue's product names in both languages.
const pairNames = rows
  .filter((r) => r.openingPair && r.name.includes(" + "))
  .map(({ name }) => [
    name,
    name
      .split(" + ")
      .map((line) => tr(line))
      .join(" + "),
  ]);
const labels = new Set(
  runs.flatMap((r) => [
    ...r.events.map((e) => e.label),
    ...(r.economy ?? []).map((year) => year.climate),
  ]),
);
const current = JSON.parse(
  readFileSync(new URL("../balance.json", import.meta.url), "utf8"),
).version;
const data = JSON.stringify({
  made: new Date().toISOString().slice(0, 10),
  version: [...new Set(runs.map((r) => r.version ?? current))].join(" / "),
  dutch: {
    ...nl.benchmark,
    ...Object.fromEntries(pairNames),
    ...Object.fromEntries(Array.from(labels, (label) => [label, tr(label)])),
  },
  runs,
}).replaceAll("<", "\\u003c");
mkdirSync(dirname(values.out), { recursive: true });
writeFileSync(
  values.out,
  template.replace("__DATA__", () => data),
);
console.log(values.out + " · " + runs.length + " runs");
