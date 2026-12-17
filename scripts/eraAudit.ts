// node --import tsx scripts/eraAudit.ts [number of seeds]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import world from "../src/config/world.json";
import { forecast } from "../src/engine/eraResearch";
import {
  families,
  HISTORY,
  HORIZON,
  nationalRate,
  republic,
  yearLabel,
  type Family,
  type Republic,
} from "../src/engine/republic";

const runs = Number(process.argv[2] ?? 1000);
assert(Number.isSafeInteger(runs) && runs > 0);
const seedFor = (i: number) => (Math.imul(i, 0x9e3779b1) + 1) >>> 0;
const round = (x: number) => Number(x.toFixed(4));
const pct = (n: number, total = runs) => round((100 * n) / total);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => sum(xs) / xs.length;
const hash = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
function distribution(xs: number[]) {
  const sorted = xs.slice().sort((a, b) => a - b);
  const q = (p: number) => round(sorted[Math.round(p * (sorted.length - 1))]);
  return { min: q(0), p05: q(0.05), median: q(0.5), p95: q(0.95), max: q(1), mean: round(mean(xs)) };
}
type Tally = Record<string, number>;
function count(tally: Tally, key: string) {
  tally[key] = (tally[key] ?? 0) + 1;
}

// Soft design ranges for ordinary national years, per 1,000 exposed units.
// Retain exceptional years in the distributions and show their frequency.
const bands: Record<Family, [number, number]> = {
  theft: [15, 45],
  burglary: [3, 16],
  collision: [30, 65],
  crime: [40, 100],
  fire: [0.5, 4],
  flood: [0.2, 3],
  storm: [5, 25],
  fraud: [0.5, 4],
  waterDamage: [15, 45],
  hail: [1, 12],
  vandalism: [8, 35],
  personalAccident: [15, 40],
  propertyDamage: [5, 20],
  travelIncident: [8, 30],
  travelDisruption: [10, 45],
};
const pairs: [Family, Family][] = [
  ["theft", "burglary"],
  ["crime", "vandalism"],
  ["fraud", "crime"],
  ["collision", "personalAccident"],
  ["storm", "hail"],
  ["flood", "storm"],
  ["waterDamage", "flood"],
  ["travelIncident", "travelDisruption"],
  ["theft", "hail"],
];
function correlation(xs: number[], ys: number[]) {
  const mx = mean(xs),
    my = mean(ys);
  let xx = 0,
    yy = 0,
    xy = 0;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i] - mx,
      y = ys[i] - my;
    xx += x * x;
    yy += y * y;
    xy += x * y;
  }
  return xx && yy ? round(xy / Math.sqrt(xx * yy)) : null;
}

function rateSamples() {
  return {
    history: [] as number[],
    future: [] as number[],
    changes: [] as number[],
    annualJumps: [] as number[],
    rising: 0,
    falling: 0,
    reversals: 0,
    forecasts: 0,
    covered: 0,
    error: 0,
    baselineError: 0,
  };
}
const rates = Object.fromEntries(families.map((f) => [f, rateSamples()])) as Record<
  Family,
  ReturnType<typeof rateSamples>
>;
function studyRates(rep: Republic) {
  const published = families.map((family, f) => {
    const r = rates[family];
    const trajectory = Array.from({ length: HORIZON }, (_, t) => nationalRate(rep, f, t));
    const history = trajectory.slice(0, HISTORY);
    r.history.push(...history);
    r.future.push(...trajectory.slice(HISTORY));
    const prediction = forecast(history);
    if (prediction) {
      const actual = trajectory[HISTORY];
      r.forecasts++;
      if (actual >= prediction.low && actual <= prediction.high) r.covered++;
      r.error += Math.abs(prediction.estimate - actual);
      r.baselineError += Math.abs(mean(history.slice(-3)) - actual);
    }
    for (let t = 1; t < HISTORY; t++) r.annualJumps.push(Math.abs(history[t] - history[t - 1]));
    // Non-overlapping windows avoid spurious similarities from shared observations.
    const blocks = Array.from({ length: HISTORY / 5 + 1 }, (_, i) =>
      mean(trajectory.slice(i * 5, i * 5 + 5)),
    );
    const last = blocks.length - 2;
    for (let i = 1; i <= last; i++) r.changes.push(blocks[i] - blocks[i - 1]);
    const trend = (a: number, b: number) => (b > 1.1 * a ? 1 : b < 0.9 * a ? -1 : 0);
    const overall = trend(blocks[0], blocks[last]);
    if (overall === 1) r.rising++;
    if (overall === -1) r.falling++;
    if (trend(blocks[last - 1], blocks[last]) * trend(blocks[last], blocks[last + 1]) === -1) r.reversals++;
    return history;
  });
  return hash(published);
}
function rateReport(family: Family) {
  const r = rates[family],
    [low, high] = bands[family];
  const summarize = (xs: number[], start: number) => {
    const stats = distribution(xs);
    const peak = xs.indexOf(xs.reduce((a, b) => Math.max(a, b)));
    const width = xs.length / runs;
    return {
      ...stats,
      zeroPct: pct(xs.filter((v) => v === 0).length, xs.length),
      belowPct: pct(xs.filter((v) => v < low).length, xs.length),
      abovePct: pct(xs.filter((v) => v > high).length, xs.length),
      peakSeed: seedFor(Math.floor(peak / width)),
      peakYear: yearLabel(start + (peak % width)),
    };
  };
  return [
    family,
    {
      band: bands[family],
      history: summarize(r.history, 0),
      future: summarize(r.future, HISTORY),
      annualAbsoluteChangeP95: distribution(r.annualJumps).p95,
      risingPct: pct(r.rising),
      fallingPct: pct(r.falling),
      reversalPct: pct(r.reversals),
      firstYearForecast: r.forecasts
        ? {
            available: r.forecasts,
            coveragePct: pct(r.covered, r.forecasts),
            meanAbsoluteError: round(r.error / r.forecasts),
            trailingThreeYearMeanError: round(r.baselineError / r.forecasts),
          }
        : null,
    },
  ];
}

const sequences = new Set<string>(),
  sets = new Set<string>(),
  histories = new Set<string>();
const eraReach: Tally = {},
  counts: number[] = [],
  active: number[] = [],
  upcoming: number[] = [];
const traits: Record<string, number[]> = {};
const regions = world.cities.map(() => ({}) as Tally);
const growth: number[] = [];
function studyEras(rep: Republic) {
  const visible = rep.eras
    .filter((e) => e.publicAt < HISTORY && e.end > 0)
    .sort((a, b) => a.publicAt - b.publicAt);
  const names = visible.map((e) => e.name);
  sequences.add(names.join("|"));
  const unique = [...new Set(names)].sort();
  sets.add(unique.join("|"));
  unique.forEach((name) => count(eraReach, name));
  counts.push(visible.length);
  active.push(rep.eras.filter((e) => e.start <= HISTORY && e.end > HISTORY).length);
  upcoming.push(rep.eras.filter((e) => e.start >= HISTORY && e.start < HISTORY + 5).length);
  for (const [k, v] of Object.entries(rep.traits)) {
    assert(v >= 0 && v <= 100, `Invalid trait ${k} for seed ${rep.seed}`);
    (traits[k] ??= []).push(v);
  }
  rep.profiles.forEach(({ sectors }, a) => {
    const leader = Object.entries(sectors).sort((a, b) => b[1] - a[1])[0][0];
    count(regions[a], leader);
  });
  const population = (t: number) => sum(rep.sites.map((s) => rep.popAt(s.id, t)));
  growth.push(100 * ((population(HISTORY - 1) / population(0)) ** (1 / (HISTORY - 1)) - 1));
}

const products = world.lines.map(() => ({
  launch: [] as number[],
  future: [] as number[],
  demand: [] as number[],
  highDemand: {} as Tally,
  lowRisk: {} as Tally,
  switches: 0,
  clipped: 0,
}));
function studyMarkets(rep: Republic) {
  // Population-weighted claim pressure relative to the tariff basis. This
  // deliberately excludes price, severity, sales volume and operating costs.
  const provinces = world.cities.map((_, a) => rep.sites.filter((s) => s.area === a));
  products.forEach((p, l) => {
    const pressure = (t: number) =>
      provinces.map((sites) => {
        let actual = 0,
          priced = 0;
        for (const { pop, id } of sites) {
          actual += pop * rep.factor[t][id][l];
          priced += pop * rep.basis[id][l];
        }
        return (actual * rep.national[t][l]) / priced;
      });
    const demand = rep.economy[HISTORY].map((region) => region.demand[l]);
    const risk = pressure(HISTORY),
      later = pressure(HISTORY + 5);
    const best = risk.indexOf(Math.min(...risk));
    count(p.highDemand, world.cities[demand.indexOf(Math.max(...demand))].name);
    count(p.lowRisk, world.cities[best].name);
    if (later[best] > Math.min(...later) * 1.02) p.switches++;
    p.launch.push(rep.national[HISTORY][l]);
    p.demand.push(...demand);
    for (let t = 0; t < HORIZON; t++) {
      const m = rep.national[t][l];
      assert(m >= 0.75 && m <= 1.4, `Invalid multiplier at seed ${rep.seed} / ${t} / ${l}`);
      if (t >= HISTORY) {
        p.future.push(m);
        if (m === 0.75 || m === 1.4) p.clipped++;
      }
    }
  });
}

function validate(rep: Republic) {
  for (let t = 0; t < HORIZON; t++) {
    for (const region of rep.economy[t]) {
      assert(
        region.demand.length === world.lines.length &&
          region.demand.every((v) => Number.isFinite(v) && v > 0),
        `Invalid demand at seed ${rep.seed} / ${t}`,
      );
    }
    for (const { id } of rep.sites) {
      const pop = rep.popAt(id, t);
      if (!(Number.isFinite(pop) && pop > 0)) throw new Error(`Invalid population at ${rep.seed}/${id}/${t}`);
      for (let f = 0; f < families.length; f++) {
        const n = rep.counts[f][id][t],
          r = rep.rates[f][id][t],
          x = rep.expected[f][id][t];
        if (!Number.isSafeInteger(n) || n < 0 || !Number.isFinite(r + x) || r < 0 || x < 0)
          throw new Error(`Invalid ${families[f]} at seed ${rep.seed}, site ${id}, ${yearLabel(t)}`);
      }
      for (let l = 0; l < world.lines.length; l++) {
        const risk = rep.factor[t][id][l] / rep.basis[id][l];
        if (!Number.isFinite(risk) || risk <= 0)
          throw new Error(`Invalid risk at ${rep.seed}/${id}/${t}/${l}`);
      }
    }
  }
}

const repeat = new Map<number, string>();
function fingerprint(rep: Republic) {
  return hash([
    rep.traits,
    rep.profiles,
    rep.eras,
    rep.economy,
    rep.counts,
    rep.national,
    rep.factor,
    rep.hazards,
  ]);
}
for (let i = 0; i < runs; i++) {
  const rep = republic(seedFor(i));
  validate(rep);
  histories.add(studyRates(rep));
  studyEras(rep);
  studyMarkets(rep);
  if (i < 3) repeat.set(rep.seed, fingerprint(rep));
  if ((i + 1) % 100 === 0) console.log(`Generated ${i + 1}/${runs} histories`);
}
// Evict the six-entry cache even on a short smoke run.
for (let i = runs; i < 9; i++) republic(seedFor(i));
for (const [seed, expected] of repeat)
  assert.equal(fingerprint(republic(seed)), expected, `Replay mismatch for ${seed}`);

const report = {
  runs,
  seeds: "(Math.imul(i, 0x9e3779b1) + 1) >>> 0, i starting at zero",
  history: [yearLabel(0), yearLabel(HISTORY - 1)],
  future: [yearLabel(HISTORY), yearLabel(HORIZON - 1)],
  replayedSeeds: [...repeat.keys()],
  uniqueNationalHistories: histories.size,
  uniqueHistoricalEraOrders: sequences.size,
  uniqueHistoricalEraSets: sets.size,
  visibleEraCount: distribution(counts),
  activeAtLaunch: distribution(active),
  startsInFirstFiveYears: distribution(upcoming),
  historicalPopulationAnnualGrowthPct: distribution(growth),
  worldsPerVisibleEra: eraReach,
  traits: Object.fromEntries(Object.entries(traits).map(([k, x]) => [k, distribution(x)])),
  dominantSectorByProvince: Object.fromEntries(regions.map((r, a) => [world.cities[a].name, r])),
  trends:
    "Rises/falls exceed 10% between first and last five historical years. Reversals require opposite moves exceeding 10% in the last two five-year windows and first five years of play.",
  rates: Object.fromEntries(families.map(rateReport)),
  correlationOfHistoricalFiveYearChanges: Object.fromEntries(
    pairs.map(([a, b]) => [a + " / " + b, correlation(rates[a].changes, rates[b].changes)]),
  ),
  markets:
    "High demand counts the largest regional demand multiplier. Low risk counts the lowest launch frequency relative to tariff basis. Switches require another region to beat the initial leader by over 2% five years later.",
  products: Object.fromEntries(
    products.map((p, l) => [
      world.lines[l],
      {
        nationalLaunch: distribution(p.launch),
        lowestLaunchSeed: seedFor(p.launch.indexOf(Math.min(...p.launch))),
        highestLaunchSeed: seedFor(p.launch.indexOf(Math.max(...p.launch))),
        nationalFuture: distribution(p.future),
        cappedFuturePct: pct(p.clipped, p.future.length),
        demandLaunch: distribution(p.demand),
        highDemand: p.highDemand,
        lowRisk: p.lowRisk,
        switchPct: pct(p.switches),
      },
    ]),
  ),
};
const path = `reports/era-audit-${runs}.json`;
mkdirSync("reports", { recursive: true });
writeFileSync(path, JSON.stringify(report, null, 2) + "\n");
console.log(
  `${histories.size} distinct national histories, ${sets.size} historical era sets. Replays matched. See ${path}`,
);
