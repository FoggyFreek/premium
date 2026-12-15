import test from "node:test";
import assert from "node:assert/strict";
import { create, standard } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { expectation, restoreAnalytics } from "../src/engine/analytics";
import { hazardPeril, localFrequency } from "../src/engine/localRisk";
import { HISTORY, hazardDay, republic } from "../src/engine/republic";
import { perils, perilShares } from "../src/engine/risk";

test("seeded local peril costs and frequencies have national mean one", () => {
  for (const seed of [634144, 132963]) {
    const rep = republic(seed);
    const population = rep.sites.reduce((n, s) => n + s.pop, 0);
    perilShares.forEach((shares, l) =>
      shares.forEach((_, k) => {
        let count = 0,
          cost = 0;
        for (const s of rep.sites) {
          const { history, severity, demand } = rep.local[s.id][l];
          assert(demand >= 0.7 && demand <= 1.45);
          count += s.pop * history[k];
          cost += s.pop * history[k] * severity[k];
        }
        assert(Math.abs(count / population - 1) < 1e-8);
        assert(Math.abs(cost / count - 1) < 1e-8);
      }),
    );
    for (const s of rep.sites) {
      rep.current[HISTORY][s.id].forEach((current, line) => {
        const historical = rep.local[s.id][line].history;
        const rate = current.reduce(
          (n, v, k) =>
            n + perilShares[line][k] * localFrequency(historical[k], v),
          0,
        );
        assert.equal(rate, rep.factor[HISTORY][s.id][line]);
        assert(rate <= rep.peak[HISTORY]);
      });
    }
  }
});

test("theft waves target theft on vehicles and burglary on contents", () => {
  for (const l of [0, 1, 2, 4])
    assert.equal(perils[l][hazardPeril("theft", l)], "Theft");
  assert.equal(perils[6][hazardPeril("theft", 6)], "Burglary");
  for (const l of [3, 5, 7]) assert.equal(hazardPeril("theft", l), -1);
  assert.equal(perils[5][hazardPeril("flood", 5)], "Water");
  assert.equal(perils[5][hazardPeril("fire", 5)], "Fire");
  assert.equal(perils[4][hazardPeril("storm", 4)], "Storm");
  const wave = republic(634144).hazards.find(
    (h) => h.t === HISTORY && h.kind === "theft",
  )!;
  assert.equal(hazardDay(wave), 178);
  assert.equal(wave.area, 1);
});

test("changing historical theft affects only theft in a car quote's expected losses", () => {
  const g = create(132963);
  const a = g.agents.find((a) => a.line === 0 && a.site === 0)!;
  const x = standard(g.p, 0);
  const k = perils[0].indexOf("Theft");
  const actual = expectation(g.p, a, x);
  const neutral = expectation(
    g.p,
    {
      ...a,
      local: {
        ...a.local,
        history: a.local.history.map((v, i) => (i === k ? 1 : v)),
      },
    },
    x,
  );
  assert(actual.claims[k] > neutral.claims[k]);
  assert.deepEqual(actual.claims.slice(0, k), neutral.claims.slice(0, k));
  assert.deepEqual(actual.cost.slice(0, k), neutral.cost.slice(0, k));
});

test("the live loop applies local costs to amounts, and local demand to new sales", () => {
  function run(control: "normal" | "cost" | "demand") {
    const g = create(132963);
    // This seeded comparison shares RNG draws with the request schedule.
    // Keep the original schedule fixed across balance changes.
    g.p.cards = 2;
    act(g, { kind: "office", city: 0 });
    // Keep service delays from changing reputation during the demand comparison.
    act(g, { kind: "staff", team: 1, delta: 3 });
    // A positive deductible can suppress a small claim and change later RNG draws.
    act(g, { kind: "product", line: 0, value: { ...standard(g.p, 0), excess: 0 } });
    for (const a of g.agents) {
      if (a.line !== 0 || a.area !== 0) continue;
      if (control === "cost")
        a.local = { ...a.local, severity: a.local.severity.map(() => 1) };
      if (control === "demand") a.local = { ...a.local, demand: 1 };
    }
    for (let i = 0; i < 364; i++) tick(g);
    assert.equal(g.day, 364);
    return g;
  }
  const base = run("normal"),
    noCost = run("cost"),
    noDemand = run("demand");
  assert.equal(base.y.claimCount, noCost.y.claimCount);
  assert.equal(base.policies, noCost.policies);
  assert.notEqual(base.lines[0].claimed, noCost.lines[0].claimed);
  const sales = (g: typeof base) =>
    g.agents.reduce((n, a) => n + (a.area === 0 ? a.count : 0), 0);
  assert(sales(base) > sales(noDemand));
  const forecast = base.cube.expCost[0][0];
  Reflect.deleteProperty(base.cube, "localPerils");
  restoreAnalytics(base, base.agents);
  assert(Math.abs(base.cube.expCost[0][0] - forecast) < 1e-6);
});
