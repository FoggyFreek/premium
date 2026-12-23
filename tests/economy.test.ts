import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import { economicHistory, economicYear } from "../src/engine/economy";
import { overhead } from "../src/engine/growth";
import { annualSalary, salary, sectorReturn } from "../src/engine/markets";
import { create, marketDemand, world } from "../src/engine/model";
import { HISTORY, published, republic } from "../src/engine/republic";
import { operatingBudget } from "../src/engine/review";
import { tick } from "../src/engine/tick";
import { competition } from "../src/engine/underwriting";

test("seeded periods persist, compound and replay in any inspection order", () => {
  const path = (seed: number) =>
    Array.from({ length: 20 }, (_, i) => economicYear(seed, i));
  const first = structuredClone(path(91));
  const climates = new Set<string>();
  const curves = new Set<number>();
  for (const seed of [91, 501, 72, 1, 2, 3, 4, 5, 6, 7]) {
    const last = economicYear(seed, 19);
    const years = path(seed);
    assert.deepEqual(last, years[19]);
    curves.add(last.index);
    assert.equal(years[0].index, 1);
    assert.equal(years[0].wages, 1);
    assert.ok(new Set(years.slice(1).map((y) => y.inflation)).size > 12);
    for (let i = 1; i < years.length; i++) {
      const current = years[i],
        prior = years[i - 1];
      climates.add(current.climate);
      assert.equal(current.index, prior.index * (1 + current.inflation / 100));
      assert.ok(current.inflation > 0 && current.inflation <= 8);
      assert.ok(current.wages > prior.wages && current.wages < current.index);
      if (current.since !== prior.since && i > 1) {
        assert.notEqual(current.climate, prior.climate);
        assert.ok(i - prior.since >= 2 && i - prior.since <= 4);
      }
      assert.ok(i - current.since < 4);
      if (current.pressure !== prior.pressure) {
        assert.equal(new Set(current.pressure.lines).size, 2);
        assert.ok(
          current.pressure.lines.every(
            (l) => world.lines[l] && !prior.pressure.lines.includes(l),
          ),
        );
      }
    }
  }
  assert.equal(climates.size, 4);
  assert.equal(curves.size, 10);
  // The cache now contains different countries.
  assert.deepEqual(path(91), first);
});

test("period signals cite only public stories and the last closed labour market", () => {
  for (const seed of [91, 501, 72]) {
    const rep = republic(seed);
    const before = JSON.stringify([rep.eras, rep.economy]);
    for (let i = 1; i < 20; i++) {
      const y = economicYear(seed, i);
      const t = published(i) - 1;
      const data = rep.economy[t];
      assert.equal(
        y.unemployment,
        data.reduce((n, r) => n + r.unemployment, 0) / data.length,
      );
      if (y.driver)
        assert.ok(
          rep.eras.some(
            (e) => e.name === y.driver && e.publicAt <= t && e.end > t,
          ),
        );
      if (y.pressure.source)
        assert.ok(
          rep.eras.some((e) => e.name === y.pressure.source && e.publicAt <= t),
        );
    }
    assert.equal(JSON.stringify([rep.eras, rep.economy]), before);
  }
  assert.equal(economicYear(91, 6).driver, "Credit squeeze");
  assert.equal(economicYear(91, 6).risingPressure, false);
  assert.equal(economicYear(91, 12).risingPressure, true);
  assert.deepEqual(economicYear(91, 12).pressure.related, [5]);
  assert.equal(economicYear(501, 6).pressure.source, "Package holiday boom");
});

test("the archive reconstructs 30 years and appends only completed game years", () => {
  const rep = republic(91);
  const before = JSON.stringify([rep.eras, rep.economy]);
  const history = economicHistory(rep, 0);
  assert.equal(history.length, HISTORY);
  assert.ok(new Set(history.map((y) => y.climate)).size >= 3);
  assert.notDeepEqual(history, economicHistory(republic(72), 0));
  assert.equal(history[0].driver, undefined);
  assert.equal(history[HISTORY - 1].index, 1);
  assert.equal(history[HISTORY - 1].wages, 1);
  const full = economicHistory(rep, 20);
  assert.deepEqual(full.slice(0, HISTORY), history);
  assert.deepEqual(full.slice(0, HISTORY + 10), economicHistory(rep, 10));
  assert.deepEqual(
    full.slice(HISTORY),
    Array.from({ length: 20 }, (_, i) => economicYear(rep.seed, i)),
  );
  for (let t = 1; t < HISTORY; t++) {
    const y = full[t];
    assert.ok(
      Math.abs((y.index / full[t - 1].index - 1) * 100 - y.inflation) < 1e-10,
    );
    const regions = rep.economy[t - 1];
    assert.equal(
      y.unemployment,
      regions.reduce((s, r) => s + r.unemployment, 0) / regions.length,
    );
    if (y.driver)
      assert.ok(
        rep.eras.some(
          (e) => e.name === y.driver && e.publicAt < t && e.end >= t,
        ),
      );
    if (y.pressure.source)
      assert.ok(
        rep.eras.some((e) => e.name === y.pressure.source && e.publicAt < t),
      );
  }
  assert.equal(JSON.stringify([rep.eras, rep.economy]), before);
});

test("the annual payroll, hiring fee and daily ledger use the same wage index", () => {
  const g = create(501);
  act(g, { kind: "office", city: 1 });
  const general = overhead(g);
  g.period = 6;
  g.day = 6 * 365;
  const year = economicYear(g.seed, g.period);
  assert.equal(overhead(g), general * year.index);
  const cash = g.cash;
  act(g, { kind: "staff", team: 1, delta: 1 });
  const pay = annualSalary(g, 1);
  assert.equal(pay, salary(g.p, 1) * year.wages);
  assert.ok(Math.abs(cash - g.cash - (7 * pay) / 365) < 1e-6);
  assert.equal(operatingBudget(g).payroll, pay);
  tick(g);
  assert.equal(g.y.items.salary1, pay / 365);
});

test("shortages, slumps and expansions affect quote comparisons and expected sector returns", () => {
  for (const seed of [91, 501, 72]) {
    const g = create(seed);
    const a = g.agents[0];
    for (let i = 1; i < 20; i++) {
      g.period = i;
      g.day = i * 365 + 1;
      const y = economicYear(seed, i);
      const local = republic(seed).economy[published(i)][a.area].demand[a.line];
      assert.equal(marketDemand(g, a), local * y.demand);
      assert.equal(competition(g, a.line).sensitivity, y.sensitivity);
      if (y.climate === "Weak demand") {
        assert.ok(y.demand < 1 && y.sensitivity > 1);
        assert.ok(sectorReturn(g, 0) > g.p.return0);
      }
      if (y.climate === "Strong demand") {
        assert.ok(y.demand > 1 && y.sensitivity < 1);
        assert.ok(sectorReturn(g, 4) > g.p.return4);
      }
      if (y.climate === "Supply shortage")
        assert.ok(sectorReturn(g, 2) > g.p.return2);
    }
  }
});
