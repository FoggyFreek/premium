import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  market,
  standard,
  world,
  type Game,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { schedule } from "../src/engine/coverage";
import { tick } from "../src/engine/tick";
import { opportunity, screen, batchSize } from "../src/engine/underwriting";
import { policyYear } from "../src/engine/performance";
import { directReach } from "../src/engine/partners";

function start() {
  const g = create(537);
  act(g, { kind: "office", city: 0 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  return g;
}
function advance(g: Game, days: number) {
  for (let d = 0; d < days; d++) tick(g);
}
test("market size uses ownership, quotes use accessible samples, previews leave RNG untouched", () => {
  const g = start(),
    x = g.products[0]!,
    seed = g.rng;
  const m = opportunity(g, 0, x);
  assert.equal(
    m.total,
    Math.round(
      (g.agents.filter((a) => a.owns[0]).length * g.p.population) /
        g.agents.length,
    ),
  );
  assert.equal(
    m.reachable,
    Math.round(
      g.agents
        .filter((a) => a.owns[0] && a.line === 0)
        .reduce((n, a) => n + directReach(g, a) * batchSize(g.p), 0),
    ),
  );
  assert.ok(
    m.lossRatio! > opportunity(g, 0, { ...x, base: x.base * 2 }).lossRatio!,
  );
  assert.ok(
    m.lossRatio! >
      opportunity(g, 0, { ...x, excess: x.excess + 100 }).lossRatio!,
  );
  assert.equal(seed, g.rng);
  g.rules.valuable = 2;
  assert.ok(opportunity(g, 0, x).excluded > 0);
  advance(g, 30);
  const live = opportunity(g, 0, x);
  assert.equal(live.active, g.lines[0].active);
  assert.ok(Math.abs(live.shares.reduce((s, n) => s + n, 0) - 1) < 1e-8);
});
test("peril forecasts reconcile with direct losses before launch and respect cover", () => {
  const g = create(537);
  act(g, { kind: "office", city: 0 });
  const seed = g.rng;
  for (const [line] of world.lines.entries()) {
    const x = schedule(g.p, line);
    const offer = opportunity(g, line, x);
    assert.ok(offer.expectedPolicies > 0);
    assert.ok(offer.perilForecast.every((p) => p.claims > 0 && p.cost > 0));
    const cost = offer.perilForecast.reduce((sum, p) => sum + p.cost, 0);
    assert.ok(Math.abs(cost - offer.expectedLoss) < 1e-6);
  }
  const car = schedule(g.p, 0);
  car.modules.pop();
  const limited = opportunity(g, 0, car);
  assert.deepEqual(limited.perilForecast[2], {
    name: "Theft",
    claims: 0,
    cost: 0,
  });
  const noExcess = opportunity(g, 0, { ...car, excess: 0 });
  assert.ok(
    limited.perilForecast[1].claims / limited.expectedPolicies <
      noExcess.perilForecast[1].claims / noExcess.expectedPolicies,
  );
  assert.equal(g.rng, seed);
});
test("small books start with automatic acceptance and explicit review still takes priority", () => {
  const g = start();
  advance(g, 2);
  assert.ok(g.policies > 0 && g.policies < 5000);
  assert.equal(g.desk.pending.length, 0);
  g.rules.reviewAll = 1;
  advance(g, 2);
  const first = g.desk.pending[0];
  assert.ok(first);
  act(g, { kind: "staff", team: 0, delta: 1 });
  g.rules.reviewAll = 0;
  advance(g, 2);
  assert.ok(g.desk.pending.includes(first));
});

test("manual review creates no exposure before approval, locks terms and rejects duplicate decisions", () => {
  const g = start();
  act(g, { kind: "staff", team: 0, delta: 1 });
  g.rules.reviewAll = 1;
  advance(g, 5);
  assert.equal(g.policies, 0);
  assert.equal(g.y.premium, 0);
  const [q, no] = g.desk.pending;
  const a = g.agents[q.agent];
  act(g, { kind: "product", line: a.line, value: { ...q.terms, excess: 123 } });
  act(g, { kind: "decide", id: q.id, accept: true });
  act(g, { kind: "decide", id: q.id, accept: true });
  act(g, { kind: "decide", id: no.id, accept: false });
  assert.equal(g.desk.accepted, q.count);
  assert.equal(g.desk.declined, no.count);
  const { insuredValue, travelValues, ...terms } = g.contracts[a.id];
  assert.deepEqual(terms, q.terms);
  assert.equal(insuredValue !== undefined, a.line !== 7);
  assert.deepEqual(g.book, [q.agent]);
  assert.equal(policyYear(g, a).earned, 0);
  advance(g, 1);
  assert.equal(g.y.premium, (q.premium * q.count) / 365);
  assert.equal(g.agents[no.agent].count, 0);
});
test("expired and withdrawn quotes cannot be revived", () => {
  const g = start();
  g.rules.reviewAll = 1;
  advance(g, 2);
  const first = g.desk.pending[0];
  advance(g, 7);
  assert.ok(g.desk.expired >= first.count);
  const next = g.desk.pending[0];
  act(g, { kind: "product", line: g.agents[next.agent].line, value: null });
  for (const q of [first, next])
    act(g, { kind: "decide", id: q.id, accept: true });
  assert.equal(g.policies, 0);
});
test("declines override review, fraud checks require confirmation, reviews skip renewals", () => {
  const g = start(),
    a = {
      ...g.agents[0],
      verified: false,
      missed: 3,
      prior: 2,
      value: 1.3,
      frauds: 5,
    };
  g.rules.fraudRecord = 2;
  assert.equal(screen(a, g.rules, false).mode, 0);
  for (const key of ["arrears", "repeated", "valuable"]) {
    const r = { ...g.rules, [key]: 1 };
    assert.equal(screen(a, r, false).mode, 1);
    assert.equal(screen(a, r, true).mode, 0);
    assert.equal(screen({ ...a, caught: 1 }, r, false).mode, 2);
  }
});
test("blanket bans generate real refusals, complaints and regulatory exposure", () => {
  const g = start();
  const rep = g.rep;
  for (let i = 0; i < 4; i++) g.rules["block" + i] = 1;
  advance(g, 6);
  assert.ok(g.desk.declined > 0);
  assert.equal(g.desk.biased, g.desk.declined);
  assert.equal(g.policies, 0);
  assert.ok(g.complaints > 0 && g.rep < rep && g.desk.discrimination);
  assert.equal(
    screen(g.agents[0], { min: 89, max: 90 }, false).reason,
    "Age ban",
  );
});

test("each line trades a lower expected loss ratio for a higher deductible", () => {
  const g = start();
  world.lines.forEach((name, line) => {
    const x = standard(g.p, line);
    const zero = opportunity(g, line, { ...x, excess: 0 });
    const higher = opportunity(g, line, { ...x, excess: x.excess + 50 });
    assert.ok(
      higher.lossRatio! > 0 && higher.lossRatio! < zero.lossRatio!,
      name,
    );
    // A higher deductible can change which customers buy. Isolate its
    // deterrent effect by comparing the same household at both deductibles.
    const prospect = g.agents.find(
      (a) => a.line === line && a.owns[line] && !a.agency,
    )!;
    const fixed = { ...g, agents: [prospect] };
    const frequency = (excess: number) =>
      opportunity(fixed, line, { ...x, excess }).frequency;
    assert.ok(frequency(x.excess + 50) < frequency(0), name);
  });
});

test("each product's demand curve matches repriced drafts across its range", () => {
  const g = start();
  const rng = g.rng;
  const curves = new Set<string>();
  world.lines.forEach((name, line) => {
    const x = standard(g.p, line);
    const f = opportunity(g, line, x);
    const points = [0.5, 0.8, 1, 1.2, 1.5].map((factor) => {
      const base = x.base * factor;
      const d = f.demandAt(base);
      const repriced = opportunity(g, line, { ...x, base });
      assert.ok(d >= 0 && d <= 1, name);
      assert.ok(
        Math.abs(d * f.expectedQuotes - repriced.expectedPolicies) < 1e-8,
        name,
      );
      return d;
    });
    assert.ok(
      points.every((n, i) => !i || n < points[i - 1]),
      name,
    );
    curves.add(points.map((n) => n.toFixed(3)).join(","));
    const raised = opportunity(g, line, {
      ...x,
      regions: world.cities.map(() => 1.2),
    });
    assert.ok(Math.abs(raised.demandAt(x.base) - points[3]) < 1e-9, name);
    assert.ok(raised.lossRatio! < f.lossRatio!, name);
  });
  assert.equal(curves.size, world.lines.length);
  assert.equal(g.rng, rng);
});

test("detection changes forecast costs without moving the demand curve", () => {
  const g = start();
  const before = g.products.map((x, i) => opportunity(g, i, x!));
  for (const id of ["rules", "databank"]) g.rd.done[id] = 0;
  act(g, { kind: "staff", team: 2, delta: 2 });
  before.forEach((f, line) => {
    const x = g.products[line]!;
    const after = opportunity(g, line, x);
    assert.ok(after.lossRatio! < f.lossRatio!, world.lines[line]);
    assert.equal(after.expectedPolicies, f.expectedPolicies);
    assert.equal(after.frequency, f.frequency);
  });
});

test("customer selection weights losses and premiums, with no estimate for a closed market", () => {
  const g = start(),
    x = standard(g.p, 0);
  const [a, b] = g.agents.filter((a) => a.line === 0 && a.owns[0] && !a.agency);
  // Identical quotes, but the second group has three times the local claim rate.
  g.agents = [
    a,
    {
      ...a,
      id: b.id,
      local: { ...a.local, history: a.local.history.map((n) => n * 3) },
    },
  ];
  for (const customer of g.agents) customer.owner = 1;
  const equal = opportunity(g, 0, x);
  g.agents[1].owner = -1;
  const selected = opportunity(g, 0, x);
  assert.ok(selected.lossRatio! < equal.lossRatio!);
  assert.ok(selected.expectedPolicies < equal.expectedPolicies);
  g.rules["block" + a.area] = 1;
  const closed = opportunity(g, 0, x);
  assert.equal(closed.lossRatio, null);
  assert.equal(closed.demandAt(x.base), 0);
  assert.equal(closed.frequency, 0);
});

test("strong loyalty and sales incentives cannot retain a book priced 50% above market", () => {
  const g = start();
  act(g, { kind: "staff", team: 0, delta: 1 });
  g.p.reprice = 99999;
  act(g, { kind: "staff", team: 1, delta: 8 });
  g.cash = 30e6;
  advance(g, 365);
  const oldBook = [...g.book];
  assert.ok(oldBook.length > 100);
  g.rep = 100;
  g.rules.mislead = 1;
  for (const id of oldBook) {
    g.agents[id].service = 1;
    g.agents[id].years = 20;
  }
  world.lines.forEach((_, line) => {
    const x = {
      ...standard(g.p, line),
      base: 1.5 * ((g.rivals[0][line] + g.rivals[1][line]) / 2),
    };
    const f = opportunity(g, line, x);
    assert.equal(f.expectedPolicies, 0);
    assert.equal(f.expectedPremium, 0);
    assert.equal(f.renewalRate, 0);
    assert.equal(f.lossRatio, null);
    act(g, { kind: "product", line, value: x });
  });
  assert.equal(g.book.length, oldBook.length);
  g.rules.mislead = 0;
  advance(g, 365);
  assert.equal(g.policies, 0);
  assert.ok(oldBook.every((id) => g.agents[id].owner > 0));
});

test("regional prices apply before the cutoff regardless of household ownership", () => {
  const g = start(),
    x = { ...standard(g.p, 0), base: market(g, 0) };
  const a = g.agents.find((a) => a.line === 0 && a.owns[0] && !a.agency)!;
  g.agents = [a];
  a.owns.fill(true);
  a.owner = 1;
  const expensive = { ...x, base: 1.5 * x.base };
  assert.equal(opportunity(g, 0, expensive).expectedPolicies, 0);
  const demand = opportunity(g, 0, x).expectedPolicies;
  a.owns.fill(false);
  a.owns[0] = true;
  assert.equal(opportunity(g, 0, x).expectedPolicies, demand);
  assert.ok(
    opportunity(g, 0, { ...expensive, regions: world.cities.map(() => 0.8) })
      .expectedPolicies > 0,
  );
  assert.equal(
    opportunity(g, 0, { ...x, regions: world.cities.map(() => 1.5) })
      .expectedPolicies,
    0,
  );
});
