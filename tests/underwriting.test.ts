import test from "node:test";
import assert from "node:assert/strict";
import { create, standard, world, type Game } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { opportunity, screen, batchSize } from "../src/engine/underwriting";
import { policyYear } from "../src/engine/performance";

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
    g.agents.filter((a) => a.owns[0] && a.line === 0).length * batchSize(g.p),
  );
  assert.ok(
    m.lossRatio! > opportunity(g, 0, { ...x, base: x.base * 2 }).lossRatio!,
  );
  assert.ok(m.lossRatio! > opportunity(g, 0, { ...x, excess: 100 }).lossRatio!);
  assert.equal(seed, g.rng);
  g.rules.valuable = 2;
  assert.ok(opportunity(g, 0, x).excluded > 0);
  advance(g, 30);
  const live = opportunity(g, 0, x);
  assert.equal(live.active, g.lines[0].active);
  assert.ok(Math.abs(live.shares.reduce((s, n) => s + n, 0) - 1) < 1e-8);
});
test("manual review creates no exposure before approval, locks terms and rejects duplicate decisions", () => {
  const g = start();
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
  assert.deepEqual(g.contracts[a.id], q.terms);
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
