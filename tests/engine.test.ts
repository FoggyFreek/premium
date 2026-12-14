import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  defaults as p,
  quote,
  standard,
  frequency,
  hazard,
  detection,
  solvency,
  nextStep,
  required,
  ratio,
  demand,
  world,
  combined,
  capital,
  balance,
} from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { act } from "../src/engine/actions";
function setup(seed = 42) {
  const g = create(seed);
  act(g, { kind: "office", city: 1 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(p, line) }),
  );
  act(g, { kind: "staff", team: 1, delta: 3 });
  return g;
}
function simulate(g: ReturnType<typeof create>, n: number) {
  for (let i = 0; i < n; i++) tick(g);
}
test("pricing includes location, age, object value, claims, excess and bundle discounts", () => {
  const a = {
    ...create(42).agents[0],
    value: 1,
    area: 2,
    age: 40,
    line: 0,
    owns: Array(8).fill(true),
  };
  const x = standard(p, 0);
  const base = quote(p, x, a);
  assert.equal(base, x.base * (1 - p.noClaim));
  assert.ok(quote(p, x, { ...a, area: 1 }) > base);
  assert.ok(quote(p, x, { ...a, age: 19 }) > base);
  assert.ok(quote(p, x, { ...a, history: 1 }) > base);
  assert.ok(quote(p, x, { ...a, value: 1.2 }) > base);
  assert.ok(quote(p, { ...x, excess: 200 }, a) < base);
  assert.ok(quote(p, { ...x, bundle: true }, a) < base);
  assert.ok(demand(p, 200, 210, 50, 1) > demand(p, 240, 210, 50, 1));
});
test("claim probability varies with flood zones and rural theft", () => {
  const a = { ...create(7).agents[0], line: 5, area: 0, care: 1 };
  const x = standard(p, 5);
  assert.equal(
    frequency(p, { ...a, area: 3 }, x),
    p.freq5 * (1 + p.mh) * p.flood,
  );
  assert.ok(
    frequency(p, { ...a, line: 2, urban: true }, x) >
      frequency(p, { ...a, line: 2, urban: false }, x),
  );
});
test("moral hazard is bounded by the supplied formula", () => {
  assert.equal(hazard(p, 0, 0, 2000), p.uninsured);
  assert.equal(hazard(p, 1, 0, 2000), 1 + p.mh);
  assert.equal(hazard(p, 1, 500, 2000), 1 + p.mh - p.deduct / 4);
});
test("fraud detection includes the team, systems and cap", () => {
  assert.equal(detection(p, 0, 0), p.detect);
  assert.equal(detection(p, 2, 3), p.detect + 2 * p.system + 3 * p.skill);
  assert.equal(detection(p, 20, 5), p.cap);
});
test("solvency includes portfolio assets and pending losses", () => {
  assert.equal(solvency(1e6, 1e6), 100);
  const g = setup();
  const old = ratio(g);
  act(g, { kind: "trade", sector: 0, amount: 500000 });
  assert.equal(ratio(g), old);
  g.cash = required(g) - 500001;
  tick(g);
  assert.equal(g.ending, "Bankrupt");
});
test("penalty ladder terminates in revocation", () => {
  let step = 0;
  for (const name of world.steps.slice(1)) {
    step = nextStep(step);
    assert.equal(world.steps[step], name);
  }
  assert.equal(nextStep(step), step);
  const g = create(41, { ...p, investigate: 1, escalate: 1 });
  act(g, { kind: "office", city: 2 });
  act(g, { kind: "rule", key: "deny", value: 1 });
  simulate(g, 190);
  assert.equal(g.ending, "Licence revoked");
});
test("same seed and actions reproduce the ledger and RNG exactly", () => {
  const g = setup(),
    other = setup();
  simulate(g, 365);
  simulate(other, 365);
  assert.equal(g.rng, other.rng);
  assert.deepEqual(g.reports, other.reports);
  assert.equal(g.reports.length, 1);
  assert.equal(g.reports[0].combined, combined(g.last));
  assert.ok(
    Math.abs(
      g.reports[0].profit -
        (capital(g) -
          p.cash +
          p.office1 -
          g.queue.reduce((sum, q) => sum + q.amount, 0)),
    ) < 0.001,
  );
});
test("mixed renewals and retirement preserve book totals and slots", () => {
  const g = setup(8);
  simulate(g, 380);
  act(g, { kind: "product", line: 0, value: null });
  simulate(g, 90);
  assert.equal(new Set(g.book).size, g.book.length);
  let annual = 0,
    policies = 0;
  g.book.forEach((id, i) => {
    const a = g.agents[id];
    assert.equal(a.slot, i);
    assert.notEqual(a.line, 0);
    annual += a.premium * a.count;
    policies += a.count;
  });
  assert.equal(g.policies, policies);
  assert.ok(Math.abs(g.annual - annual) < 0.001);
});
test("office is required and expired decisions get a default outcome", () => {
  const g = create(17);
  tick(g);
  assert.equal(g.day, 0);
  act(g, { kind: "office", city: 2 });
  simulate(g, 7);
  const c = g.cards.at(-1)!;
  assert.ok(c);
  simulate(g, c.due - g.day);
  assert.ok(!g.cards.some((v) => v.id === c.id));
  assert.ok(g.news.some((n) => n.startsWith(c.title + " —")));
});
test("config values carry documented ranges with experimental flags", () => {
  for (const [key, v] of Object.entries(balance.values)) {
    assert.ok(v.start >= v.min && v.start <= v.max, key);
    assert.ok(v.comment && v.experimental);
  }
});
import { replay } from "../src/engine/replay";
test("telemetry replay preserves the action order and exact tick", () => {
  const g = create(23);
  const office = { kind: "office" as const, city: 0 },
    product = { kind: "product" as const, line: 0, value: standard(p, 0) };
  act(g, office);
  simulate(g, 2);
  act(g, product);
  simulate(g, 18);
  const restored = replay({
    seed: 23,
    day: 20,
    logs: [
      { day: 0, kind: "decision", action: office },
      { day: 2, kind: "decision", action: product },
    ],
  });
  assert.deepEqual(restored.y, g.y);
  assert.deepEqual(restored.book, g.book);
  assert.equal(restored.rng, g.rng);
});
