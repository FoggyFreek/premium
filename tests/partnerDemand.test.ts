import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import { economicYear } from "../src/engine/economy";
import {
  create,
  defaults,
  market,
  marketDemand,
  quote,
  world,
  type Game,
} from "../src/engine/model";
import {
  agreementTerms,
  directReach,
  fits,
  partnerBook,
  partnerOutlook,
  partnerPrice,
  partnerRenewal,
  salesChance,
} from "../src/engine/partners";
import { renewPolicies } from "../src/engine/renewals";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";

const id = 0,
  info = world.partners[id],
  line = info.line;
function opening() {
  const g = create(23, { ...defaults, cycle: 0 });
  act(g, { kind: "office", city: 0 });
  g.offers[0].arrives = 1;
  tick(g);
  return g;
}

function priceAt(g: Game, ratio: number) {
  g.offers[id].base = market(g, line) * ratio;
}

test("the distributor keeps its reach at parity and loses new buyers faster than existing customers", () => {
  const g = opening();
  assert.ok(act(g, { kind: "accept", id }));
  const member = g.agents[g.book[0]];
  const prospect = g.agents.find(
    (a) => !a.agency && a.area === g.office && fits(info, a),
  )!;
  const rates = [0.85, 1, 1.1, 1.25, 1.4, 1.5].map((ratio) => {
    priceAt(g, ratio);
    const sales = salesChance(g, prospect, id);
    assert.equal(directReach(g, prospect), 1 - sales);
    return { sales, keep: partnerRenewal(g, member, id).chance };
  });
  assert.equal(rates[1].sales, g.offers[id].reach * marketDemand(g, prospect));
  assert.equal(rates[1].keep, info.retention);
  for (let j = 1; j < rates.length; j++) {
    assert.ok(rates[j].sales < rates[j - 1].sales);
    assert.ok(rates[j].keep < rates[j - 1].keep);
  }
  assert.ok(rates[3].keep / rates[1].keep > rates[3].sales / rates[1].sales);
  assert.deepEqual(rates.at(-1), { sales: 0, keep: 0 });
  priceAt(g, 1.25);
  const sensitive = { ...member, sensitivity: member.sensitivity * 2 };
  assert.ok(partnerRenewal(g, sensitive, id).chance < rates[3].keep);
  for (const rival of g.rivals) rival[line] *= 1.25;
  assert.equal(partnerRenewal(g, member, id).chance, info.retention);
  assert.equal(salesChance(g, prospect, id), rates[1].sales);
});

test("inflation indexes partner quotes and strong demand softens the same price gap", () => {
  const g = opening();
  act(g, { kind: "accept", id });
  const member = g.agents[g.book[0]];
  const prospect = g.agents.find((a) => !a.agency && fits(info, a))!;
  priceAt(g, 1.2);
  const initial = partnerPrice(g, id);
  const newDemand = () =>
    salesChance(g, prospect, id) / marketDemand(g, prospect);
  const sales = newDemand();
  const renewal = partnerRenewal(g, member, id).chance;
  g.period = 1;
  g.day = 366;
  const year = economicYear(g.seed, g.period);
  assert.equal(year.climate, "Strong demand");
  assert.ok(year.sensitivity < 1 && year.index > 1);
  for (const rival of g.rivals) rival[line] *= year.index;
  assert.equal(agreementTerms(g, id).base, initial.base * year.index);
  assert.ok(Math.abs(partnerPrice(g, id).ratio - initial.ratio) < 1e-10);
  assert.ok(newDemand() > sales);
  assert.ok(partnerRenewal(g, member, id).chance > renewal);
});

test("offer and plan estimates use the live tariff without changing issued policies or the RNG", () => {
  const g = opening();
  // An offer above the market, so that a price cut has room to work.
  priceAt(g, 1.15);
  const before = serializeGame(g);
  const preview = partnerOutlook(g, id);
  assert.equal(serializeGame(g), before);
  assert.ok(act(g, { kind: "accept", id }));
  assert.deepEqual(partnerOutlook(g, id), preview);
  const held = g.agents[g.book[0]],
    contract = g.contracts[held.id];
  const snapshot = serializeGame(g);
  const grow = partnerOutlook(g, id, "expand");
  const repair = partnerOutlook(g, id, "repair");
  assert.equal(serializeGame(g), snapshot);
  assert.equal(grow.ratio, 1);
  assert.ok(
    grow.acquisition > preview.acquisition &&
      preview.acquisition > repair.acquisition,
  );
  assert.ok(
    grow.retention! > preview.retention! &&
      preview.retention! > repair.retention!,
  );
  g.offers[id].plan = "expand";
  assert.equal(agreementTerms(g, id).base, grow.base);
  assert.ok(quote(g.p, agreementTerms(g, id), held) < held.premium);
  assert.equal(contract.base, preview.base);
  priceAt(g, 0.9);
  assert.equal(agreementTerms(g, id).base, g.offers[id].base * 0.94);
});

test("even perfect service cannot save an overpriced book, and losing it releases all delegated work", () => {
  const g = opening();
  const o = g.offers[id];
  assert.ok(
    act(g, { kind: "accept", id, services: { accept: true, claims: true } }),
  );
  priceAt(g, 1.825);
  g.rep = 100;
  for (const k of g.book) g.agents[k].service = 1;
  assert.equal(g.policies, o.policies);
  assert.equal(partnerOutlook(g, id).retention, 0);
  assert.equal(partnerOutlook(g, id).acquisition, 0);
  for (let d = 0; d < 365; d++) renewPolicies(g, d);
  const row = g.lines[line];
  assert.equal(row.eligible, o.policies);
  assert.equal(row.renewals, 0);
  assert.deepEqual(row.reviews?.left, { expensive: o.policies });
  assert.equal(partnerBook(g, id).policies, 0);
  assert.equal(g.policies, 0);
  assert.equal(g.book.length, 0);
  assert.equal(Object.keys(g.contracts).length, 0);
  for (const n of [
    g.annual,
    g.exposure,
    g.fees,
    g.partnerFees[id],
    ...g.delegated,
    g.legal.bound,
    g.legal.delegated,
  ])
    assert.ok(Math.abs(n) < 1e-6);
  // The same households can return when pricing improves.
  g.offers[id].plan = "expand";
  assert.equal(partnerPrice(g, id).ratio, 1);
  for (let d = 0; d < 365; d++) renewPolicies(g, d);
  assert.ok(g.policies > 0);
  for (const k of g.book) assert.equal(g.contracts[k].base, market(g, line));
});

test("competitive pricing earns renewal credit and leaves the partner's own loyalty visible", () => {
  const g = opening();
  act(g, { kind: "accept", id });
  priceAt(g, 0.8);
  for (let d = 0; d < 365; d++) renewPolicies(g, d);
  const { stayed } = g.lines[line].reviews!;
  assert.ok(stayed.price && stayed.partner);
  assert.ok(g.policies > g.offers[id].policies);
});

test("a reviewed book replays and resumes across repricing and the first agreement anniversary", () => {
  const run: Playtest = {
    seed: 17, // LexAid prices above the market here.
    day: 324,
    initial: { ...defaults, turnover: 0, rdIncident: 0 },
    logs: [
      { day: 0, kind: "decision", action: { kind: "office", city: 0 } },
      {
        day: 0,
        kind: "decision",
        action: { kind: "staff", team: 1, delta: 2 },
      },
      {
        day: 0,
        kind: "decision",
        action: { kind: "staff", team: 3, delta: 1 },
      },
      { day: 140, kind: "decision", action: { kind: "accept", id } },
      { day: 230, kind: "decision", action: { kind: "reviewPartner", id } },
      {
        day: 324,
        kind: "decision",
        action: { kind: "adjustPartner", id, plan: "expand" },
      },
    ],
  };
  const g = replay(run, { strict: true });
  const standard = partnerPrice(g, id, "standard");
  assert.ok(standard.ratio > 1 && standard.ratio < 1.5);
  assert.equal(partnerPrice(g, id).ratio, 1);
  const copy = deserializeGame(serializeGame(g));
  while (copy.day < 505 && !copy.ending) tick(copy);
  assert.ok(act(copy, { kind: "renewPartner", id }));
  while (copy.day < 596 && !copy.ending) tick(copy);
  run.logs.push({
    day: 505,
    kind: "decision",
    action: { kind: "renewPartner", id },
  });
  const again = replay({ ...run, day: 596 }, { strict: true });
  assert.ok(partnerBook(again, id).policies > 0);
  assert.deepEqual(again.book, copy.book);
  assert.deepEqual(again.lines, copy.lines);
  assert.equal(again.cash, copy.cash);
  assert.equal(again.rng, copy.rng);
});
