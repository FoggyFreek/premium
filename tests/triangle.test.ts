import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import {
  M,
  blank,
  focusVec,
  lineTotal,
  monthOf,
  newMonth,
  period,
  settledKey,
  test as check,
  timeline,
  type Month,
} from "../src/engine/analytics";
import { create, defaults, standard, world } from "../src/engine/model";
import { measureById, perils } from "../src/engine/risk";
import { tick } from "../src/engine/tick";
import { analyseFields, fieldKey, triangle } from "../src/engine/triangle";
import { deserializeGame, serializeGame } from "../src/stores/save";

const near = (a: number, b: number, slack: number, label = "") =>
  assert.ok(Math.abs(a - b) <= slack, label + " " + a + " ≠ " + b);

test("the triangle reconciles payments and open reserves with the ledgers", () => {
  const g = create(211, {
    ...defaults,
    rdIncident: -1,
    turnover: 0,
    complaints: 1e6, // Keep the deliberate backlog through the second year.
  });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 3 });
  // One handler builds a backlog, so claims settle months after the report.
  act(g, { kind: "staff", team: 1, delta: 1 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  g.offers[0].arrives = 1;
  tick(g);
  act(g, { kind: "accept", id: 0, services: { accept: true, claims: true } });
  for (let i = 0; i < 700; i++) {
    g.cash = Math.max(g.cash, 5e6);
    tick(g);
  }
  assert.equal(g.ending, "");
  const all = timeline(g);
  let late = 0;
  world.lines.forEach((_, line) => {
    // Months since launch: 24 months in quarters, covering the whole history.
    const t = triangle(all, line, all.length)!;
    assert.equal(t.rows[0].from, 0);
    const paid = t.rows.reduce((n, r) => n + r.cells.at(-1)!.paid, 0),
      incurred = t.rows.reduce((n, r) => n + r.cells.at(-1)!.incurred, 0);
    const years = [...g.lineHistory.map((y) => y.lines[line]), g.lines[line]];
    const ledger = years.reduce((n, y) => n + y.paid, 0),
      reserve = years.reduce((n, y) => n + y.reserveChange, 0);
    // Closed months are stored in whole euros.
    near(paid, ledger, 200, world.lines[line] + " paid");
    near(incurred, ledger + reserve, 400, world.lines[line] + " incurred");
    const claims = period(all, (m) => lineTotal(m, line))[M.claims];
    assert.equal(
      t.rows.reduce((n, r) => n + r.claims, 0),
      claims,
    );
    t.rows.forEach((r, i) => assert.equal(r.cells.length, t.rows.length - i));
    late += t.rows.reduce(
      (n, r) => n + r.cells.slice(1).reduce((s, c) => s + c.moved, 0),
      0,
    );
  });
  assert.ok(late > 0, "a backlog moves payments to later periods");
  assert.deepEqual(
    deserializeGame(serializeGame(g)).months.map((m) => m.settled),
    g.months.map((m) => m.settled),
  );
});

function history(months: number, line = 2): Month[] {
  return Array.from({ length: months }, (_, i) => {
    const m = newMonth(i),
      l = m.l[line]!,
      k = m.k[line]!;
    l[M.exposure][0] = l[M.exposure][11] = 100;
    l[M.earned][0] = l[M.earned][11] = 20000;
    l[M.claims][0] = 5;
    l[M.claimed][0] = 10000;
    l[M.expCost][0] = 5000;
    // Peril 0 runs at four times its priced claims, peril 1 as expected.
    k[0][0] = 4;
    k[1][0] = 8000;
    k[2][0] = 1;
    k[3][0] = 2000;
    k[0][1] = 1;
    k[1][1] = 2000;
    k[2][1] = 1;
    k[3][1] = 2000;
    m.settled![settledKey(line, 1, 0)] = [2000, 2000];
    // Half of peril 0 is paid a month later. A quarter is refused.
    m.settled![settledKey(line, 0, 0)] = [2000, 2000];
    if (i) m.settled![settledKey(line, 0, 1)] = [4000, 6000];
    return m;
  });
}

test("cells accumulate by report month, and longer windows use quarters and years", () => {
  const all = history(24);
  const monthly = triangle(all, 2, 12)!;
  assert.equal(monthly.size, 1);
  assert.equal(monthly.rows.length, 12);
  assert.equal(monthly.rows[0].from, 12);
  assert.deepEqual(
    monthly.rows[0].cells.slice(0, 3).map((c) => [c.paid, c.incurred, c.moved]),
    [
      [4000, 10000, 4000],
      [8000, 8000, 4000],
      [8000, 8000, 0],
    ],
  );
  assert.deepEqual(monthly.rows.at(-1)!.cells.length, 1);
  const quarterly = triangle(all, 2, 24)!;
  assert.equal(quarterly.size, 3);
  assert.equal(quarterly.rows.length, 8);
  // Two of the three late payments fall inside the report quarter.
  assert.deepEqual(
    quarterly.rows[0].cells.slice(0, 2).map((c) => c.paid),
    [20000, 24000],
  );
  assert.equal(triangle(history(60), 2, 60)!.size, 12);
  assert.equal(triangle(history(60), 2, 60)!.rows.length, 5);
});

test("partial quarters and years exclude reports before the selected window", () => {
  for (const [length, count] of [
    [26, 24],
    [71, 60],
  ]) {
    const all = history(length);
    const { rows, clipped } = triangle(all, 2, count)!;
    const first = rows[0];
    assert.equal(clipped, false);
    assert.equal(first.from, length - count);
    assert.equal(first.to, first.from);
    assert.equal(first.claims, 5);
    // The late payment from the preceding month is outside this report cohort.
    assert.equal(first.cells[0].paid, 4000);
    assert.equal(first.cells[1].paid, 8000);
    const column = new Set(
      rows.map((r) => fieldKey({ period: r.period, dev: 0 })),
    );
    const selection = analyseFields(all, 2, rows, column, [])!;
    assert.equal(selection.from, length - count);
    assert.equal(selection.to, length - 1);
    assert.equal(selection.leads[0].claims, 4 * count);
  }
});

test("older saves only show claims whose whole settlement was recorded", () => {
  const all = history(12);
  for (const m of all.slice(0, 5)) delete m.settled;
  const t = triangle(all, 2, 12)!;
  assert.equal(t.start, 5);
  assert.ok(t.clipped);
  assert.equal(t.rows[0].from, 5);
  // The April payment booked in May belongs to a claim we cannot follow.
  assert.equal(t.rows[0].cells[0].paid, 4000);
  assert.ok(!triangle(history(12), 2, 12)!.clipped);
  for (const m of all) delete m.settled;
  assert.equal(triangle(all, 2, 12), null);
  // An open month in such a save stays unrecorded until the next one starts.
  const g = create(42, { ...defaults, samples: 100 });
  act(g, { kind: "office", city: 0 });
  delete g.month.settled;
  const old = deserializeGame(serializeGame(g));
  for (let i = 0; i < 35; i++) tick(old);
  assert.equal(old.months[0].settled, undefined);
  assert.deepEqual(old.month.settled, {});
});

test("selected fields rank perils and test the reported span like a study", () => {
  const all = history(12),
    { rows } = triangle(all, 2, 12)!;
  const run = (keys: string[], unlocked: string[] = [], terms: string[] = []) =>
    analyseFields(all, 2, rows, new Set(keys), unlocked, terms);
  assert.equal(run([]), null);
  assert.equal(run(["99:0"]), null);
  // Only peril 0 is paid a month late.
  const late = run(
    rows.slice(0, -1).map((r) => fieldKey({ period: r.period, dev: 1 })),
  )!;
  assert.equal(late.fields, 11);
  assert.equal(late.leads[0].peril, 0);
  assert.equal(late.leads[0].share, 1);
  assert.equal(late.paid, 44000);
  assert.deepEqual([late.from, late.to], [0, 10]);
  const [hot] = late.leads;
  assert.ok(hot.test?.significant);
  const v = period(all.slice(0, 11), (m) =>
    focusVec(m, { ...blank(2), peril: 0 }),
  );
  assert.deepEqual(hot.test, check(v, hot.test!.metric));
  assert.ok(late.leads.slice(1).every((l) => !l.test?.significant));
  // Two separate periods are tested as one span.
  const split = run(["2:0", "6:0"])!;
  assert.deepEqual([split.from, split.to, split.fields], [2, 6, 2]);
  // Measures appear after discovery only.
  assert.equal(measureById.get("bike-lock")!.peril, perils[2][0]);
  assert.deepEqual(hot.ready, []);
  assert.deepEqual(run(["2:0"], ["bike-lock"])!.leads[0].ready, ["bike-lock"]);
  assert.deepEqual(run(["2:0"], ["bike-lock"], ["bike-lock"])!.leads[0].used, [
    "bike-lock",
  ]);
});

test("a study over the selected span discovers the measures for its peril", () => {
  const g = create(211, { ...defaults, rdIncident: -1, turnover: 0 });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  g.rd.done.mart = 0;
  g.rd.done.archive = 0;
  g.months = history(12);
  g.month = newMonth(12);
  g.day = 370;
  assert.equal(monthOf(g.day), 12);
  const all = timeline(g),
    t = triangle(all, 2, 12)!;
  const result = analyseFields(
    all,
    2,
    t.rows,
    new Set(
      t.rows.slice(0, 6).map((r) => fieldKey({ period: r.period, dev: 0 })),
    ),
    g.unlocked,
  )!;
  const [lead] = result.leads;
  const before = serializeGame(g);
  triangle(all, 2, 12);
  assert.equal(serializeGame(g), before);
  act(g, {
    kind: "study",
    focus: { ...blank(2), peril: lead.peril },
    metric: "frequency",
    from: result.from,
    to: result.to,
  });
  assert.equal(g.studies.length, 1);
  while (!g.studies[0].done) tick(g);
  const next = g.studies[0].result!;
  // The evidence sits on one object type, so the first study narrows the search.
  assert.equal(next.kind, "deeper");
  act(g, {
    kind: "study",
    focus: next.next!,
    metric: "frequency",
    from: result.from,
    to: result.to,
  });
  while (!g.studies[1].done) tick(g);
  const found = g.studies[1].result!;
  assert.equal(found.kind, "cause");
  assert.ok(found.measures.length > 0);
  assert.ok(found.measures.every((id) => g.unlocked.includes(id)));
});
