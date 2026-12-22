import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  defaults,
  market,
  marketBase,
  marketFrequency,
  standard,
} from "../src/engine/model";
import { HISTORY, republic, steady } from "../src/engine/republic";
import {
  batchSize,
  buyer,
  competition,
  opportunity,
} from "../src/engine/underwriting";
import { expectation, trackBook } from "../src/engine/analytics";
import { generateClaims } from "../src/engine/claims";
import { tick } from "../src/engine/tick";

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} vs ${expected}`);
}

test("rivals and forecasts price only completed years and leave player terms alone", () => {
  const seed = 71661;
  const rep = steady(seed);
  // Hold the underwriting cycle flat to isolate the published frequency.
  const flat = { ...defaults, cycle: 0 };
  const g = create(seed, flat);
  const terms = standard(g.p, 0);
  close(market(g, 0), terms.base);
  const before = opportunity(g, 0, terms);
  rep.national[HISTORY][0] = 1.4;
  close(marketFrequency(seed, 0, 0), 1);
  close(opportunity(g, 0, terms).frequency, before.frequency);
  g.period++;
  g.day = 366;
  const next = opportunity(g, 0, terms);
  close(next.frequency, before.frequency * 1.2);
  close(next.lossRatio!, before.lossRatio! * 1.2);
  close(marketBase(g.p, seed, 0, 1), terms.base * 1.13);
  close(marketBase(g.p, seed, 1, 1), g.p.rate1);
  rep.national[HISTORY - 1][0] = 1.4;
  rep.national[HISTORY - 2][0] = 1.4;
  close(marketBase(g.p, seed, 0, 1), terms.base * 1.18);
  close(market(create(seed, flat), 0), terms.base * 1.18);
  assert.equal(standard(g.p, 0).base, defaults.rate0);
});

test("province and line demand conditions drive acquisition without changing renewals", () => {
  const seed = 71662;
  const rep = steady(seed);
  const g = create(seed);
  const terms = standard(g.p, 0);
  const a = g.agents.find((a) => a.line === 0 && a.owns[0])!;
  const chance = () =>
    buyer(g, a, terms, competition(g, 0)).probability(terms.base);
  a.owner = -1;
  const initial = chance();
  assert.ok(initial > 0 && initial < 1);
  const demand = rep.economy[HISTORY][a.area].demand;
  demand[1] = 0.9;
  close(chance(), initial);
  demand[0] = 0.9;
  close(chance(), initial * 0.9);
  a.owner = 0;
  const renewal = chance();
  demand[0] = 1.1;
  close(chance(), renewal);
});

test("claims use live national pressure exactly once while the book keeps its issue basis", () => {
  const seed = 71663;
  const rep = steady(seed);
  const g = create(seed, { ...defaults, samples: 1000, reach: 500, sigma: 0 });
  rep.national[HISTORY][0] = 1.4;
  const x = { ...standard(g.p, 0), wait: false, excess: 0 };
  g.trends = [];
  let forecast = 0;
  for (const a of g.agents) {
    if (a.line !== 0) continue;
    g.contracts[a.id] = x;
    g.book.push(a.id);
    a.count = batchSize(g.p);
    a.renewed = 1;
    trackBook(g, a, a.count, x);
    forecast +=
      a.count * expectation(g.p, a, x).claims.reduce((s, v) => s + v, 0);
  }
  for (g.day = 1; g.day <= 365; g.day++) generateClaims(g);
  assert.ok(Math.abs(g.y.claimCount / forecast - 1.4) < 0.09);
  g.period++;
  const first = g.agents[g.book[0]];
  const initial = g.cube.expClaims[0][first.area];
  trackBook(g, first, -first.count, x);
  const expected = expectation(g.p, first, x).claims.reduce((s, v) => s + v, 0);
  close(initial - g.cube.expClaims[0][first.area], first.count * expected);
});

test("era news reveals only public transitions on the first day of a year", () => {
  const g = create(71664);
  const rep = republic(g.seed);
  const era = rep.eras[0];
  rep.eras = [
    { ...era, name: "Current era", publicAt: HISTORY, end: HISTORY + 2 },
    { ...era, name: "Previous era", publicAt: HISTORY - 2, end: HISTORY },
    { ...era, name: "Future era", publicAt: HISTORY + 1, end: HISTORY + 4 },
  ];
  g.office = 0;
  tick(g);
  tick(g);
  const count = (name: string) =>
    g.newsArchive.filter((n) => n.headline.includes(name)).length;
  assert.equal(count("Current era"), 1);
  assert.equal(count("Previous era"), 1);
  assert.equal(count("Future era"), 0);
});
