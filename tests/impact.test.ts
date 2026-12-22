import test from "node:test";
import assert from "node:assert/strict";
import { create, standard, type Game } from "../src/engine/model";
import { act, issue, reput, settle } from "../src/engine/actions";
import { salesOutlook } from "../src/engine/underwriting";
import { tick } from "../src/engine/tick";
import { hazardImpact, preventionEstimate } from "../src/engine/impact";
import { perilProfile, perils } from "../src/engine/risk";

function company() {
  const g = create(736259);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  return g;
}
function claim(g: Game) {
  return {
    agent: 0,
    id: ++g.serial,
    line: g.agents[0].line,
    area: 0,
    day: g.day,
    amount: 500,
    shop: 0,
    fraud: "",
    score: 0,
    status: "Pending",
  };
}

test("high reputation needs upkeep, with full penalties and no fast credit for false flags", () => {
  const g = company();
  g.rep = 90;
  reput(g, 1);
  assert.equal(g.rep, 90.2);
  reput(g, -1);
  assert.equal(g.rep, 89.2);
  const before = g.rep;
  settle(g, claim(g), "Investigate");
  assert.equal(g.rep, before + g.p.falseLoss);
  assert.ok(g.agents[0].service < 0);
  assert.equal(g.impact.current.fast, 0);
  assert.equal(g.impact.current.falseFlags, 1);
  assert.ok(Math.abs(g.impact.current.claimRep - g.p.falseLoss) < 1e-8);
  while (g.day < 31) tick(g);
  assert.ok(g.impact.current.fading > 0);
});

test("prevention estimates follow insured perils and local shocks without changing the RNG", () => {
  const g = company(),
    a = g.agents.find((a) => a.line === 2)!;
  const x = { ...standard(g.p, 2), measures: ["bike-lock"] };
  const risk = perilProfile(x, 2, a.segment);
  const theft = perils[2].indexOf("Theft");
  const rng = g.rng;
  const event = hazardImpact("Theft wave");
  g.impact.current.hazards[0] = event;
  const local = risk.weights.map(() => 1);
  const hazards = risk.weights.map((_, k) => (k === theft ? 0 : undefined));
  preventionEstimate(g, a, x, risk, 1, 0, local, hazards);
  const first = g.impact.current.prevented;
  assert.ok(first > 0);
  assert.equal(first, event.prevented);
  risk.weights[theft] *= 3;
  local[theft] = 3;
  preventionEstimate(g, a, x, risk, 1, 0, local, hazards);
  assert.ok(
    Math.abs(g.impact.current.byMeasure["bike-lock"] - 4 * first) < 1e-7,
  );
  // Keep the 22% overnight exclusion on both sides. Only the lock gets credit.
  local[theft] = 1;
  x.measures.push("bike-unlocked");
  preventionEstimate(
    g,
    a,
    x,
    perilProfile(x, 2, a.segment),
    1,
    0,
    local,
    hazards,
  );
  assert.ok(
    Math.abs(g.impact.current.byMeasure["bike-lock"] - 4.78 * first) < 1e-7,
  );
  x.measures = ["bike-unlocked"];
  preventionEstimate(
    g,
    a,
    x,
    perilProfile(x, 2, a.segment),
    1,
    0,
    local,
    hazards,
  );
  assert.ok(Math.abs(g.impact.current.prevented - 4.78 * first) < 1e-7);
  assert.equal(g.rng, rng);
});

test("event payouts follow the originating quarter while reputation moves when settled", () => {
  const g = company();
  while (g.day < 92) tick(g);
  const q = { ...claim(g), hazard: 0 };
  const event = hazardImpact("Storm");
  event.claims = 1;
  event.gross = q.amount;
  g.impact.current.hazards[0] = event;
  tick(g);
  const closing = g.impact.history[0].closing;
  settle(g, q, "Pay");
  assert.equal(g.impact.history[0].closing, closing);
  assert.equal(g.impact.history[0].hazards[0].paid, q.amount);
  assert.equal(event.days, 1);
  assert.ok(event.rep > 0);
  assert.equal(g.impact.current.claimRep, event.rep);
});

test("the outlook separates measures, trust and individual service and respects the price ceiling", () => {
  const g = company();
  const x = standard(g.p, 2);
  g.products[2] = x;
  g.rep = 70;
  g.impact.current.claimRep = -4;
  for (const a of g.agents) a.service = -0.1;
  x.measures = ["bike-lock"];
  const rng = g.rng;
  const sales = salesOutlook(g);
  assert.ok(sales.measures < 0);
  assert.ok(sales.reputation > 0);
  assert.ok(sales.claimRep < 0);
  assert.ok(sales.service < 0);
  assert.equal(g.rng, rng);
  x.base *= 1.6;
  assert.equal(salesOutlook(g).policies, 0);
  assert.equal(salesOutlook(g).reputation, 0);
});

test("quarterly reviews reconcile real claims and only count direct issues for 90 days", () => {
  const g = company();
  g.products[0] = standard(g.p, 0);
  while (g.day < 92) tick(g);
  const { claimCount, claims } = g.y;
  const rep = g.rep;
  tick(g);
  const r = g.impact.history[0];
  assert.equal(r.quarter, 0);
  assert.equal(r.closing, rep);
  assert.equal(r.reported, claimCount);
  assert.equal(r.paid, claims);
  assert.ok(r.reported > 0);
  const first = r.issued;
  function bind(partner?: number) {
    const a = g.agents.find((a) => a.line === 0 && a.owner !== 0)!;
    issue(
      g,
      {
        id: ++g.desk.serial,
        agent: a.id,
        day: g.day,
        count: 5,
        premium: 100,
        terms: { ...standard(g.p, 0), partner },
        claims: 0,
        verified: false,
        reason: "",
        renewal: false,
        decision: "Pending",
      },
      g.day,
    );
  }
  bind(0);
  assert.equal(r.issued, first);
  bind();
  assert.equal(r.issued, first + 5);
  g.day = r.forecastStart + 90;
  bind();
  assert.equal(r.issued, first + 5);
});
