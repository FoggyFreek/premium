// Fast, repeatable benchmarks of the ranked challenges.
//
//   node scripts/bench.mjs [--years 3|7|15] [--seeds 24] [--only text] [--set key=value ...] [--keep]
//
// Edit the engine, balance.json or benchStrategies.mjs and run it again: each
// strategy is compared, seed by seed, with the run before. --keep leaves the
// previous results as the reference, to try several changes against one start.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import balance from "../balance.json" with { type: "json" };
import { benchmarks, targetHit } from "./benchStrategies.mjs";

const { values } = parseArgs({
  options: {
    years: { type: "string", default: "3" },
    seeds: { type: "string", default: "24" },
    only: { type: "string" },
    set: { type: "string", multiple: true, default: [] },
    keep: { type: "boolean", default: false },
  },
});
const benchmark = benchmarks.find((b) => String(b.years) === values.years);
if (!benchmark) throw Error("Use --years 3, 7 or 15.");
const seeds = Number(values.seeds);
if (!Number.isSafeInteger(seeds) || seeds < 1)
  throw Error("Use --seeds with a positive integer.");
const { batch, years, lab, lastFile, officialFile, timeline, fullTimeline } =
  benchmark;
const started = Date.now();
// One prebuilt file starts faster and runs without the loader's overhead.
const bundle = (entry, outfile) =>
  build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    logLevel: "warning",
  });
await bundle("scripts/rankedLab.mjs", lab);
const params = Object.fromEntries(
  values.set.map((entry) => {
    const [key, value] = entry.split("=");
    if (!balance.values[key] || !Number.isFinite(Number(value)))
      throw Error("Use --set key=number with a key of balance.json: " + entry);
    return [key, Number(value)];
  }),
);
console.log(
  `Ranked benchmark · ${years} years · ${seeds} ${seeds === 1 ? "seed" : "seeds"}`,
);
execFileSync(process.execPath, [lab, batch], {
  stdio: ["ignore", "ignore", "inherit"],
  env: {
    ...process.env,
    BENCH_SEEDS: values.seeds,
    BENCH_ONLY: values.only ?? "",
    PARAMS: values.set.length ? JSON.stringify(params) : "",
  },
});

const rows = readFileSync(`reports/rank-${batch}.jsonl`, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const { target } = rows[0];
const last = existsSync(lastFile)
  ? JSON.parse(readFileSync(lastFile, "utf8"))
  : {};
const now = {};
for (const r of rows) (now[r.name] ??= {})[r.seed] = r.profit;

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
};
const money = (n) => (n / 1e6).toFixed(2);
const delta = (name, reference) => {
  const d = Object.entries(now[name])
    .filter(([seed]) => reference?.[seed] !== undefined)
    .map(([seed, profit]) => profit - reference[seed]);
  if (!d.length) return "-";
  const better = Math.round((100 * d.filter((x) => x > 0).length) / d.length);
  return (mean(d) >= 0 ? "+" : "") + money(mean(d)) + " (" + better + "% up)";
};
const names = Object.keys(now);
console.table(
  names.map((name) => {
    const group = rows.filter((r) => r.name === name);
    const hits = group.filter(targetHit).length;
    const orders = group.flatMap((r) =>
      r.officeOrders.slice(0, 1).map((o) => o.day),
    );
    const sum = (key) => group.reduce((n, r) => n + r[key], 0);
    return {
      strategy: name,
      "median €M": Number(money(median(group.map((r) => r.profit)))),
      "underwriting €M": Number(
        money(median(group.map((r) => r.underwriting))),
      ),
      "first order day": orders.length ? median(orders) : "-",
      builders: orders.length,
      "covered years": group.reduce((n, r) => n + r.treaties.length, 0),
      policies: Math.round(median(group.map((r) => r.policies))),
      "official €M": Number(money(group.find((r) => r.official).profit)),
      "combined %": Math.round(
        (100 * (sum("claims") + sum("costs"))) / sum("premium"),
      ),
      [target === null ? "Qualified" : `€${target / 1e6}M hits`]:
        hits + "/" + group.length,
      "win %": Math.round((1000 * hits) / group.length) / 10,
      "net losses": group.filter((r) => r.profit < 0).length,
      ["vs " + names[0]]: name === names[0] ? "" : delta(name, now[names[0]]),
      "vs last run": delta(name, last[name]),
    };
  }),
);
if (!values.keep) writeFileSync(lastFile, JSON.stringify({ ...last, ...now }));

writeFileSync(
  officialFile,
  rows
    .filter((r) => r.official)
    .map((r) => JSON.stringify(r))
    .join("\n") + "\n",
);
execFileSync(
  process.execPath,
  ["--import", "tsx", "scripts/timeline.ts", officialFile, "--out", timeline],
  { stdio: "inherit" },
);
// Keep a complete set of timelines when a later experiment uses --only or --set.
if (!values.only && !values.set?.length) {
  copyFileSync(timeline, fullTimeline);
  console.log(fullTimeline + " · all strategies on the official seed");
}
console.log(
  rows.length + " games in " + Math.round((Date.now() - started) / 1000) + "s",
);
