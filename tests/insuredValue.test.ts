import assert from "node:assert/strict";
import test from "node:test";
import { create, standard } from "../src/engine/model";
import { issueContract } from "../src/engine/insuredValue";
import { schedule } from "../src/engine/coverage";
import { adjustBook } from "../src/engine/actions";
import {
  ALL,
  M,
  closeMonth,
  filteredMonth,
  liveMonth,
  metricById,
  period,
  total,
  vectors,
} from "../src/engine/analytics";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("travel estimates follow household size, income and the covers actually bought", () => {
  const g = create(211);
  const a = g.agents.find((p) => p.line === 3)!;
  const terms = schedule(g.p, 3);
  const low = { ...a, household: 1, income: 18000 };
  const all = issueContract(low, terms);
  const { trip, baggage, tripsPerYear } = all.travelValues!;
  assert.ok(trip > 0 && baggage > 0);
  assert.equal(all.insuredValue, trip + baggage);
  for (const person of [
    { ...low, household: 4 },
    { ...low, income: 75000 },
  ]) {
    const higher = issueContract(person, terms).travelValues!;
    assert.ok(higher.trip > trip && higher.tripsPerYear > tripsPerYear);
  }
  const only = (k: number) =>
    issueContract(low, { ...terms, modules: [terms.modules[k]] });
  assert.equal(only(0).insuredValue, undefined);
  assert.equal(only(1).insuredValue, trip);
  assert.equal(only(2).insuredValue, baggage);
  assert.equal(
    issueContract(low, standard(g.p, 3)).insuredValue,
    trip + baggage,
  );
});

test("month-end values weight policy counts, exclude liability and survive changes and saves", () => {
  const g = create(37);
  const [a, b] = g.agents.filter((p) => p.line === 0);
  const liability = g.agents.find((p) => p.line === 7)!;
  for (const [person, count] of [
    [a, 3],
    [b, 7],
    [liability, 12],
  ] as const) {
    person.count = count;
    adjustBook(g, person, 1, 0, standard(g.p, person.line));
  }
  const first = g.contracts[a.id].insuredValue!;
  const second = g.contracts[b.id].insuredValue!;
  const sum = first * 3 + second * 7;
  assert.equal(g.contracts[liability.id].insuredValue, undefined);
  assert.equal(
    vectors(liveMonth(g), 0, "object").reduce((n, v) => n + v[M.insured], 0),
    sum,
  );
  closeMonth(g, 1);
  const saved = deserializeGame(serializeGame(g));
  const old = filteredMonth(saved.months[0], { partner: [0] })!;
  const avg = metricById("averageInsured").value;
  assert.equal(metricById("insured").value(total(old, ALL)), sum);
  assert.equal(avg(total(old, ALL)), sum / 10);
  assert.equal(avg(total(old, 7)), null);
  adjustBook(saved, saved.agents[a.id], -1);
  const live = liveMonth(saved);
  const latest = period([old, live], (m) => total(m, ALL));
  assert.equal(latest[M.insured], second * 7);
  assert.equal(avg(latest), second);
  assert.equal(total(saved.months[0], ALL)[M.insured], sum);
  adjustBook(saved, saved.agents[b.id], -1);
  assert.equal(avg(total(liveMonth(saved), ALL)), null);
});
