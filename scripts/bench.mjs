// Repeatable strategy benchmarks of the ranked challenges. To validate a change,
// use the lean balanceCheck.mjs.
//
//   node scripts/bench.mjs [--years 3|7|15] [--seeds 24] [--only text] [--set key=value ...] [--keep]
//
// Edit the engine, balance.json or benchStrategies.mjs and run it again: each
// strategy is compared, seed by seed, with the run before. --keep leaves the
// previous results as the reference, to try several changes against one start.
import { execFileSync } from "node:child_process";
import { copyFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { targetHit } from "./benchStrategies.mjs";
import {
  delta,
  findBatch,
  median,
  money,
  playBatch,
  profits,
  readReference,
  writeReference,
} from "./benchRun.mjs";

const { values } = parseArgs({
  options: {
    years: { type: "string", default: "3" },
    seeds: { type: "string", default: "24" },
    only: { type: "string" },
    set: { type: "string", multiple: true, default: [] },
    keep: { type: "boolean", default: false },
  },
});
const benchmark = findBatch("bench", values.years);
const { lastFile, officialFile, timeline, fullTimeline } = benchmark;
const started = Date.now();
const rows = await playBatch(benchmark, "Ranked benchmark", values);
const { target } = rows[0];
const last = readReference(lastFile);
const now = profits(rows);
const names = Object.keys(now);
console.table(
  names.map((name) => {
    const group = rows.filter((r) => r.name === name);
    const official = group.find((r) => r.official);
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
      "official €M": Number(money(official.profit)),
      "score /200": official.rankedScore ?? "-",
      "combined %": Math.round(
        (100 * (sum("claims") + sum("costs"))) / sum("premium"),
      ),
      [target === null ? "Qualified" : `€${target / 1e6}M hits`]:
        hits + "/" + group.length,
      "win %": Math.round((1000 * hits) / group.length) / 10,
      "net losses": group.filter((r) => r.profit < 0).length,
      ["vs " + names[0]]:
        name === names[0] ? "" : delta(now[name], now[names[0]]),
      "vs last run": delta(now[name], last[name]),
    };
  }),
);
if (!values.keep) writeReference(lastFile, { ...last, ...now });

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
