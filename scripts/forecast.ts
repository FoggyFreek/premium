// Compare opening forecasts with a full sales cycle. Hold the assumptions in
// the preview fixed, then use the real sales, claims and settlement engines.
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { create, defaults, events, standard, world } from "../src/engine/model";
import { steady } from "../src/engine/republic";
import { tick } from "../src/engine/tick";
import { opportunity } from "../src/engine/underwriting";

const runs = Number(process.argv[2] ?? 64);
const start = Number(process.argv[3] ?? 81173);
assert.ok(Number.isInteger(runs) && runs > 0);
const rows: Record<string, number | string>[] = [];
for (const price of [0.8, 1, 1.2]) {
  const sums = world.lines.map(() => ({
    predicted: 0,
    actual: 0,
    quotes: 0,
    premium: 0,
    loss: 0,
    forecast: 0,
  }));
  for (let i = 0; i < runs; i++) {
    const seed = (start + Math.imul(i, 0x9e3779b1)) >>> 0;
    steady(seed);
    const g = create(seed, {
      ...defaults,
      reprice: 500,
      ring: 0,
      turnover: 0,
      cash: 50_000_000,
      offerValid: 500,
      normalDays: 0,
    });
    for (const [kind] of events.shocks) g.p[kind] = 0;
    g.nextCard = 500;
    g.trends = [];
    act(g, { kind: "office", city: 0 });
    for (const team of [0, 1, 2]) act(g, { kind: "staff", team, delta: 15 });
    // The first three fraud projects, without disruptions.
    for (const id of ["rules", "databank", "network"]) g.rd.done[id] = 0;
    g.p.rdIncident = 0;
    const forecasts = sums.map((_, line) => {
      const x = standard(g.p, line);
      x.base *= price;
      act(g, { kind: "product", line, value: x });
      return opportunity(g, line, x);
    });
    for (let day = 0; day < 365; day++) {
      g.rep = defaults.reputation;
      tick(g);
    }
    assert.equal(g.day, 365);
    g.lineHistory[0].lines.forEach((l, line) => {
      const f = forecasts[line],
        s = sums[line];
      assert.ok(f.lossRatio !== null);
      s.quotes += f.expectedQuotes;
      s.predicted += f.expectedPolicies;
      s.actual += l.active;
      s.premium += l.earned;
      s.loss += l.paid + l.reserveChange;
      s.forecast += (l.earned * f.lossRatio) / 100;
    });
  }
  const pct = (n: number) => +(100 * n).toFixed(2);
  sums.forEach((s, i) =>
    rows.push({
      price,
      line: world.lines[i],
      demand: pct(s.predicted / s.quotes),
      sold: pct(s.actual / s.quotes),
      estimatedLR: pct(s.forecast / s.premium),
      incurredLR: pct(s.loss / s.premium),
    }),
  );
}
console.table(rows);
