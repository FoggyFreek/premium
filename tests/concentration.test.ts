import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import {
  create,
  world,
  standard,
  defaults,
  type Action,
} from "../src/engine/model";
import { replay } from "../src/engine/replay";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { watchActivity } from "../src/engine/activity";
import { fileLoss, reportIncidents } from "../src/engine/claims";
import { hazardImpact } from "../src/engine/impact";
import { adjustBook } from "../src/engine/policies";
import { schedule } from "../src/engine/coverage";
import { partnerSettlements } from "../src/engine/partners";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { hazardPeril } from "../src/engine/localRisk";
import { incidents } from "../src/engine/concentration";
import { steady } from "../src/engine/republic";

test("one-off incidents strike existing policies once and group claims under the correct XL event", () => {
  const g = create(70, {
    ...defaults,
    cash: 3e7,
    complaints: 1e6, // Leave every reported incident in the queue for inspection.
    pileupChance: 0,
    spreeChance: 0,
    epidemicChance: 0,
  });
  act(g, { kind: "office", city: 1 });
  // Build national exposure before testing clustered claims in year two.
  g.y.premium = 1000000;
  for (const area of [0, 2, 3]) act(g, { kind: "branch", area, level: 1 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  world.lines.forEach((_, line) => {
    const value = standard(g.p, line);
    act(g, { kind: "product", line, value });
  });
  while (g.day < 60 && !g.ending) tick(g);
  for (const area of [0, 2, 3]) act(g, { kind: "branch", area, level: 2 });
  while (g.day < 365 && !g.ending) tick(g);
  Object.assign(g.p, { pileupChance: 1, spreeChance: 1, epidemicChance: 1 });
  act(g, { kind: "reinsurance", year: 1, choice: { xl: 3, stop: 0 } });
  const observed = new Set<string>();
  while (g.day < 730 && !g.ending) {
    tick(g);
    for (const e of g.active) {
      if (!e.incident || e.hazard === undefined) continue;
      if (e.end !== g.day + (e.kind === "epidemic" ? 30 : 7)) continue;
      const reported = g.queue.filter((q) => q.hazard === e.hazard);
      const pending = g.incidentReports
        .map((r) => r.claim)
        .filter((q) => q.hazard === e.hazard);
      const qs = [...reported, ...pending];
      assert.ok(reported.length && pending.length);
      assert.ok(!observed.has(e.kind));
      observed.add(e.kind);
      assert.ok(e.hazard < 0);
      assert.ok(g.cards.some((c) => c.hazard === e.hazard));
      assert.equal(reported.length, g.impact.current.hazards[e.hazard].claims);
      assert.equal(new Set(qs.map((q) => q.id)).size, qs.length);
      assert.ok(g.reinsurance.years[1].incurred.events[e.hazard] > 0);
      if (e.kind === "pileup") assert.ok(qs.length <= 40);
      if (e.kind === "epidemic") assert.ok(qs.length > 100);
      for (const q of qs) {
        assert.equal(q.incidentDay, g.day);
        assert.ok(q.day >= g.day && q.day < e.end);
        assert.equal(q.treatyYear, 1);
        assert.ok(e.sites?.includes(q.site!));
        assert.equal(q.peril, hazardPeril(e.kind, q.line));
        if (e.kind === "spree") assert.ok(g.agents[q.agent].urban);
      }
    }
  }
  assert.equal(observed.size, 3);
  assert.equal(g.incidentReports.length, 0);
  assert.ok(g.reinsurance.credit > 0);
});

function travelRun(
  seed: number,
  day: number,
  samples = defaults.samples,
  years = defaults.years,
) {
  const initial = { ...defaults, cash: 3e7, samples, years };
  const actions: Action[] = [
    { kind: "office", city: 0 },
    { kind: "staff", team: 0, delta: 1 },
    { kind: "staff", team: 1, delta: 2 },
    { kind: "product", line: 3, value: standard(initial, 3) },
  ];
  const logs = actions.map((action) => ({ day: 0, kind: "decision", action }));
  return replay({ seed, day, initial, logs }, { strict: true });
}

test("epidemic reports span 30 days and preserve Oreby's 23 cancellations", () => {
  const g = travelRun(356, 489);
  assert.equal(g.policies, 17724);
  g.p.complaints = 1e6; // Keep the company open for the full reporting window.
  const watch = watchActivity(g);
  const arrivals = [];
  let claims = 0;
  for (let day = 490; day <= 519; day++) {
    tick(g);
    assert.ok(g.active.some((e) => e.hazard === -6 && e.end === 520));
    const total = g.impact.current.hazards[-6].claims;
    assert.ok(total - claims >= 150 && total - claims <= 250);
    claims = total;
    const items = watch.take(Infinity).find((row) => row.site === 24)?.items;
    arrivals.push(items?.find((i) => i.kind === "claim")?.count ?? 0);
    assert.ok(g.queue.every((q) => q.day <= day));
    assert.ok(g.incidentReports.every((r) => r.claim.day > day));
  }
  assert.equal(
    arrivals.reduce((sum, n) => sum + n, 0),
    23,
  );
  const event = g.impact.current.hazards[-6];
  assert.equal(event.claims, 5983);
  assert.equal(event.gross, 6756883);
  const oreby = g.queue.filter((q) => q.hazard === -6 && q.site === 24);
  assert.ok(oreby.every((q) => q.incidentDay === 490));
  // Compare by claim ID, independent of reporting order.
  assert.deepEqual(
    oreby.sort((a, b) => a.id - b.id).map((q) => q.amount),
    [
      860, 663, 804, 310, 2228, 1198, 1344, 1325, 1775, 182, 38, 586, 646, 121,
      64, 584, 502, 83, 480, 382, 2, 1516, 104,
    ],
  );
});

test("December losses survive both save formats, keep their treaty and settle against the original event", () => {
  const g = travelRun(293, 365, 1500);
  g.p.complaints = 1e6;
  assert.ok(
    act(g, { kind: "reinsurance", year: 1, choice: { xl: 3, stop: 0 } }),
  );
  while (g.day < 730 && !g.ending) tick(g);
  const event = g.impact.current.hazards[-6];
  const pending = g.incidentReports.map((r) => r.claim);
  assert.ok(pending.length > 0);
  const total = event.gross + pending.reduce((n, q) => n + q.amount, 0);
  const count = event.claims + pending.length;
  const raw = serializeGame(g);
  for (const run of [
    g,
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
  ]) {
    for (let i = 0; i < 29; i++) tick(run);
    assert.equal(run.incidentReports.length, 0);
    const prior = run.impact.history[0].hazards[-6];
    assert.equal(prior.claims, count);
    assert.equal(prior.gross, total);
    assert.equal(run.impact.current.hazards[-6], undefined);
    const late = run.queue.filter((q) => q.hazard === -6 && q.day > 730);
    assert.ok(late.length);
    assert.equal(
      prior.settled + run.queue.filter((q) => q.hazard === -6).length,
      count,
    );
    assert.ok(late.every((q) => q.incidentDay === 730 && q.treatyYear === 1));
    const q = late[0];
    const before = prior.settled;
    assert.ok(act(run, { kind: "claim", id: q.id, choice: "Pay" }));
    assert.equal(prior.settled, before + 1);
    assert.equal(serializeGame(run), serializeGame(g));
  }
});

test("an early failure and the final campaign day recognise every incident loss", () => {
  const failed = travelRun(293, 730, 1500);
  assert.ok(failed.incidentReports.length);
  failed.solvencyReview = {
    initial: 90,
    checkA: 91,
    checkB: 182,
    day: 182,
    value: 105,
    outcome: "recovered",
  };
  failed.cash = 0;
  tick(failed);
  assert.equal(failed.ending, "Licence revoked");
  assert.equal(failed.incidentReports.length, 0);
  const final = travelRun(293, 730, 1500, 2);
  assert.equal(final.incidentReports.length, 0);
  assert.ok(final.ending);
  const a = failed.impact.history[0].hazards[-6],
    b = final.impact.current.hazards[-6];
  assert.equal(a.claims, b.claims);
  assert.equal(a.gross, b.gross);
});

test("delays preserve delegated and automatic draws and original terms after lapse", () => {
  for (const delegated of [true, false]) {
    const g = create(42, { ...defaults, samples: 500, sigma: 0 });
    g.day = 10;
    g.rng = 2;
    g.rd.done.instant = 1;
    const a = g.agents.find((a) => a.line === 2)!;
    a.count = 1;
    const x = {
      ...schedule(g.p, a.line),
      excess: 0,
      partner: delegated ? 5 : undefined,
      settles: delegated,
    };
    adjustBook(g, a, 1, g.day, x);
    g.impact.current.hazards[-2] = hazardImpact("Theft spree");
    const immediate = structuredClone(g);
    fileLoss(immediate, immediate.agents[a.id], 0, 0.2, 1, false, -2);
    fileLoss(g, a, 0, 0.2, 1, false, -2, 3);
    const expected = delegated
      ? immediate.partnerQueue[0]
      : immediate.recent[0];
    assert.ok(expected.amount > 0);
    assert.equal(g.rng, immediate.rng);
    assert.equal(g.y.claimCount, 0);
    assert.equal(g.y.reserveChange, 0);
    assert.equal(a.history, 0);
    const row = g.moduleRows[expected.allocation!.main];
    assert.equal(row.reports, 0);
    adjustBook(g, a, -1);
    a.count = 0;
    g.day += 3;
    reportIncidents(g);
    assert.equal(g.y.claimCount, 1);
    assert.equal(row.reports, 1);
    assert.equal(g.recentLosses[0].source, delegated ? 6 : 0);
    if (delegated) {
      assert.equal(g.y.reserveChange, expected.amount);
      assert.equal(g.partnerQueue[0].due, expected.due! + 3);
      g.day = g.partnerQueue[0].due!;
      partnerSettlements(g);
    } else assert.ok(g.recent[0].instant);
    assert.equal(g.recent[0].amount, expected.amount);
    assert.equal(g.recent[0].incidentDay, 10);
    assert.equal(g.recent[0].day, 13);
    assert.equal(g.y.reserveChange, 0);
    assert.equal(g.impact.current.hazards[-2].days, g.day - 13);
  }
});

test("controlled economies suppress clustered losses", () => {
  const g = create(121, {
    ...defaults,
    pileupChance: 1,
    spreeChance: 1,
    epidemicChance: 1,
  });
  const rep = steady(g.seed);
  for (g.day = 1; g.day <= 365; g.day++)
    assert.deepEqual(incidents(g, rep), []);
});
