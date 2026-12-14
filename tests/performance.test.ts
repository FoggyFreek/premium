import { test } from "node:test";
import assert from "node:assert/strict";
import { create, world, standard } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { lineResults, tenure, restoreLines } from "../src/engine/performance";

function start() {
  const g = create(137);
  act(g, { kind: "office", city: 1 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  act(g, { kind: "staff", team: 1, delta: 4 });
  return g;
}
test("line totals reconcile to company performance before and after retirement", () => {
  const g = start();
  assert.equal(lineResults(g)[0].combined, null);
  for (let d = 0; d < 150; d++) tick(g);
  const car = lineResults(g)[0];
  assert.ok(car.active > 0 && car.paid > 0);
  assert.equal(car.combined, (100 * (car.incurred + car.costs)) / car.earned);
  act(g, { kind: "product", line: 0, value: null });
  tick(g);
  const rows = lineResults(g);
  assert.equal(rows[0].active, 0);
  assert.equal(rows[0].earned, car.earned);
  for (const [key, expected] of [
    ["active", g.policies],
    ["earned", g.y.premium],
    ["paid", g.y.claims],
    ["costs", g.y.costs],
  ] as const) {
    assert.ok(
      Math.abs(rows.reduce((n, r) => n + r[key], 0) - expected) < 1e-5,
      key,
    );
  }
});
test("annual snapshots survive rollover while loyalty and renewal rates count policies", () => {
  const g = start();
  for (let d = 0; d < 365; d++) tick(g);
  const annual = lineResults(g, g.lineHistory[0]);
  assert.ok(annual[0].earned > 0);
  assert.equal(g.lines[0].earned, 0);
  assert.equal(g.lines[0].active, annual[0].active);
  for (let d = 0; d < 120; d++) tick(g);
  const t = tenure(g, 0),
    r = lineResults(g)[0];
  assert.equal(t.count, r.active);
  assert.equal(t.loyal, r.renewals);
  assert.ok(t.loyal > 0 && r.eligible >= r.renewals);
  assert.equal(r.retention, (100 * r.renewals) / r.eligible);
  assert.equal(
    t.buckets.reduce((a, b) => a + b),
    t.count,
  );
  assert.deepEqual(lineResults(g, g.lineHistory[0]), annual);
});
test("upgrading an early save reconstructs the active book", () => {
  const g = start();
  tick(g);
  for (let d = 0; d < 60; d++) tick(g);
  const before = lineResults(g);
  Reflect.deleteProperty(g, "lines");
  restoreLines(g, g.agents);
  const after = lineResults(g);
  assert.equal(g.estimatedLines, true);
  after.forEach((r, i) => {
    assert.equal(r.active, before[i].active);
    assert.ok(Math.abs(r.earned - before[i].earned) < 0.001);
    assert.equal(r.paid, before[i].paid);
  });
});
