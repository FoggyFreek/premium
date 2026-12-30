import test from "node:test";
import assert from "node:assert/strict";
import datasets from "../src/config/tutorial.json";
import { act } from "../src/engine/actions";
import { market } from "../src/engine/state";
import { money, pct, scoreMoney } from "../src/lib/format";
import { metricText } from "../src/features/learning/metricText";
import { runTo } from "../src/lib/tutorial/scenario";
import { lessonById, lessons } from "../src/lib/tutorial/lessons";
import { metric } from "../src/lib/tutorial/metrics";
import { Screen } from "../src/lib/screens";
import {
  compare,
  play,
  sampleDays,
  type Dataset,
} from "../src/lib/tutorial/play";

const sets = datasets as unknown as Record<string, Dataset>;

test("briefings distinguish existing problems from decisions and outcomes", () => {
  for (const lesson of lessons) {
    assert.ok(lesson.goal && lesson.consequence, lesson.id);
    assert.ok(lesson.problem || lesson.consideration, lesson.id);
    assert.notEqual(lesson.problem, lesson.consequence, lesson.id);
  }
  for (const id of [
    "home",
    "cover",
    "partner",
    "acceptance",
    "triage",
    "legal",
    "events",
    "regions",
    "awareness",
    "invest",
    "instant",
    "branch",
    "books",
  ]) {
    const lesson = lessons.find((l) => l.id === id)!;
    assert.equal(lesson.problem, undefined, id);
    assert.ok(lesson.consideration, id);
  }
  const exam = lessons.find((l) => l.id === "exam")!;
  const company = exam.build();
  assert.equal(company.queue.length, 50);
  assert.ok(company.rep < 40);
  assert.equal(exam.steps.at(-1)!.done!(company), false);
});

test("portfolio lessons point to live activity on Country", () => {
  for (const id of [
    "launch",
    "price",
    "regions",
    "service",
    "awareness",
    "branch",
  ]) {
    const step = lessons.find((l) => l.id === id)!.steps.at(-1)!;
    assert.equal(step.screen, Screen.Country, id);
    assert.ok(step.activity && step.days, id);
    assert.equal(
      step.target,
      `.activityBreakdown [data-activity="${step.activity}"]`,
    );
  }
});

test("the price range still shows more departures than sales after a month", () => {
  const lesson = lessons.find((l) => l.id === "price")!;
  const step = lesson.steps[0];
  for (const base of [700, 719, 745, 800]) {
    const g = lesson.build();
    const before = g.policies;
    const action = step.solve!(g)[0];
    assert.ok(action.kind === "product" && action.value);
    action.value.base = base;
    assert.ok(step.accepts!(g, action));
    assert.ok(act(g, action));
    assert.ok(step.done!(g));
    runTo(g, g.day + 31);
    assert.ok(g.policies < before, String(base));
  }
});

test("matching the car market turns an underwriting loss into a profit at debrief and forecast close", () => {
  const lesson = lessonById("inflation")!;
  const g = lesson.build();
  const action = lesson.steps[0].solve!(g)[0];
  assert.ok(action.kind === "product" && action.value);
  assert.equal(action.value.base, Math.round(market(g, action.line)));
  assert.ok(lesson.steps[0].accepts!(g, action));

  const { without, with: advised } = sets.inflation;
  const debrief = lesson.steps.at(-1)!.days! / sampleDays(lesson);
  for (const i of [debrief, -1]) {
    assert.ok(without.values.at(i)! < 0);
    assert.ok(advised.values.at(i)! > 0);
  }
  assert.equal(without.day, lesson.compare!.days);
  assert.equal(advised.day, lesson.compare!.days);
});

test("Hybrid turns an outsourcing loss into a profit at the legal debrief and stays profitable in the forecast", () => {
  const lesson = lessonById("legal")!;
  const g = lesson.build();
  const profit = metric("profit").value;
  const opening = profit(g);
  const outsourced = structuredClone(g);
  const { finished, trace } = play(lesson, g, true);
  assert.ok(finished);
  assert.equal(g.rules.legal, 1);
  play(lesson, outsourced, false, trace.day);
  assert.ok(profit(outsourced) < opening);
  assert.ok(profit(g) > opening);
  assert.ok(sets.legal.with.values.at(-1)! > 0);
});

test("helping with both requests trades cash for trust within five days", () => {
  const lesson = lessonById("events")!;
  const g = lesson.build();
  const { rep, cash } = g;
  assert.deepEqual(
    g.cards.map((card) => card.type),
    [5],
  );
  const { finished, trace } = play(lesson, g, true);
  assert.ok(finished);
  assert.equal(trace.day, 5);
  assert.equal(g.cards.length, 0);
  assert.ok(g.rep > rep);
  assert.ok(g.cash < cash);
});

test("the books debrief uses the last full year and the report’s precision", () => {
  const lesson = lessonById("books")!;
  const g = lesson.build();
  const year = g.reports.at(-1)!;
  const costs = year.claims + year.costs;
  assert.ok(costs > year.premium);
  assert.deepEqual(
    lesson.stats.map((id) => metricText(metric(id), metric(id).value(g))),
    [pct(year.combined!), money(year.premium - costs)],
  );
  assert.ok(lesson.consequence.includes("{0}"));
  assert.deepEqual(lesson.consequenceArgs!(g), [
    scoreMoney((100 * costs) / year.premium),
  ]);
});

test("staffing the phones improves reputation by the end of the lesson", () => {
  const lesson = lessonById("service")!;
  const g = lesson.build();
  const unattended = structuredClone(g);
  const reputation = Math.round(g.rep);
  const complaints = metric("complaints").value;
  const initial = complaints(g);
  assert.ok(g.policies > 30000 && initial > 0);
  const { finished, trace } = play(lesson, g, true);
  assert.ok(finished);
  assert.equal(trace.day, lesson.compare!.days);
  runTo(unattended, g.day);
  assert.ok(Math.round(g.rep) > reputation);
  assert.ok(Math.round(g.rep) > Math.round(unattended.rep));
  assert.ok(complaints(g) < initial && initial < complaints(unattended));
  assert.ok(g.policies > unattended.policies);
});

test("every lesson can be finished with its own answers", () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
  for (const lesson of lessons) {
    const result = play(lesson, lesson.build(), true);
    assert.equal(result.refused, "", lesson.id);
    assert.ok(result.finished, lesson.id + " stops at step " + result.step);
  }
});

// The least a player should gain by following each lesson, in the chart's own
// unit at the end of the forecast. Regenerating the charts leaves these alone.
// When one fails, strengthen the lesson before lowering its number.
const minimumGain: Record<string, number> = {
  launch: 700, // policies
  price: 750_000, // underwriting profit
  cover: 300_000, // claims cost
  partner: 4_000, // policies
  underwriters: 600, // applications lost
  handlers: 25, // reputation
  service: 5, // complaints
  team: 0.3, // average skill
  legal: 40_000, // underwriting profit
  reputation: 40, // reputation
  conduct: 40, // reputation
  measure: 250_000, // underwriting profit
  prevention: 300_000, // claims cost
  regions: 100_000, // underwriting profit
  inflation: 750_000, // underwriting profit
  awareness: 750, // policies
  storm: 100, // solvency
  solvency: 20, // solvency
  invest: 100_000, // investment result
  systems: 20, // technical debt
  outage: 10, // reputation
  instant: 15, // claims workload
  branch: 750, // policies
  exam: 40, // reputation
};

test("following a lesson makes a difference the player can see", () => {
  const compared = lessons.filter((l) => l.compare).map((l) => l.id);
  assert.deepEqual(Object.keys(sets), compared);
  assert.deepEqual(Object.keys(minimumGain), compared);
  const weak = [];
  for (const lesson of lessons) {
    if (!lesson.compare) continue;
    const m = metric(lesson.compare.metric);
    const { without, with: advised } = sets[lesson.id];
    assert.equal(advised.ending, "", lesson.id);
    const change = advised.values.at(-1)! - without.values.at(-1)!;
    const gain = m.better === "high" ? change : -change;
    const least = minimumGain[lesson.id];
    if (gain < least) weak.push(`${lesson.id}: ${gain}, needs ${least}`);
  }
  assert.deepEqual(weak, []);
});

test("disaster, growth, price and conduct lessons end the company", () => {
  for (const id of ["storm", "solvency", "price", "conduct"])
    assert.equal(sets[id].without.ending, "Licence revoked", id);
  for (const id of ["storm", "solvency", "price"]) {
    const { without, with: advised } = sets[id];
    assert.equal(without.values.length - 1, without.day, id);
    assert.equal(advised.values.length - 1, advised.day, id);
  }
});

// After a simulation, balance or lesson change, run
// node --import tsx scripts/tutorialDatasets.ts
test("the stored charts match the current simulation", () => {
  for (const lesson of lessons)
    if (lesson.compare)
      assert.deepEqual(sets[lesson.id], compare(lesson), lesson.id);
});
