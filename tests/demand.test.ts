import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  defaults as p,
  world,
  balance,
  standard,
  demand,
  comparePrice,
  protection,
  expectedPayout,
} from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { act } from "../src/engine/actions";
import { buyer, competition } from "../src/engine/underwriting";

test("a deductible at mean covered damage still pays on larger losses", () => {
  // For mean = strike and sigma = 1, the paid share is 2 Phi(0.5) - 1.
  assert.ok(Math.abs(expectedPayout(200, 200, 1) - 76.58498) < 0.001);
  assert.equal(expectedPayout(200, 200, 0), 0);
  assert.equal(expectedPayout(200, 0, 1), 200);
  const share = protection(p, 0.1, 200, 2000);
  assert.ok(share > 0 && share < 0.04);
  assert.ok(demand(p, p.rate0 * 0.66, p.rate0, 50, share) < 0.01);
  assert.equal(demand(p, 1, p.rate0, 100, 0), 0);
});

test("demand stays bounded and moves with customer value across all lines and slider extremes", () => {
  world.lines.forEach((_, line) => {
    const score = (price: number, cover: number, excess: number) =>
      demand(
        p,
        price,
        p["rate" + line],
        50,
        protection(p, cover, excess, p["sev" + line]),
      );
    const specs: Record<string, { min: number; max: number }> = balance.values;
    const { min, max } = specs["rate" + line];
    const cap = specs["excess" + line].max;
    const x = standard(p, line);
    assert.ok(min > 0 && min < x.base && x.base < max);
    assert.ok(x.excess >= 0 && x.excess <= cap && cap < p["sev" + line]);
    for (const price of [min, x.base, max])
      for (const cover of [0.1, 0.5, 1])
        for (const excess of [0, x.excess, cap]) {
          const n = score(price, cover, excess);
          assert.ok(n >= 0 && n <= 1);
          assert.ok(n <= score(price, 1, excess));
          assert.ok(n <= score(price, cover, 0));
          assert.ok(n >= score(max, cover, excess));
        }
    assert.ok(score(x.base, 0.1, cap) < score(x.base, 0.1, 0));
  });
});

test("local sales bonuses cannot rescue low protection and existing buyers reconsider at renewal", () => {
  function launch() {
    // Keep the deliberately underpriced book solvent through renewal.
    const g = create(42139, { ...p, cash: p.cash * 3 });
    act(g, { kind: "office", city: 0 });
    act(g, { kind: "staff", team: 0, delta: 1 });
    // Keep the high-volume book operating through the second renewal season.
    act(g, { kind: "staff", team: 1, delta: 4 });
    return g;
  }
  function sell(g: ReturnType<typeof launch>, cover: number, excess: number) {
    act(g, {
      kind: "product",
      line: 0,
      value: { ...standard(g.p, 0), base: g.p.rate0 * 0.66, cover, excess },
    });
    for (let d = 0; d < 365; d++) tick(g);
    assert.equal(g.ending, "");
  }
  const weak = launch(),
    full = launch();
  sell(weak, 0.1, 200);
  sell(full, 1, 0);
  assert.ok(full.policies > 1000);
  assert.ok(weak.policies < full.policies * 0.05);
  sell(full, 0.1, 200);
  const renewal = full.lineHistory[1].lines[0];
  assert.ok(
    renewal.eligible > 1000 && renewal.renewals < renewal.eligible * 0.1,
  );
});

test("reputation breaks close ties but never reverses the price curve", () => {
  const { min, max } = balance.values.reputationEdge;
  for (const reputationEdge of [min, p.reputationEdge, max])
    for (const rep of [0, 50, 100]) {
      let previous = 1;
      for (let price = 50; price <= 160; price++) {
        const n = demand({ ...p, reputationEdge }, price, 100, rep, 1);
        assert.ok(n <= previous, String(price));
        previous = n;
        if (price >= 150) assert.equal(n, 0);
      }
    }
  assert.ok(demand(p, 100, 100, 100, 1) > demand(p, 100, 100, 0, 1));
  for (const price of [75, 85, 115, 120, 150]) {
    assert.ok(
      Math.abs(demand(p, price, 100, 100, 1) - demand(p, price, 100, 0, 1)) <
        1e-12,
    );
  }
});

test("reputation affects switching and renewal inside the wider 15% window", () => {
  for (const price of [88, 112]) {
    // At a 12% gap, one fifth of the reputation edge remains.
    for (const rep of [0, 50, 100]) {
      const expected = price - ((rep - 50) / 50) * p.reputationEdge * 20;
      assert.ok(
        Math.abs(comparePrice(p, price, 100, rep).perceived - expected) < 1e-12,
      );
    }
  }
  const g = create(23);
  act(g, { kind: "office", city: 0 });
  const prospect = g.agents.find(
    (a) => a.owner > 0 && a.line === 0 && !a.agency,
  )!;
  const product = standard(g.p, 0),
    market = competition(g, 0);
  for (const owner of [prospect.owner, 0]) {
    const chance = (rep: number) =>
      buyer(g, { ...prospect, owner }, product, market, rep).probability(
        1.12 * market.average,
      );
    assert.ok(chance(0) < chance(50));
    assert.ok(chance(50) < chance(100));
  }
});

test("trust moves direct renewals outside the price window without changing new sales", () => {
  const g = create(23);
  act(g, { kind: "office", city: 0 });
  const a = g.agents.find((p) => p.owner > 0 && p.line === 0 && !p.agency)!;
  const market = competition(g, a.line);
  const product = standard(g.p, a.line);
  const quote = (owner: number, rep: number) =>
    buyer(g, { ...a, owner }, product, market, rep);
  const price = market.average * 1.25;
  const neutral = quote(0, 50).probability(price);
  assert.ok(neutral > 0 && neutral < 1);
  for (const rep of [0, 25, 50, 75, 100]) {
    const expected =
      neutral + 0.24 * ((rep - 50) / 50) * neutral * (1 - neutral);
    const renewal = quote(0, rep);
    assert.ok(Math.abs(renewal.probability(price) - expected) < 1e-12);
    assert.equal(renewal.probability(1.5 * market.average), 0);
    assert.equal(
      quote(a.owner, rep).probability(price),
      quote(a.owner, 50).probability(price),
    );
  }
});

test("the price edge grows evenly up to full reputation", () => {
  const edge = (rep: number) =>
    1 - comparePrice(p, 100, 100, rep).perceived / 100;
  assert.ok(Math.abs(edge(100) - p.reputationEdge) < 1e-12);
  assert.ok(Math.abs(edge(75) - p.reputationEdge / 2) < 1e-12);
  assert.ok(Math.abs(edge(0) + p.reputationEdge) < 1e-12);
  assert.ok(edge(100) > edge(98));
});
