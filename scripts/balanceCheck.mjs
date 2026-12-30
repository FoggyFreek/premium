// Quick balance validation: one idle and one engaged company per ranked term,
// compared seed by seed with a saved baseline.
//
//   npm run balance:3      (or balance:7, balance:15)
//   node scripts/balanceCheck.mjs --years 3|7|15 [--seeds 12] [--set key=value ...] [--save]
//
// The first run saves the baseline. Later runs leave it alone until --save.
// Exits with an error when a balance rule below fails.
import { parseArgs } from "node:util";
import balance from "../balance.json" with { type: "json" };
import { targetHit } from "./benchStrategies.mjs";
import {
  delta,
  findBatch,
  mean,
  median,
  money,
  playBatch,
  profits,
  readReference,
  writeReference,
} from "./benchRun.mjs";

const { values } = parseArgs({
  options: {
    years: { type: "string" },
    seeds: { type: "string", default: "12" },
    set: { type: "string", multiple: true, default: [] },
    save: { type: "boolean", default: false },
  },
});
if (values.save && values.set.length)
  throw Error("Save a baseline without --set, so it matches balance.json.");
const check = findBatch("check", values.years);
const started = Date.now();
const rows = await playBatch(check, "Balance check", values);
const now = profits(rows);
const baseline = readReference(check.lastFile);
const groups = Object.keys(now).map((name) =>
  rows.filter((r) => r.name === name),
);
const sum = (group, key) => group.reduce((n, r) => n + r[key], 0);
const { target } = rows[0];
function change(name) {
  const before = baseline.profits?.[name];
  const seeds = Object.keys(now[name]).filter((s) => before?.[s] !== undefined);
  return seeds.length && seeds.every((s) => now[name][s] === before[s])
    ? "unchanged"
    : delta(now[name], before);
}

console.table(
  groups.map((group) => ({
    strategy: group[0].name,
    "median €M": Number(money(median(group.map((r) => r.profit)))),
    "underwriting €M": Number(money(median(group.map((r) => r.underwriting)))),
    "official €M": Number(money(group.find((r) => r.official).profit)),
    "combined %": Math.round(
      (100 * (sum(group, "claims") + sum(group, "costs"))) /
        sum(group, "premium"),
    ),
    policies: Math.round(median(group.map((r) => r.policies))),
    finished: group.filter((r) => r.completed).length + "/" + group.length,
    [target === null ? "qualified" : `€${target / 1e6}M hits`]:
      group.filter(targetHit).length + "/" + group.length,
    ["vs " + (baseline.version ?? "baseline")]: change(group[0].name),
  })),
);

// Broad rules that hold for any sensible ruleset. Judge smaller shifts by the
// comparison with the baseline.
const [idle, engaged] = groups;
const ahead = idle.map((r) => now.Engaged[r.seed] - r.profit);
const rules = [
  ["Idle never wins", !idle.some(targetHit)],
  ["Engaged can win", engaged.some(targetHit)],
  [
    "Engaged beats idle on average and on most seeds",
    mean(ahead) > 0 && ahead.filter((x) => x > 0).length > ahead.length / 2,
  ],
];
for (const [rule, passed] of rules)
  console.log((passed ? "PASS  " : "FAIL  ") + rule);
if (rules.some(([, passed]) => !passed)) process.exitCode = 1;

if (values.save || (!baseline.profits && !values.set.length)) {
  writeReference(check.lastFile, { version: balance.version, profits: now });
  console.log(`Baseline ${balance.version} saved to ${check.lastFile}`);
}
console.log(
  rows.length + " games in " + Math.round((Date.now() - started) / 1000) + "s",
);
