// node --import tsx scripts/eraPlaytest.ts [number of seeds]
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { act } from "../src/engine/actions";
import { create, market, standard, world } from "../src/engine/model";
import { steady } from "../src/engine/republic";
import { tick } from "../src/engine/tick";
import { opportunity } from "../src/engine/underwriting";

const runs = Number(process.argv[2] ?? 64);
assert(Number.isSafeInteger(runs) && runs > 0);
const seedFor = (i: number) => (Math.imul(i, 0x9e3779b1) + 1) >>> 0;

function play(seed: number, priceToMarket = false) {
  const g = create(seed);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 1, delta: 3 });
  const launch = world.lines.map((_, line) => {
    const x = standard(g.p, line);
    if (priceToMarket) x.base = Math.round(1.15 * market(g, line));
    act(g, { kind: "product", line, value: x });
    const f = opportunity(g, line, x);
    assert(f.lossRatio !== null);
    return {
      lossRatio: f.lossRatio,
      takeUp: f.demandAt(x.base),
      margin: f.expectedPremium * (1 - f.lossRatio / 100),
    };
  });
  while (g.day < 365 && !g.ending) tick(g);
  const { profit, combined, solvency } = g.reports[0];
  assert(combined !== null);
  return {
    seed,
    launch,
    policies: g.policies,
    profit,
    combined,
    solvency,
    ending: g.ending,
  };
}
type Run = ReturnType<typeof play>;

function distribution(values: number[]) {
  values.sort((a, b) => a - b);
  const q = (p: number) =>
    Number(values[Math.round(p * (values.length - 1))].toFixed(3));
  return { min: q(0), p05: q(0.05), median: q(0.5), p95: q(0.95), max: q(1) };
}

function leaders(rows: Run[], field: keyof Run["launch"][number]) {
  const best = field === "lossRatio" ? Math.min : Math.max;
  const counts = world.lines.map(() => 0);
  for (const { launch } of rows) {
    const values = launch.map((x) => x[field]);
    counts[values.indexOf(best(...values))]++;
  }
  return Object.fromEntries(world.lines.map((name, l) => [name, counts[l]]));
}

function summary(rows: Run[]) {
  return {
    failures: rows.filter((r) => r.ending).map((r) => r.seed),
    profitable: rows.filter((r) => r.profit > 0).length,
    policies: distribution(rows.map((r) => r.policies)),
    profit: distribution(rows.map((r) => r.profit)),
    combinedPct: distribution(rows.map((r) => r.combined)),
    solvencyPct: distribution(rows.map((r) => r.solvency)),
    highestProjectedMargin: leaders(rows, "margin"),
    highestProjectedTakeUp: leaders(rows, "takeUp"),
    lowestProjectedLossRatio: leaders(rows, "lossRatio"),
    projectedLossRatioPct: Object.fromEntries(
      world.lines.map((name, l) => [
        name,
        distribution(rows.map((r) => r.launch[l].lossRatio)),
      ]),
    ),
  };
}

const live: Run[] = [],
  calm: Run[] = [],
  priced: Run[] = [];
for (let i = 0; i < runs; i++) {
  const seed = seedFor(i);
  live.push(play(seed));
  priced.push(play(seed, true));
  // steady replaces this seed in the cache. Always run the control last.
  steady(seed);
  calm.push(play(seed));
}
const report = {
  runs,
  method:
    "First seeds from eraAudit. Aurel HQ, 3 extra claims staff, all standard products, no further actions for 365 days. Projected margin is opening annual direct premium less forecast claims, before expenses.",
  baseline:
    "Steady preserves starting geography and historical tariffs, flattens future local risk, neutralises national frequency and demand, and removes future mapped hazards. Other gameplay can still vary.",
  live: summary(live),
  steady: summary(calm),
  liveMinusSteady: {
    policies: distribution(live.map((r, i) => r.policies - calm[i].policies)),
    profit: distribution(live.map((r, i) => r.profit - calm[i].profit)),
    combinedPoints: distribution(
      live.map((r, i) => r.combined - calm[i].combined),
    ),
  },
  liveAt115PctOfOpeningMarket: summary(priced),
};
const path = `reports/era-playtest-${runs}.json`;
mkdirSync("reports", { recursive: true });
writeFileSync(path, JSON.stringify(report, null, 2) + "\n");
console.log(`Played ${runs} seeds in each of three scenarios. See ${path}`);
