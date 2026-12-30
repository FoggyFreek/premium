import test from "node:test";
import assert from "node:assert/strict";
import { create, world, standard, defaults } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import {
  M,
  ALL,
  PORTFOLIOS,
  timeline,
  vectors,
  total,
  period,
  lineTotal,
  costs,
  alerts,
  blank,
  monthOf,
  studyLength,
  test as check,
  impact,
  scorecard,
  type Dim,
} from "../src/engine/analytics";
import {
  perilProfile,
  measureById,
  excluded,
  segments,
  createTrends,
  describeTrend,
  earlySignals,
  trendTemplates,
  type Trend,
} from "../src/engine/risk";
import { lineResults } from "../src/engine/performance";
import { partnerResults } from "../src/engine/partners";
import { partnerPolicies } from "../src/engine/analytics";
import { skill } from "../src/engine/model";
import { steady } from "../src/engine/republic";

const close = (a: number, b: number, eps = 1e-3) =>
  assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + " ≠ " + b);
function start(seed = 211, params = defaults) {
  const g = create(seed, params);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  act(g, { kind: "staff", team: 1, delta: 4 });
  return g;
}
const advance = (g: ReturnType<typeof create>, n: number) => {
  for (let i = 0; i < n; i++) tick(g);
};

test("monthly cube reconciles with the ledgers; partner books sit inside their line", () => {
  // Keep a competitively priced partner book active past the first year.
  const g = start(2);
  g.offers[0].arrives = 1;
  advance(g, 1);
  act(g, { kind: "accept", id: 0, services: { accept: true, claims: true } });
  advance(g, 420);
  const months = timeline(g);
  assert.equal(months.length, 14);
  const lines = lineResults(g),
    history = lineResults(g, g.lineHistory[0]);
  world.lines.forEach((_, l) => {
    const v = period(months, (m) => lineTotal(m, l));
    close(v[M.earned], lines[l].earned + history[l].earned, 1e-2);
    close(v[M.claims], lines[l].claims + history[l].claims);
    close(v[M.claimed], lines[l].claimed + history[l].claimed, 1e-2);
    assert.equal(v[M.active], lines[l].active);
  });
  const all = period(months, (m) => total(m, ALL));
  assert.equal(all[M.active], g.policies);
  // The partner's book is a cell of its line, tagged on every policy and claim.
  const line = world.partners[0].line,
    tagged = g.book.filter((id) => g.contracts[id].partner === 0);
  assert.ok(tagged.length > 0);
  assert.equal(
    partnerPolicies(g, 0),
    tagged.reduce((s, id) => s + g.agents[id].count, 0),
  );
  assert.ok(tagged.every((id) => g.agents[id].line === line));
  const book = period(months, (m) => total(m, PORTFOLIOS)),
    lineAll = period(months, (m) => lineTotal(m, line));
  assert.ok(book[M.claims] > 0 && book[M.claims] < lineAll[M.claims]);
  const split = period(months, (m) =>
    vectors(m, line, "partner").reduce((s, v) => s.map((x, i) => x + v[i])),
  );
  close(split[M.claims], lineAll[M.claims]);
  const partner = partnerResults(g)[0],
    archived = partnerResults(g, 1)[0];
  close(book[M.claims], partner.claims + archived.claims);
  // Delegated claims never reach your queue; the partner settles them.
  assert.ok(!g.queue.some((q) => q.partner === 0));
  assert.ok(g.recent.some((q) => q.partner === 0) || g.partnerQueue.length > 0);
  assert.ok(g.delegated[0] > 0 && g.delegated[1] > 0);
  // Commission is charged to the partner's book.
  assert.ok(partner.commission > 0 && partner.costs > partner.commission);
  close(
    months.reduce((s, m) => s + m.c, 0),
    g.y.costs + g.lineHistory[0].costs,
    1e-2,
  );
  // Allocated costs add back to the company total.
  for (const m of months) {
    const parts = world.lines.reduce((s, _, l) => s + costs(m, l), 0);
    if (total(m, ALL)[M.earned] > 0) close(parts, m.c, 1e-6);
  }
  const card = scorecard(months, 0);
  assert.ok(card.rows.some((r) => r.partner === 0));
  close(card.total.v[M.claims], all[M.claims]);
});

test("every dimension partitions a line", () => {
  const g = start(5);
  advance(g, 200);
  const m = timeline(g).at(-2)!;
  for (const line of [0, 2, 6]) {
    const t = lineTotal(m, line);
    for (const dim of ["province", "channel", "age", "object", "partner"] as Dim[]) {
      const parts = vectors(m, line, dim).reduce(
        (s, v) => s.map((x, i) => x + v[i]),
        [0, 0, 0, 0, 0, 0, 0],
      );
      // Closed months store each cell in whole euros.
      parts.forEach((x, i) => assert.ok(Math.abs(x - t[i]) <= 4, dim + i));
    }
    const perils = vectors(m, line, "peril");
    close(
      perils.reduce((s, v) => s + v[M.claims], 0),
      t[M.claims],
    );
  }
});

test("locks, trackers and exclusions cut the targeted peril only", () => {
  const ebike = segments[2].indexOf("E-bike"),
    city = segments[2].indexOf("City bike"),
    speed = segments[2].indexOf("Speed pedelec");
  const base = perilProfile(null, 2, ebike);
  const locked = perilProfile({ measures: ["bike-lock"] }, 2, ebike);
  assert.ok(locked.weights[0] < base.weights[0]);
  assert.equal(locked.weights[1], base.weights[1]);
  const tracked = perilProfile({ measures: ["bike-tracker"] }, 2, ebike);
  assert.ok(tracked.sev[0] < base.sev[0]);
  assert.deepEqual(
    perilProfile({ measures: ["bike-tracker"] }, 2, city),
    perilProfile(null, 2, city),
  );
  const bike = create(211).agents.find((a) => a.line === 2)!;
  assert.ok(
    excluded({ measures: ["bike-speed"] }, { ...bike, segment: speed }),
  );
  assert.ok(
    !excluded({ measures: ["bike-speed"] }, { ...bike, segment: ebike }),
  );
  const wave = theftWave(0, 180),
    trends = [wave];
  assert.equal(segments[wave.line][wave.segment], "E-bike");
  const later = perilProfile(null, 2, ebike, trends, wave.start + wave.ramp);
  assert.ok(later.weights[0] > 1.5 * base.weights[0]);
});

test("analysts trace an e-bike theft wave to its root cause, which unlocks the lock requirement", () => {
  // Extra capital keeps this heavy theft wave from ending the game before renewals.
  const p = { ...defaults, turnover: 0, trendFirst: 120, trendRamp: 60, trendStrength: 1.5, cash: 3 * defaults.cash };
  // A steady republic: no regional drift or hazards, so the trend is the only excess.
  steady(77);
  const g = create(77, p);
  g.trends = [theftWave(200, 60, 3.7)];
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  act(g, { kind: "product", line: 2, value: standard(g.p, 2) });
  act(g, { kind: "staff", team: 1, delta: 2 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  // Hold the original sample at 15 policies to isolate the theft wave.
  g.p.specialistReach = 0;
  g.p.reach = 15;
  // The claims data mart opens studies below product level; keep systems out of the way.
  g.rd.done.mart = 0;
  g.p.rdIncident = -1;
  advance(g, 700);
  // Measures stay locked until a study finds their cause.
  act(g, { kind: "product", line: 2, value: { ...g.products[2]!, measures: ["bike-lock"], proof: true } });
  assert.deepEqual(g.products[2]!.measures, []);
  assert.equal(g.products[2]!.proof, false);
  assert.ok(alerts(g).some((a) => a.line === 2 && a.metric === "frequency"), "bike frequency alert");
  let focus = blank(2),
    finding;
  for (let step = 0; step < 4; step++) {
    const to = monthOf(g.day),
      cash = g.cash;
    act(g, { kind: "study", focus, metric: "frequency", from: to - 5, to });
    assert.equal(g.studies.length, step + 1);
    close(cash - g.cash, g.p.studyFee);
    advance(g, studyLength(g.p, skill(g, 3)) + 1);
    finding = g.studies.at(-1)!.result!;
    if (finding.kind !== "deeper") break;
    focus = finding.next!;
  }
  assert.equal(finding!.kind, "cause");
  assert.equal(segments[2][focus.segment], "E-bike");
  assert.equal(focus.peril, 0);
  assert.deepEqual(finding!.measures, ["bike-lock"]);
  assert.ok(g.unlocked.includes("bike-frame") && !g.unlocked.includes("bike-tracker"));
  assert.ok(!g.unlocked.includes("proof-2"), "a targeted cause does not unlock line-wide terms");
  assert.equal(g.insights, 2);
  const { from, to } = g.studies.at(-1)!;
  assert.ok(act(g, { kind: "study", focus, metric: "frequency", from, to, topic: "bike-tracker" }));
  advance(g, studyLength(g.p, skill(g, 3)) + 1);
  assert.deepEqual(g.studies.at(-1)!.result!.measures, ["bike-tracker"]);
  assert.equal(g.insights, 3);
  const estimate = impact(timeline(g), measureById.get("bike-lock")!);
  assert.ok(estimate.saved > 0 && estimate.cost === 0);
  const fees = g.fees;
  act(g, {
    kind: "product",
    line: 2,
    value: { ...g.products[2]!, measures: ["bike-lock", "bike-tracker"] },
  });
  assert.equal(g.measureLog.length, 2);
  advance(g, 365);
  assert.ok(g.fees > fees, "tracker subsidies are a running cost");
  const renewed = g.book.filter(
    (id) => g.contracts[id].measures?.includes("bike-lock"),
  );
  assert.ok(renewed.length > g.book.length * 0.8);
});

// Trends vary by seed, so these tests bring their own e-bike theft wave.
function theftWave(start: number, ramp: number, factor = 2.8): Trend {
  return { ...describeTrend(0), start, ramp, factor, announced: false };
}

test("the first trend can be any of the ten, and other trends never repeat it", () => {
  const first = new Map<number, number>();
  for (let i = 0; i < 1000; i++) {
    const trends = createTrends((7001 + Math.imul(i, 0x9e3779b1)) >>> 0, defaults);
    const [t] = trends;
    first.set(t.template, (first.get(t.template) ?? 0) + 1);
    assert.ok(t.start >= 240 && t.start <= 420);
    assert.ok(trends.length >= 3 && trends.length <= 5);
    assert.equal(new Set(trends.map((x) => x.template)).size, trends.length);
  }
  assert.equal(first.size, trendTemplates.length);
  for (const [template, n] of first) assert.ok(n > 60 && n < 140, template + ": " + n);
});

test("the archive hints at the first trend with two rises in a row among settled reports", () => {
  const places = new Set<number>();
  for (let i = 0; i < 300; i++) {
    const seed = (7001 + Math.imul(i, 0x9e3779b1)) >>> 0;
    const trends = createTrends(seed, defaults);
    const before = JSON.stringify(trends);
    const signals = earlySignals({ seed, trends });
    assert.deepEqual(signals, earlySignals({ seed, trends }));
    assert.equal(JSON.stringify(trends), before);
    assert.equal(signals.length, 3);
    const rising = signals.filter((s) => s.changes.every((n) => n > 0));
    assert.deepEqual(rising.map((s) => s.template), [trends[0].template]);
    // A false lead never turns into a trend later in the game.
    for (const s of signals)
      if (s !== rising[0]) assert.ok(!trends.some((t) => t.template === s.template));
    places.add(signals.indexOf(rising[0]));
  }
  assert.equal(places.size, 3);
  assert.deepEqual(earlySignals({ seed: 1, trends: [] }), []);
});

test("claims without trends match the pricing basis, so studies find nothing structural", () => {
  // Pool independent books so a single unusual travel year doesn't decide calibration.
  function calm(seed: number) {
    steady(seed);
    const g = start(seed, { ...defaults, turnover: 0, conflict: 0 });
    g.trends = [];
    act(g, { kind: "staff", team: 3, delta: 1 });
    advance(g, 540);
    return g;
  }
  const g = calm(13);
  const months = [g, calm(14), calm(15), calm(16)].flatMap(book => timeline(book).slice(-12));
  for (let l = 0; l < world.lines.length; l++) {
    const v = period(months, (m) => lineTotal(m, l));
    const t = check(v, "frequency")!;
    // Small books are noisy: only a significant gap would be structural.
    assert.ok(
      !t.significant || (t.ratio > 0.8 && t.ratio < 1.25),
      world.lines[l] + " frequency " + t.ratio.toFixed(2),
    );
  }
  const to = monthOf(g.day);
  act(g, { kind: "study", focus: blank(0), metric: "frequency", from: to - 11, to });
  advance(g, studyLength(g.p, skill(g, 3)) + 1);
  assert.equal(g.studies[0].result!.kind, "noise");
  assert.deepEqual(g.unlocked, []);
});

test("excluding speed pedelecs removes them at renewal", () => {
  const g = start(31);
  advance(g, 120);
  g.unlocked.push("bike-speed");
  act(g, {
    kind: "product",
    line: 2,
    value: { ...g.products[2]!, measures: ["bike-speed"] },
  });
  advance(g, 366);
  const speed = segments[2].indexOf("Speed pedelec");
  assert.ok(
    !g.book.some(
      (id) => g.agents[id].line === 2 && g.agents[id].segment === speed,
    ),
  );
  assert.ok(timeline(g).some((m) => (m.l[2]?.[M.lapsed][11 + speed] ?? 0) > 0));
});
