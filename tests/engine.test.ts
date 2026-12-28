import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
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
  events,
} from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { act } from "../src/engine/actions";
import { republic } from "../src/engine/republic";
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
test("pricing includes age, object value, claims and excess but ignores local risk", () => {
  const a = {
    ...create(42).agents[0],
    value: 1,
    area: 2,
    age: 40,
    line: 0,
    owns: Array(8).fill(true),
  };
  const x = standard(p, 0);
  const flat = { ...a, ratings: Array(8).fill(1) };
  const base = quote(p, x, flat);
  assert.equal(base, x.base * (1 - p.noClaim) * (1 - p.excessDiscount * x.excess / p.sev0));
  for (const risk of [0.7, 1.6]) {
    const local = { ...flat, ratings: Array(8).fill(risk) };
    assert.equal(quote(p, x, local), base);
    assert.ok(
      Math.abs(frequency(p, local, x) / frequency(p, flat, x) - risk) < 1e-9,
    );
  }
  assert.ok(quote(p, x, { ...flat, age: 19 }) > base);
  assert.ok(quote(p, x, { ...flat, history: 1 }) > base);
  assert.ok(quote(p, x, { ...flat, value: 1.2 }) > base);
  assert.ok(quote(p, { ...x, excess: 200 }, flat) < base);
  const single = { ...flat, owns: flat.owns.map((_, i) => i === flat.line) };
  assert.equal(quote(p, x, single), base);
  assert.ok(demand(p, 200, 210, 50, 1) > demand(p, 240, 210, 50, 1));
});
test("claim probability follows the settlement's risk basis", () => {
  const g = create(7),
    rep = republic(7);
  const a = { ...g.agents[0], line: 5, care: 1 };
  const x = standard(p, 5);
  assert.equal(frequency(p, a, x), p.freq5 * hazard(p, x.cover, x.excess, p.sev5) * rep.basis[a.site][5]);
  // Flood plains carry a higher home basis than dry upland villages.
  const wet = rep.sites.reduce((m, s) => (s.plain > m.plain ? s : m)),
    dry = rep.sites.reduce((m, s) => (s.plain < m.plain ? s : m));
  assert.ok(
    frequency(p, { ...a, ratings: rep.basis[wet.id] }, x) >
      frequency(p, { ...a, ratings: rep.basis[dry.id] }, x),
  );
  // Every line's basis averages one over the population.
  for (let l = 0; l < 8; l++) {
    const total = rep.sites.reduce((n, s) => n + s.pop, 0),
      mean = rep.sites.reduce((n, s) => n + s.pop * rep.basis[s.id][l], 0) / total;
    assert.ok(Math.abs(mean - 1) < 1e-9, "line " + l + " basis mean " + mean);
  }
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
  const old = ratio(g), assets = capital(g), reserve = required(g);
  act(g, { kind: "trade", sector: 0, amount: 500000 });
  assert.ok(ratio(g) < old);
  assert.equal(capital(g), assets - 2000);
  assert.equal(required(g), reserve + 15000);
  g.cash = required(g) - 500001;
  tick(g);
  assert.equal(g.ending, "");
  assert.equal(g.solvencyReview?.outcome, "warning");
  assert.equal(g.solvencyReview?.initial, ratio(g));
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
test("config values carry documented ranges", () => {
  for (const [key, v] of Object.entries(balance.values)) {
    assert.ok(v.start >= v.min && v.start <= v.max, key);
    assert.ok(v.comment, key);
  }
});
test("the engine reads every config value", () => {
  const folder = new URL("../src/engine/", import.meta.url);
  const code = readdirSync(folder)
    .map((name) => readFileSync(new URL(name, folder), "utf8"))
    .join("\n");
  const named = new Set(
    [...code.matchAll(/\bp\.(\w+)/g)].map((match) => match[1]),
  );
  // Numbered values such as rate0 are read as p["rate" + line].
  const numbered = new Set(
    [...code.matchAll(/\bp\[\s*"(\w+)" \+/g)].map((match) => match[1]),
  );
  const eventKeys = new Set([
    ...events.shocks.map(([key]) => String(key)),
    ...["pileup", "spree", "epidemic"].map((kind) => kind + "Chance"),
  ]);
  const unread = Object.keys(balance.values).filter(
    (key) =>
      !named.has(key) &&
      !numbered.has(key.replace(/\d+$/, "")) &&
      !eventKeys.has(key),
  );
  assert.deepEqual(unread, []);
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
test("regional prices load one province's quotes and are kept in 5% steps", () => {
  const g = setup();
  g.unlocked.push("regional-pricing");
  const a = g.agents.find((x) => x.line === 0 && x.area === 2)!;
  const before = quote(p, g.products[0]!, a);
  act(g, { kind: "region", line: 0, area: 2, value: 1.12 });
  assert.deepEqual(g.products[0]!.regions, [1, 1, 1.1, 1]);
  assert.ok(Math.abs(quote(p, g.products[0]!, a) - before * 1.1) < 1e-9);
  const other = g.agents.find((x) => x.line === 0 && x.area === 0)!;
  assert.equal(quote(p, g.products[0]!, other), quote(p, standard(p, 0), other));
  act(g, { kind: "region", line: 0, area: 2, value: 9 });
  assert.equal(g.products[0]!.regions![2], 1.5);
  act(g, { kind: "region", line: 0, area: 2, value: 1 });
  assert.equal(g.products[0]!.regions, undefined);
  // Saving terms from the product editor cleans the factors too.
  act(g, { kind: "product", line: 0, value: { ...standard(p, 0), regions: [1, 0.2, 1, 1] } });
  assert.deepEqual(g.products[0]!.regions, [1, 0.7, 1, 1]);
  // No regional pricing without a product.
  act(g, { kind: "product", line: 1, value: null });
  act(g, { kind: "region", line: 1, area: 0, value: 1.2 });
  assert.equal(g.products[1], null);
});
test("a regional surcharge costs share in that province only", () => {
  const run = (regions?: number[]) => {
    const share = [0, 0, 0, 0];
    // Different sales change the RNG stream for later days. Compare paired portfolios.
    for (let seed = 1; seed <= 16; seed++) {
      const g = setup(Math.imul(seed, 0x9e3779b1) >>> 0);
      g.unlocked.push("regional-pricing");
      act(g, { kind: "staff", team: 0, delta: 3 });
      world.lines.forEach((_, line) =>
        act(g, { kind: "product", line, value: { ...standard(p, line), regions } }),
      );
      simulate(g, 365);
      for (const i of g.book) share[g.agents[i].area] += g.agents[i].count;
    }
    return share;
  };
  const flat = run(),
    loaded = run([1, 1.3, 1, 1]);
  assert.ok(loaded[1] < flat[1] * 0.9, `Brennick ${loaded[1]} vs ${flat[1]}`);
  for (const area of [0, 2, 3])
    assert.ok(Math.abs(loaded[area] / flat[area] - 1) < 0.1, `area ${area} ${loaded[area]} vs ${flat[area]}`);
});
