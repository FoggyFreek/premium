import test from "node:test";
import assert from "node:assert/strict";
import { serializeGame, deserializeGame } from "../src/stores/save";
import { replay } from "../src/engine/replay";
import { operatingBudget } from "../src/engine/review";
import { directReach } from "../src/engine/partners";
import { create, world, type Action } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { opportunity, batchSize, newBusinessSize } from "../src/engine/underwriting";
import { schedule } from "../src/engine/coverage";

test("a specialist reaches more new buyers without changing a pending offer when the catalogue expands", () => {
  const g = create(537);
  act(g, { kind: "office", city: 3 });
  const bike = schedule(g.p, 2);
  const forecast = () => opportunity(g, 2, bike);
  const solo = forecast();
  const groups = g.agents
    .filter((a) => a.line === 2 && a.owns[2])
    .reduce((n, a) => n + directReach(g, a), 0);
  const count = newBusinessSize(g, 2);
  assert.equal(solo.reachable, Math.round(groups * count));
  assert.ok(count > batchSize(g.p));
  act(g, { kind: "product", line: 2, value: bike });
  assert.equal(forecast().reachable, solo.reachable);
  g.rules.reviewAll = 1;
  for (let i = 0; i < 5; i++) tick(g);
  const offer = g.desk.pending[0];
  assert.equal(offer.count, count);
  for (const line of [3, 6, 7])
    act(g, { kind: "product", line, value: schedule(g.p, line) });
  assert.equal(forecast().reachable, Math.round(groups * batchSize(g.p)));
  act(g, { kind: "decide", id: offer.id, accept: true });
  assert.equal(g.agents[offer.agent].count, count);
});

test("focused distribution tapers, respects population and can reproduce the original reach", () => {
  const g = create(537);
  act(g, { kind: "office", city: 3 });
  for (const line of world.lines.keys()) {
    g.products.fill(null);
    const stages = [line, (line + 1) % 8, (line + 2) % 8, (line + 3) % 8].map(
      (l) => {
        const before = newBusinessSize(g, l);
        act(g, { kind: "product", line: l, value: schedule(g.p, l) });
        assert.equal(newBusinessSize(g, l), before);
        return newBusinessSize(g, line);
      },
    );
    assert.ok(
      stages[0] > stages[1] && stages[1] > stages[2] && stages[2] > stages[3],
    );
    assert.equal(stages[3], batchSize(g.p));
  }
  g.products.fill(null);
  g.p.specialistReach = 0;
  assert.equal(newBusinessSize(g, 4), batchSize(g.p));
  g.p.specialistReach = 1;
  g.p.population = g.p.samples * 10;
  assert.equal(newBusinessSize(g, 4), 10);
});

test("specialist renewals keep their actual count after expansion, through saves and replay", () => {
  const g = create(42);
  const logs: { day: number; kind: string; action: Action }[] = [];
  const decide = (action: Action) => {
    logs.push({ day: g.day, kind: "decision", action });
    act(g, action);
  };
  decide({ kind: "office", city: 3 });
  decide({ kind: "staff", team: 0, delta: 1 });
  decide({ kind: "staff", team: 1, delta: 3 });
  const value = schedule(g.p, 2);
  decide({ kind: "product", line: 2, value });
  const large = newBusinessSize(g, 2);
  while (g.day < 200) tick(g);
  const original = [...g.book];
  assert.ok(original.length > 20);
  decide({ kind: "product", line: 7, value: schedule(g.p, 7) });
  const small = newBusinessSize(g, 2);
  assert.ok(small < large);
  const saved = deserializeGame(serializeGame(g));
  for (const company of [g, saved]) {
    for (let day = 200; day < 565; day++) tick(company);
    assert.equal(company.day, 565);
    const old = original.filter((i) => company.agents[i].years > 1);
    assert.ok(old.length);
    assert.ok(old.every((i) => company.agents[i].count === large));
    assert.ok(
      company.book.some(
        (i) =>
          company.agents[i].line === 2 && company.agents[i].count === small,
      ),
    );
    const line = company.lines[2];
    assert.equal(
      line.active,
      company.book.reduce(
        (sum, id) =>
          sum + (company.agents[id].line === 2 ? company.agents[id].count : 0),
        0,
      ),
    );
    assert.ok(line.renewals <= line.eligible);
  }
  const again = replay({ seed: g.seed, day: g.day, logs });
  for (const copy of [saved, again]) {
    assert.equal(copy.policies, g.policies);
    assert.equal(copy.cash, g.cash);
    assert.equal(copy.y.claims, g.y.claims);
    assert.deepEqual(copy.lines, g.lines);
  }
});

test("the launch screen compares line contribution with payroll, training and company running costs", () => {
  const g = create(2025);
  act(g, { kind: "office", city: 3 });
  act(g, { kind: "staff", team: 1, delta: 2 });
  const o = opportunity(g, 3, schedule(g.p, 3));
  assert.equal(
    o.contribution,
    o.expectedPremium - o.expectedLoss - o.expectedDirectCosts,
  );
  assert.ok(o.expectedDirectCosts > 0);
  const b = operatingBudget(g);
  assert.equal(b.payroll, g.p.salary * 2);
  const start = g.y.costs;
  tick(g);
  assert.ok(Math.abs((g.y.costs - start) * 365 - b.total) < 0.01);
});
