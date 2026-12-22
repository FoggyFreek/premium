import test from "node:test";
import assert from "node:assert/strict";
import { create, quote } from "../src/engine/model";
import { schedule } from "../src/engine/coverage";
import { repricingSchedule } from "../src/engine/repricing";

test("saved rates count each eligible group once across split Januarys", () => {
  const g = create(42);
  g.day = 380;
  g.products[0] = schedule(g.p, 0);
  g.book = [14, 15, 30, 31, 32, 33];
  for (const id of g.book) {
    const a = g.agents[id];
    Object.assign(a, {
      owner: 0,
      line: 0,
      age: 40,
      agency: 0,
      count: 5,
      premium: 600,
    });
    a.owns[0] = true;
  }
  g.agents[32].line = 1;
  g.agents[33].agency = 1;
  g.offers[0].state = "pending";
  g.agents[15].joined = 16;
  g.agents[30].joined = 61;
  // Even an unaffordable price must not shrink a fixed-book comparison.
  const product = g.products[0];
  product.base = 100000;
  product.modules = [];
  const { renewals, policies, current } = repricingSchedule(g, 0);
  assert.equal(renewals.length, 13);
  assert.equal(renewals[0].due, 10);
  assert.deepEqual(renewals[0].starts, [
    [0, 5],
    [2, 5],
  ]);
  assert.equal(renewals[1].due, 5);
  assert.equal(renewals[12].due, 5);
  assert.equal(renewals[0].pending, 6000);
  assert.equal(renewals[1].pending, 3000);
  assert.equal(renewals[12].pending, 0);
  assert.equal(policies, 20);
  assert.equal(current, 12000);
  assert.equal(renewals[12].cumulative, policies);
  const premium = [14, 15, 30, 31].reduce(
    (sum, id) => sum + 5 * quote(g.p, product, g.agents[id]),
    0,
  );
  assert.ok(Math.abs(renewals[12].after - premium) < 0.001);
  assert.equal(
    renewals.reduce((sum, r) => sum + r.due, 0),
    policies,
  );
  for (const row of renewals)
    assert.equal(row.after, row.pending + row.repriced);
  g.day = g.p.years * 365 - 1;
  assert.equal(repricingSchedule(g, 0).renewals.at(-1)?.cumulative, policies);
});
