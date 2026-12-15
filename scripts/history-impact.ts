import assert from "node:assert/strict";
import { create, standard, world } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { M, timeline } from "../src/engine/analytics";
import {
  familyIndex,
  HISTORY,
  hazardDay,
  provinceRate,
  republic,
} from "../src/engine/republic";
import { perils } from "../src/engine/risk";
import { tick } from "../src/engine/tick";

// npx tsx scripts/history-impact.ts [repetitions] [seed ...]
// Each control replaces one input on this game's agents, never on the cached world.
const runs = Number(process.argv[2] ?? 1024);
const seeds =
  process.argv.length > 3
    ? process.argv.slice(3).map(Number)
    : [634144, 132963];
assert(Number.isInteger(runs) && runs >= 2);
type Scenario =
  | "normal"
  | "neutralTheftHistory"
  | "nationalCosts"
  | "neutralDemand"
  | "noWaveLift";
const round = (x: number) => Number(x.toFixed(3));

function simulate(
  seed: number,
  trial: number,
  line: number,
  area: number,
  scenario: Scenario,
) {
  const g = create(seed);
  const theft = perils[line].indexOf("Theft");
  const calendar = republic(seed).hazards.filter(
    (h) => hazardDay(h) > 0 && hazardDay(h) <= 364,
  );
  const waves = calendar.filter((h) => h.kind === "theft" && h.area === area);
  const events = new Set<number>();
  for (const a of g.agents) {
    if (a.area !== area || a.line !== line) continue;
    if (scenario === "neutralTheftHistory")
      a.local = {
        ...a.local,
        history: a.local.history.map((v, k) => (k === theft ? 1 : v)),
      };
    if (scenario === "nationalCosts")
      a.local = { ...a.local, severity: a.local.severity.map(() => 1) };
    if (scenario === "neutralDemand") a.local = { ...a.local, demand: 1 };
  }
  if (scenario === "noWaveLift") g.p.theftFactor = 1;
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "product", line, value: standard(g.p, line) });
  assert(g.products[line]);
  // Trial zero preserves the game's original stream. Pairs start with identical draws.
  g.rng = (g.rng ^ Math.imul(trial, 0x9e3779b9)) >>> 0 || 1;
  let thefts = 0,
    other = 0,
    waveThefts = 0,
    waveYears = 0,
    filed = 0;
  // Stop before annual rollover. Read newly filed claims even if settled on the same day.
  for (let d = 0; d < 364; d++) {
    tick(g);
    for (const e of g.active) if (e.hazard !== undefined) events.add(e.hazard);
    const wave = waves.find(
      (h) => g.day >= hazardDay(h) && g.day < hazardDay(h) + h.days,
    );
    if (wave)
      for (const id of g.book) {
        const a = g.agents[id];
        if (wave.sites.includes(a.site)) waveYears += a.count / 365;
      }
    for (const q of [...g.queue, ...g.recent]) {
      if (q.day !== g.day) continue;
      filed++;
      if (q.area !== area) continue;
      if (q.peril === theft) {
        thefts++;
        if (wave && wave.sites.includes(q.site!)) waveThefts++;
      } else other++;
    }
  }
  assert.equal(g.day, 364);
  assert.deepEqual(events, new Set(calendar.map((h) => h.id)));
  assert.equal(filed, g.y.claimCount);
  const months = timeline(g);
  const total = (metric: number) =>
    months.reduce((s, m) => s + (m.l[line]?.[metric][area] ?? 0), 0);
  const claims = total(M.claims);
  assert.equal(claims, thefts + other);
  assert.equal(
    months.reduce(
      (s, m) =>
        s + (m.l[line]?.[M.claims].slice(0, 4).reduce((a, b) => a + b, 0) ?? 0),
      0,
    ),
    g.y.claimCount,
  );
  return {
    years: total(M.exposure),
    claims,
    amount: total(M.claimed),
    added: total(M.added),
    thefts,
    other,
    waveThefts,
    waveYears,
    one: 1,
  };
}
type Trial = ReturnType<typeof simulate>;
type Metric = [keyof Trial, keyof Trial, number];
// Pooled rates and paired standard errors via the ratio delta method.
function compare(base: Trial[], control: Trial[], [field, den, scale]: Metric) {
  const stats = (rows: Trial[]) => {
    const exposure = rows.reduce((s, r) => s + r[den], 0);
    assert(exposure > 0);
    const rate = (scale * rows.reduce((s, r) => s + r[field], 0)) / exposure;
    return {
      rate,
      residual: rows.map(
        (r) => ((scale * r[field] - rate * r[den]) * runs) / exposure,
      ),
    };
  };
  const b = stats(base),
    c = stats(control);
  const diff = b.rate - c.rate;
  const se = Math.sqrt(
    b.residual.reduce((s, v, i) => s + (v - c.residual[i]) ** 2, 0) /
      (runs * (runs - 1)),
  );
  return {
    normal: round(b.rate),
    control: round(c.rate),
    difference: round(diff),
    low95: round(diff - 1.96 * se),
    high95: round(diff + 1.96 * se),
  };
}
for (const seed of seeds) {
  const rep = republic(seed);
  const recent = world.cities.map((_, i) =>
    [1, 2, 3].reduce(
      (n, k) => n + provinceRate(rep, familyIndex.theft, i, HISTORY - k) / 3,
      0,
    ),
  );
  const area = recent.indexOf(Math.max(...recent));
  const waves = rep.hazards.filter(
    (h) => h.t === HISTORY && h.kind === "theft" && h.area === area,
  );
  console.log({
    seed,
    runs,
    area: world.cities[area].name,
    theftRate: round(recent[area]),
    waves: waves.map((h) => [hazardDay(h), h.days]),
  });
  for (const line of waves.length ? [0, 1] : [0]) {
    const run = (s: Scenario) =>
      Array.from({ length: runs }, (_, i) => simulate(seed, i, line, area, s));
    const base = run("normal");
    console.log(world.lines[line], {
      claims: base.reduce((s, r) => s + r.claims, 0),
      policyYears: round(base.reduce((s, r) => s + r.years, 0)),
    });
    if (line === 0) {
      const neutral = run("neutralTheftHistory");
      console.table({
        theftPer100: compare(base, neutral, ["thefts", "years", 100]),
        otherPer100: compare(base, neutral, ["other", "years", 100]),
        allPer100: compare(base, neutral, ["claims", "years", 100]),
        averageFiledAmount: compare(base, run("nationalCosts"), [
          "amount",
          "claims",
          1,
        ]),
        newPolicies: compare(base, run("neutralDemand"), ["added", "one", 1]),
      });
    }
    if (waves.length)
      console.table({
        theftPer100DuringWave: compare(base, run("noWaveLift"), [
          "waveThefts",
          "waveYears",
          100,
        ]),
      });
  }
}
