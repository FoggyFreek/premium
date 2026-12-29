import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import { M, monthOf, newMonth, OWN } from "../src/engine/analytics";
import {
  costCycle,
  costWatch,
  ordinaryPressure,
  reviewCredit,
} from "../src/engine/bookRisk";
import { localPerils } from "../src/engine/claims";
import {
  create,
  defaults,
  required,
  standard,
  world,
} from "../src/engine/model";
import {
  advanceDeal,
  counterPartner,
  reviewSavings,
} from "../src/engine/partnerDeals";
import { partnerCostFactor } from "../src/engine/hr";
import { adjustBook } from "../src/engine/policies";
import { bind, notifyClaim, quoteTreaty } from "../src/engine/reinsurance";
import { republic } from "../src/engine/republic";
import { advanceStudies } from "../src/engine/studies";
import { disrupt, ARCHITECTURE, POLICY, helpCost } from "../src/engine/systems";
import { validAction } from "../src/engine/validAction";
import { repairFactor } from "../src/engine/weatherExposure";
import { weatherStress, reserveStress } from "../src/engine/weatherStress";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { serializeGame, deserializeGame } from "../src/stores/save";
import LZ from "lz-string";

function company() {
  const g = create(501, { ...defaults, years: 15, cash: 3e7 });
  act(g, { kind: "office", city: 0 });
  for (const team of [1, 3]) act(g, { kind: "staff", team, delta: 1 });
  return g;
}

test("strict replay and both save encodings agree through the first mature-book review", () => {
  const initial = {
    ...defaults,
    years: 7,
    cash: 1e8,
    samples: 500,
    turnover: 0,
  };
  const run: Playtest = { seed: 501, initial, day: 0, logs: [] };
  const g = create(run.seed, initial);
  const decide = (action: Parameters<typeof act>[1]) => {
    assert.ok(act(g, action));
    run.logs.push({ day: g.day, kind: "decision", action });
  };
  decide({ kind: "office", city: 0 });
  for (const team of [0, 1, 3]) decide({ kind: "staff", team, delta: 1 });
  for (const line of [0, 5])
    decide({ kind: "product", line, value: standard(g.p, line) });
  decide({ kind: "rule", key: "outageHelp", value: 1 });
  while (!g.ending && g.day < 2150 && !costWatch(g).some((w) => w.claims >= 5))
    tick(g);
  const signal = costWatch(g).find((w) => w.claims >= 5);
  assert.ok(signal);
  decide(signal.order);
  const stored = serializeGame(g);
  run.day = g.studies[0].due + 10;
  const repeated = replay(run, { strict: true });
  assert.ok(repeated.studies[0].done);
  const expected = JSON.parse(serializeGame(repeated));
  for (const copy of [
    g,
    deserializeGame(stored),
    deserializeGame("lz:" + LZ.compressToUTF16(stored)),
  ]) {
    while (!copy.ending && copy.day < run.day) tick(copy);
    assert.deepEqual(JSON.parse(serializeGame(copy)), expected);
  }
});

test("a cost cycle rotates without rerolling and a recent severity study limits only the increase", () => {
  const g = company(),
    line = 0;
  g.day = 1095;
  assert.equal(costCycle(g, line), undefined);
  while (!costCycle(g, line)) g.day++;
  const start = g.day;
  g.day += 365;
  const peak = costCycle(g, line)!;
  assert.equal(peak.extra, 0.6);
  g.lines[line].active = 100;
  g.month = newMonth(monthOf(g.day));
  const rows = g.month.l[line]!;
  rows[M.exposure][0] = 80;
  rows[M.claims][0] = 10;
  rows[M.claimed][0] = 10000;
  rows[M.expClaims][0] = 10;
  rows[M.expCost][0] = 10000;
  const before = JSON.stringify(g);
  const [w] = costWatch(g);
  assert.equal(JSON.stringify(g), before);
  assert.equal(w.claims, 10);
  assert.equal(ordinaryPressure(g, line)?.factor, 1.6);
  assert.ok(validAction(w.order));
  assert.ok(act(g, w.order));
  g.day = g.studies[0].due;
  advanceStudies(g);
  assert.equal(ordinaryPressure(g, line)?.factor, 1.18);
  assert.equal(costWatch(g)[0].until, g.day + 365);
  g.teams[1].count = 0;
  assert.equal(ordinaryPressure(g, line)?.factor, 1.6);
  g.day = start + 729;
  assert.ok(costCycle(g, line)!.extra < 0.01);
  g.day++;
  assert.equal(ordinaryPressure(g, line), undefined);
  g.day = start + 1095;
  assert.notEqual(costCycle(g, line)?.peril, peak.peril);
  assert.equal(costWatch(g).length, 0);
});

test("a signed book's recent review helps delegated claims and supports a renewal counterbid", () => {
  const g = company(),
    o = g.offers[0];
  g.day = 1096;
  while (!costCycle(g, o.line)) g.day++;
  g.day += 365;
  o.signed = g.day - 365;
  o.state = "signed";
  o.deal.year = { earned: 100000, claimed: 65000, commission: 8000 };
  advanceDeal(g, 0);
  g.cube.annual[o.line][OWN + 1] = 100000;
  const fees = o.deal.renewal!.fees.distribution;
  const before = JSON.stringify(g);
  const preview = reviewSavings(g, 0);
  assert.ok(preview.low > 0 && preview.high > preview.low);
  assert.equal(JSON.stringify(g), before);
  assert.equal(ordinaryPressure(g, o.line, 0, true)?.factor, 1.6);
  const other = structuredClone(g);
  o.reviews.push({
    day: g.day,
    plan: "standard",
    from: 0,
    through: 11,
    grade: "D",
    loss: 65,
    costs: 40,
    combined: 105,
    result: -5000,
  });
  assert.equal(ordinaryPressure(g, o.line, 0, true)?.factor, 1.18);
  assert.equal(ordinaryPressure(g, o.line, 1, true)?.factor, 1.6);
  assert.equal(reviewCredit(g, 0), 10);
  for (const game of [other, g])
    assert.ok(counterPartner(game, 0, { distribution: 10 }));
  assert.equal(o.deal.response, "accepted");
  assert.ok(
    Math.abs(
      preview.high -
        (fees - o.deal.renewal!.fees.distribution) *
          100000 *
          partnerCostFactor(g),
    ) < 0.01,
  );
  assert.ok(other.offers[0].deal.happiness < o.deal.happiness);
  o.reviews[0].day -= 365;
  assert.equal(reviewCredit(g, 0), 0);
  assert.equal(ordinaryPressure(g, o.line, 0, true)?.factor, 1.6);
});

test("concentrated weather loss responds to geography and the selected cover without changing the book", () => {
  const g = company(),
    rep = republic(g.seed);
  g.day = 5 * 365;
  g.period = 5;
  for (const a of g.agents.filter((a) => a.line === 5).slice(0, 100)) {
    a.count = 1000;
    a.premium = 350;
    g.book.push(a.id);
    adjustBook(g, a, 1, g.day, standard(g.p, 5));
  }
  const a = g.agents[g.book[0]];
  const old = g.cube.active[5][a.area];
  g.cube.active[5][a.area] = 0;
  g.cube.active[0][a.area] = 100000;
  assert.equal(repairFactor(g, "storm", a.area, 2.5), 1);
  g.active.push({
    kind: "storm",
    sites: [a.site],
    area: a.area,
    hazard: 1,
    power: 2.5,
    end: g.day + 5,
  });
  const light = localPerils(g, rep, a);
  g.cube.active[5][a.area] = world.cities[a.area].share * g.p.population * 0.03;
  const heavy = localPerils(g, rep, a);
  assert.deepEqual(light.risk.weights, heavy.risk.weights);
  assert.ok(
    Math.max(...heavy.damage.filter(Boolean)) >
      Math.max(...light.damage.filter(Boolean)),
  );
  assert.equal(repairFactor(g, "storm", a.area, 1), 1);
  assert.equal(repairFactor(g, "storm", a.area, 2.5, 1095), 1);
  g.cube.active[5][a.area] = old;
  g.cube.active[0][a.area] = 0;
  const before = JSON.stringify(g);
  const event = weatherStress(g)!;
  assert.ok(event.gross > 0 && event.year < 2025 + g.period);
  const choice = { xl: 3, stop: 85 };
  const gross = g.annual * 1.35;
  const projection = reserveStress(g, gross, quoteTreaty(g.annual, choice));
  assert.ok(projection.covered > projection.bare);
  assert.equal(JSON.stringify(g), before);
  g.reinsurance.next = choice;
  bind(g);
  notifyClaim(
    g,
    { amount: gross, hazard: 1 } as Parameters<typeof notifyClaim>[1],
    g.period,
  );
  assert.equal(g.reinsurance.credit, projection.xl + projection.stop);
});

test("standing outage help is opt-in, respects reserve cash and never bills twice", () => {
  const g = company();
  for (const value of [-1, 0.5, 3]) {
    const rule = { kind: "rule", key: "outageHelp", value } as const;
    assert.ok(!validAction(rule) && !act(g, rule));
  }
  assert.ok(act(g, { kind: "rule", key: "outageHelp", value: 1 }));
  disrupt(g, POLICY, "intake");
  assert.equal(g.rd.systems[POLICY].outage?.helped, false);
  disrupt(g, ARCHITECTURE, "breach");
  assert.equal(g.rd.systems[ARCHITECTURE].outage?.helped, true);
  assert.equal(g.y.items.specialists, helpCost(g));
  assert.ok(!act(g, { kind: "hotfix", system: ARCHITECTURE }));
  assert.ok(act(g, { kind: "rule", key: "outageHelp", value: 2 }));
  const low = company();
  assert.ok(act(low, { kind: "rule", key: "outageHelp", value: 2 }));
  low.cash = required(low) + helpCost(low) - 1;
  disrupt(low, POLICY, "intake");
  assert.equal(low.rd.systems[POLICY].outage?.helped, false);
  assert.equal(low.y.items.specialists ?? 0, 0);
});
