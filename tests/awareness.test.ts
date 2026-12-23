import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AwarenessReport } from "../src/features/map/AwarenessReport";
import { act } from "../src/engine/actions";
import { campaignCosts, timeline } from "../src/engine/analytics";
import { awarenessReport, countryStatistics } from "../src/engine/awareness";
import { initiatives, publicCampaign } from "../src/engine/initiatives";
import { create, defaults, standard, type Game } from "../src/engine/model";
import {
  defaultPlan,
  protection,
  quotePlan,
  type Plan,
} from "../src/engine/prevention";
import {
  familyIndex,
  HISTORY,
  nationalRate,
  provinceRate,
  republic,
  unitsFor,
} from "../src/engine/republic";
import { tick } from "../src/engine/tick";
import { opportunity } from "../src/engine/underwriting";

function open() {
  const g = create(23, { ...defaults, cash: 100000000, products: 0 });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  return g;
}
function advance(g: Game, days: number) {
  const end = g.day + days;
  for (let d = 0; d < days; d++) tick(g);
  assert.equal(g.day, end);
}
function advertise(g: Game, key: string, extra: Partial<Plan> = {}) {
  const plan = { ...defaultPlan(g, key), ...extra };
  assert.equal(quotePlan(g, plan).error, "");
  act(g, { kind: "prevent", plan });
  return g.prevention.at(-1)!;
}
function close(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-7, a + " != " + b);
}
const t = HISTORY,
  collision = familyIndex.collision;

test("only awareness can launch without a book, and all public ads have a real audience and cost", () => {
  const g = open();
  for (const x of initiatives) {
    const q = quotePlan(g, { ...defaultPlan(g, x.id), cap: 100000 });
    if (!publicCampaign(x)) {
      assert.match(q.error, /No eligible policies/);
      continue;
    }
    assert.equal(q.error, "", x.id);
    assert.equal(q.policies, 0);
    assert.equal(q.saved, 0);
    assert.ok(q.count > 0 && q.daily > 0 && q.peak > 0);
    close(
      Object.values(q.allocation).reduce((a, b) => a + b, 0),
      q.count,
    );
  }
  const plan = defaultPlan(g, "road");
  assert.equal(quotePlan(g, plan).count, defaults.population);
  assert.ok(
    quotePlan(g, { ...plan, area: 0 }).total < quotePlan(g, plan).total,
  );
  assert.ok(
    quotePlan(g, { ...plan, segment: 1 }).total < quotePlan(g, plan).total,
  );
});

test("pre-launch ads follow residents through acquisition and change both rivals' review", () => {
  const g = open(),
    control = open();
  const run = advertise(g, "road", { source: 0 });
  advance(g, 56);
  const expected = 1 - 0.08 * run.peak;
  for (const area of [0, 1, 2, 3]) {
    for (const owner of [-1, 1, 2]) {
      const a = g.agents.find(
        (a) =>
          a.line === 0 && a.owns[0] && a.area === area && a.owner === owner,
      )!;
      close(protection(g, a, 0, false).freq, expected);
      assert.equal(protection(g, a, 2, false).freq, 1);
    }
  }
  assert.equal(run.saved, 0);
  close(
    timeline(g).reduce((n, m) => n + campaignCosts(m, { product: [0] }), 0),
    run.spent,
  );
  close(quotePlan(g, defaultPlan(g, "road")).fatigue, 0.25);
  advance(control, 56);
  const draft = standard(g.p, 0);
  const forecast = opportunity(g, 0, draft),
    without = opportunity(control, 0, draft);
  assert.ok(forecast.frequency < without.frequency);
  assert.ok(forecast.lossRatio! < without.lossRatio!);
  assert.ok(forecast.frequency > without.frequency * expected);
  for (const game of [g, control]) {
    act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
    advance(game, 34);
  }
  const buyer = g.agents[g.book[0]];
  assert.ok(buyer.joined > run.end);
  close(protection(g, buyer, 0, false).freq, 1 - 0.08 * run.strength);
  assert.ok(run.saved > 0);
  for (const j of [0, 1]) {
    assert.ok(g.rivals[j][0] < control.rivals[j][0]);
    assert.ok(g.rivalRatios[j] < control.rivalRatios[j]);
    assert.deepEqual(g.rivals[j].slice(1), control.rivals[j].slice(1));
  }
});

test("overlapping home ads affect only relevant lines and leave player-only measures private", () => {
  const g = open();
  const home = advertise(g, "household"),
    weather = advertise(g, "weather");
  advance(g, 56);
  const rows = awarenessReport(g, t);
  assert.deepEqual([...new Set(rows.map((r) => r.line))].sort(), [0, 4, 5, 6, 7]);
  assert.deepEqual(rows.filter(r => r.line === 0).map(r => r.peril), [1]);
  const a = g.agents.find((a) => a.line === 5 && a.owner === 1)!;
  const effect = protection(g, a, 0, false);
  close(effect.freq, 1 - 0.04 * home.strength);
  close(effect.sev, 1 - 0.1 * weather.strength);
  const buyer = g.agents.find((a) => a.line === 0 && a.owner === 2)!;
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  advance(g, 90);
  advertise(g, "driver");
  advance(g, 56);
  const rival =
    buyer.owner > 0
      ? buyer
      : g.agents.find((a) => a.line === 0 && a.owner === 2)!;
  assert.equal(protection(g, rival, 0, false).freq, 1);
  assert.equal(
    awarenessReport(g, t).some((r) => r.line === 0 && r.peril === 0),
    false,
  );
});

test("targeted public campaigns reduce only their own published statistic in the chosen province", () => {
  const keys = ["thaw", "hailAlert", "litParking", "paths", "move", "travelBrief", "reroute"];
  for (const key of keys) {
    const g = open(), base = republic(g.seed);
    const stat = initiatives.find(x => x.id === key)!.statistic!;
    const f = familyIndex[stat];
    assert.ok(initiatives.some(x => x.statistic === stat && x.type !== 0));
    advertise(g, key, { area: 1 });
    advance(g, 365);
    const rep = countryStatistics(g);
    assert.ok(provinceRate(rep, f, 1, t) < provinceRate(base, f, 1, t), key);
    assert.equal(provinceRate(rep, f, 0, t), provinceRate(base, f, 0, t));
    for (const [i, counts] of rep.counts.entries())
      if (i !== f) assert.equal(counts, base.counts[i], key);
  }
});

test("provincial ads publish local and national totals once, without changing another game or earlier records", () => {
  const g = open(),
    control = open(),
    base = republic(g.seed);
  advertise(g, "road", { area: 1, segment: 0 });
  advance(g, 50);
  for (const [area, segment] of [
    [0, 0],
    [1, 1],
    [1, 0],
  ]) {
    const a = g.agents.find(
      (a) => a.area === area && a.line === 0 && a.segment === segment,
    )!;
    assert.equal(
      protection(g, a, 0, false).freq < 1,
      area === 1 && segment === 0,
    );
  }
  assert.equal(countryStatistics(g), base);
  assert.deepEqual(awarenessReport(g, t, 0), []);
  const report = (year: number) =>
    renderToStaticMarkup(
      createElement(AwarenessReport, {
        g,
        rep: countryStatistics(g),
        t: year,
      }),
    );
  assert.match(report(t - 1), /2025 YTD/);
  assert.doesNotMatch(report(t - 1), /fewer cases/);
  const restored = JSON.parse(JSON.stringify(g)) as Game;
  advance(restored, 315);
  advance(g, 315);
  assert.deepEqual(g.awareness, restored.awareness);
  const rep = countryStatistics(g);
  assert.match(report(t), /fewer cases/);
  assert.match(report(t), /without ads/);
  assert.equal(countryStatistics(control), base);
  assert.ok(nationalRate(rep, collision, t) < nationalRate(base, collision, t));
  assert.equal(
    nationalRate(rep, collision, t),
    nationalRate(countryStatistics(restored), collision, t),
  );
  for (const area of [0, 1, 2, 3]) {
    const delta =
      provinceRate(base, collision, area, t) -
      provinceRate(rep, collision, area, t);
    assert.equal(delta > 0, area === 1);
  }
  for (const s of rep.sites) {
    const n = rep.counts[collision][s.id][t];
    assert.ok(Number.isInteger(n) && n >= 0);
    close(
      rep.rates[collision][s.id][t],
      (1000 * n) / unitsFor(rep, collision, s.id, t),
    );
    for (const k of [t - 1, t + 1])
      assert.equal(
        rep.counts[collision][s.id][k],
        base.counts[collision][s.id][k],
      );
  }
  assert.equal(rep.counts[familyIndex.theft], base.counts[familyIndex.theft]);
  advance(g, 365);
  assert.equal(
    nationalRate(countryStatistics(g), collision, t),
    nationalRate(rep, collision, t),
  );
  assert.deepEqual(awarenessReport(g, t + 1), []);
});

test("severity-only ads reduce damage, carry across New Year and never erase floods", () => {
  const g = open();
  advance(g, 340);
  const run = advertise(g, "tap");
  advance(g, 10);
  act(g, { kind: "stopPrevention", id: run.id });
  const spend = run.spent;
  advance(g, 30);
  assert.equal(run.spent, spend);
  for (const year of [t, t + 1]) {
    const [row] = awarenessReport(g, year);
    assert.equal(row.frequency, 0);
    assert.ok(row.severity > 0);
  }
  assert.equal(
    countryStatistics(g).counts[familyIndex.flood],
    republic(g.seed).counts[familyIndex.flood],
  );
  const resident = g.agents.find((a) => a.line === 5)!;
  assert.ok(protection(g, resident, 0, false).sev < 1);
  assert.equal(protection(g, resident, 1, false).sev, 1);
});
