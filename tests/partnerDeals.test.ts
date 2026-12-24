import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import { create, defaults, type Action, type Game } from "../src/engine/model";
import {
  bidPreview,
  reportedLoss,
  renewalOptions,
} from "../src/engine/partnerDeals";
import { agreementTerms, partnerBook } from "../src/engine/partners";
import { acquisitionPreview } from "../src/engine/review";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";

const initial = { ...defaults, cash: 3 * defaults.cash };
function company(rep = 50, seed = 23) {
  const g = create(seed, initial);
  act(g, { kind: "office", city: 0 });
  g.rep = rep;
  tick(g);
  return g;
}
function advance(g: Game, day: number) {
  while (g.day < day && !g.ending) tick(g);
  assert.equal(g.day, day);
}
const bid = (g: Game, discount: number) =>
  act(g, {
    kind: "counterPartner",
    id: 0,
    cuts: g.offers[0].deal.renewal
      ? { distribution: discount }
      : { price: discount },
  });
const buy = (g: Game) => act(g, { kind: "accept", id: 0 });
const renew = (g: Game, measures?: string[]) =>
  act(g, { kind: "renewPartner", id: 0, measures });

test("LexAid keeps its purchase price and charges 8% for distribution without a bid", () => {
  const g = create(23, initial);
  act(g, { kind: "office", city: 3 });
  g.rep = 50;
  const o = g.offers[0];
  const price = Math.round(o.premium * 0.12);
  tick(g);
  assert.equal(o.price, price);
  assert.equal(o.deal.fees.distribution, 0.08);
  const services = { accept: true, claims: false };
  const preview = acquisitionPreview(g, 0, services);
  assert.ok(Math.abs(preview.commission - o.premium * 0.11) < 0.001);
  act(g, { kind: "accept", id: 0, services });
  assert.equal(o.state, "signed");
  assert.equal(o.paid, price);
  assert.equal(g.y.items.acquisition, price);
  assert.equal(o.commission, 0.11);
  assert.equal(o.services.claims, false);
});

test("strong reputation earns a larger price cut at the first negotiation", () => {
  for (const rep of [50, 70, 90]) {
    const g = company(rep);
    bid(g, 18);
    assert.equal(
      g.offers[0].deal.response,
      rep === 90 ? "accepted" : "refused",
    );
  }
});

test("unsupported bids, adverse evidence and reputation change the same negotiation", () => {
  const g = company(),
    o = g.offers[0];
  const snapshot = serializeGame(g);
  assert.deepEqual(bidPreview(o, { price: 15 }), {
    price: Math.round(o.price * 0.85),
    distribution: 0.08,
    accept: 0.03,
    claims: 0.05,
  });
  assert.equal(serializeGame(g), snapshot);
  const price = o.price,
    cash = g.cash;
  bid(g, 15);
  assert.equal(o.deal.response, "refused");
  assert.ok(o.deal.happiness < 75);
  assert.equal(o.price, price);
  o.estimate = reportedLoss(o) + 0.12;
  bid(g, 15);
  assert.equal(o.deal.response, "accepted");
  assert.equal(o.price, Math.round(price * 0.85));
  assert.equal(g.cash, cash);
  assert.equal(g.policies, 0);
  buy(g);
  assert.equal(o.paid, o.price);
  assert.equal(g.y.items?.acquisition, o.price);
  assert.ok(g.policies);
  const low = company(20),
    high = company(90);
  low.offers[0].estimate = 1.5;
  low.rep = 100;
  bid(low, 1);
  assert.equal(low.offers[0].deal.response, "refused");
  high.rep = 10;
  bid(high, 15);
  assert.equal(high.offers[0].deal.response, "accepted");
});

test("malformed actions, two refusals and a withdrawal cannot produce a third bid or revive a book", () => {
  const g = company(),
    o = g.offers[0];
  for (const n of [NaN, 0, -1, 0.5, 61, Infinity]) bid(g, n);
  act(g, { kind: "counterPartner", id: 1, cuts: { price: 5 } });
  assert.equal(g.offers[1].deal.bids.length, 0);
  bid(g, 11);
  bid(g, 10);
  bid(g, 1);
  assert.deepEqual(o.deal.bids, [{ price: 11 }, { price: 10 }]);
  assert.equal(o.deal.response, "refused");
  buy(g);
  assert.equal(o.state, "signed");
  const other = company();
  bid(other, 60);
  buy(other);
  assert.equal(other.offers[0].deal.response, "withdrawn");
  assert.equal(other.offers[0].state, "declined");
  assert.ok(!other.agents.some((a) => a.agency === 1));
});

test("renewal freezes the contract year, grants partner research and applies valid demands only on future policies", () => {
  // Preserve the profitable first contract year that earns the +1 point offer.
  const g = company(50, 1);
  advance(g, 37);
  act(g, { kind: "accept", id: 0, services: { accept: true, claims: false } });
  const o = g.offers[0],
    d = o.deal;
  g.unlocked.push("proof-7", "liability-dogs", "bike-lock");
  let earned = 0,
    commission = 0;
  while (g.day < 402) {
    assert.equal(d.renewal, null);
    if (g.day === 401) g.rep = 70;
    tick(g);
    const b = partnerBook(g, 0);
    earned += b.premium / 365;
    commission += b.commission / 365;
  }
  const r = d.renewal!;
  assert.equal(r.fees.distribution, 0.09);
  assert.ok(Math.abs(r.earned - earned) < 0.001);
  assert.ok(Math.abs(r.commission - commission) < 0.001);
  assert.ok(r.claimed > 0);
  assert.equal(r.measure, "liability-mediation");
  assert.deepEqual(
    renewalOptions(g, 0).map((m) => m.id),
    ["proof-7", "liability-dogs"],
  );
  const frozen = { ...r };
  advance(g, 420);
  assert.deepEqual(r, frozen);
  assert.ok(d.year.earned > 0);
  const cash = g.cash;
  for (const key of ["wait-7", "bike-lock", "invalid", r.measure!])
    renew(g, [key]);
  assert.equal(d.renewal, r);
  const previous = g.book.map((id) => g.contracts[id]);
  const ask = r.fees.distribution;
  bid(g, 5);
  assert.equal(r.fees.distribution, Math.round(ask * 0.95 * 10000) / 10000);
  renew(g, ["proof-7", "liability-dogs", "proof-7"]);
  assert.equal(d.renewal, null);
  assert.equal(g.cash, cash);
  const terms = agreementTerms(g, 0);
  assert.equal(terms.commission, r.fees.distribution + 0.03);
  assert.equal(terms.proof, true);
  assert.deepEqual(terms.measures, [
    "liability-mediation",
    "proof-7",
    "liability-dogs",
  ]);
  assert.ok(!g.unlocked.includes("liability-mediation"));
  assert.ok(
    previous.every((x) => !x.measures?.length && x.commission === 0.11),
  );
  advance(g, 767);
  assert.ok(g.book.some((id) => g.contracts[id].proof));
  assert.equal(o.deal.renewal?.day, 767);
  assert.deepEqual(d.bids, []);
  renew(g, []);
  assert.ok(!agreementTerms(g, 0).proof);
});

test("a missed renewal or an extreme bid ends sales and lets each policy run off", () => {
  const g = company();
  buy(g);
  advance(g, 366);
  const raw = serializeGame(g);
  const withdrawn = deserializeGame(raw);
  bid(withdrawn, 60);
  assert.equal(withdrawn.offers[0].state, "ended");
  assert.equal(withdrawn.offers[0].deal.response, "withdrawn");
  const o = g.offers[0];
  advance(g, 395);
  assert.equal(o.state, "signed");
  advance(g, 396);
  assert.equal(o.deal.happiness, 0);
  assert.equal(o.deal.response, "missed");
  renew(g);
  assert.equal(o.state, "ended");
  assert.ok(partnerBook(g, 0).policies);
  advance(g, 761);
  assert.equal(partnerBook(g, 0).policies, 0);
});

test("renewal uses recent reputation, losses and a separate two-bid budget", () => {
  const g = company();
  bid(g, 5);
  buy(g);
  advance(g, 365);
  g.rep = 20;
  g.offers[0].deal.year.claimed = 2 * g.offers[0].deal.year.earned;
  tick(g);
  const d = g.offers[0].deal;
  assert.equal(d.renewal?.fees.distribution, 0.07);
  g.rep = 95;
  bid(g, 5);
  const saved = serializeGame(g);
  for (const raw of [saved, "lz:" + LZ.compressToUTF16(saved)]) {
    const restored = deserializeGame(raw);
    assert.deepEqual(restored.offers[0].deal, d);
    bid(restored, 4);
    bid(restored, 1);
    assert.deepEqual(restored.offers[0].deal.bids, [
      { distribution: 5 },
      { distribution: 4 },
    ]);
    renew(restored);
    assert.equal(restored.offers[0].commission, 0.07);
  }
});

test("a package counts once and every recurring cut weighs more than an equal price cut", () => {
  const services = { accept: true, claims: true };
  for (const field of ["distribution", "accept", "claims"] as const) {
    const g = company(),
      o = g.offers[0];
    const initialFees = { ...o.deal.fees };
    act(g, { kind: "counterPartner", id: 0, cuts: { [field]: 5 }, services });
    assert.equal(o.deal.response, "refused");
    assert.deepEqual(o.deal.fees, initialFees);
    assert.equal(o.deal.bids.length, 1);
    const firstHappiness = o.deal.happiness;
    bid(g, 5);
    assert.equal(o.deal.response, "accepted");
    assert.ok(75 - firstHappiness > firstHappiness - o.deal.happiness);
  }
});

test("negotiated fees bind the selected services and carry into later quotes without changing issued policies", () => {
  const g = company(),
    original = g.offers[0];
  const services = { accept: true, claims: true };
  const cuts = { price: 2, distribution: 1, accept: 1, claims: 1 };
  const price = original.price;
  act(g, { kind: "counterPartner", id: 0, cuts, services });
  assert.equal(original.deal.response, "accepted");
  assert.deepEqual(original.deal.bids, [cuts]);
  const initialFees = { distribution: 0.0792, accept: 0.0297, claims: 0.0495 };
  assert.deepEqual(original.deal.fees, initialFees);
  const restored = deserializeGame(serializeGame(g)),
    o = restored.offers[0];
  const preview = acquisitionPreview(restored, 0, {
    accept: false,
    claims: false,
  });
  assert.ok(Math.abs(preview.commission - o.premium * 0.1584) < 0.001);
  buy(restored);
  assert.deepEqual(o.services, services);
  assert.equal(o.paid, Math.round(price * 0.98));
  assert.ok(
    Math.abs(partnerBook(restored, 0).commission - o.premium * 0.1584) < 0.001,
  );
  advance(restored, 365);
  restored.rep = 90;
  tick(restored);
  const r = o.deal.renewal!;
  assert.equal(r.fees.accept, initialFees.accept);
  assert.equal(r.fees.claims, initialFees.claims);
  assert.ok(
    Math.abs(
      r.fees.distribution - initialFees.distribution - r.adjustment / 100,
    ) < 1e-8,
  );
  const held = restored.book.map((id) => restored.contracts[id]);
  const oldCommission = o.commission;
  const proposal = { distribution: 2, accept: 2, claims: 2 };
  const { price: unused, ...expected } = bidPreview(o, proposal);
  act(restored, { kind: "counterPartner", id: 0, cuts: proposal });
  assert.equal(o.deal.response, "accepted");
  assert.deepEqual(o.deal.fees, initialFees);
  assert.deepEqual(r.fees, expected);
  renew(restored);
  assert.deepEqual(o.deal.fees, expected);
  assert.equal(
    agreementTerms(restored, 0).commission,
    expected.distribution + expected.accept + expected.claims,
  );
  assert.ok(held.length && held.every((x) => x.commission === oldCommission));
  advance(restored, 731);
  const next = o.deal.renewal!;
  assert.equal(next.fees.claims, expected.claims);
  assert.equal(next.fees.accept, expected.accept);
  assert.ok(
    Math.abs(
      next.fees.distribution -
        expected.distribution -
        (next.adjustment - r.adjustment) / 100,
    ) < 1e-8,
  );
});

test("unavailable services and invalid packages cannot spend a bid or change terms", () => {
  const g = company(),
    o = g.offers[0],
    price = o.price;
  for (const cuts of [
    {},
    { price: 0 },
    { accept: 1 },
    { claims: 1 },
    { price: 1, distribution: 61 },
    { accept: 0.5 },
  ]) {
    act(g, { kind: "counterPartner", id: 0, cuts });
  }
  assert.equal(o.deal.bids.length, 0);
  assert.equal(o.price, price);
  buy(g);
  advance(g, 366);
  act(g, { kind: "counterPartner", id: 0, cuts: { price: 1 } });
  act(g, {
    kind: "counterPartner",
    id: 0,
    cuts: { accept: 1 },
    services: { accept: true, claims: true },
  });
  assert.equal(o.deal.bids.length, 0);
  const carrier = company();
  carrier.offers[4].arrives = 2;
  tick(carrier);
  act(carrier, { kind: "counterPartner", id: 4, cuts: { distribution: 1 } });
  assert.equal(carrier.offers[4].deal.bids.length, 0);
  act(carrier, { kind: "counterPartner", id: 4, cuts: { claims: 2 } });
  act(carrier, { kind: "accept", id: 4 });
  assert.equal(carrier.offers[4].commission, 0.0392);
  assert.ok(carrier.offers[4].services.claims);
});

test("fixed-seed decision logs replay through two anniversaries", () => {
  for (const seed of [23, 24]) {
    const g = create(seed, initial);
    const logs: Playtest["logs"] = [];
    function decide(day: number, action: Action) {
      advance(g, day);
      logs.push({ day, kind: "decision", action });
      act(g, action);
    }
    decide(0, { kind: "office", city: 0 });
    decide(1, {
      kind: "counterPartner",
      id: 0,
      cuts: { price: 2, distribution: 1, accept: 1, claims: 1 },
      services: { accept: true, claims: true },
    });
    decide(1, { kind: "accept", id: 0 });
    for (const day of [366, 731]) {
      decide(day, {
        kind: "counterPartner",
        id: 0,
        cuts: { distribution: 2, claims: 2 },
      });
      decide(day + 2, { kind: "renewPartner", id: 0 });
    }
    advance(g, 761);
    assert.equal(g.offers[0].deal.unlocked.length, 2);
    const copy = replay({ seed, initial, logs, day: 761 });
    assert.equal(copy.rng, g.rng);
    assert.deepEqual(copy.offers, g.offers);
    assert.deepEqual(copy.book, g.book);
    assert.equal(copy.cash, g.cash);
  }
});

test("bids and signatures close on the same day for purchases and renewals", () => {
  const g = company();
  const o = g.offers[0];
  const expiry = o.arrives + Math.round(g.p.offerValid);
  g.day = expiry;
  bid(g, 1);
  buy(g);
  assert.equal(o.deal.bids.length, 0);
  assert.equal(o.state, "pending");

  g.day = expiry - 1;
  buy(g);
  assert.equal(o.state, "signed");
  advance(g, g.day + 365);
  const renewal = o.deal.renewal!;
  g.day = renewal.day + 30;
  bid(g, 1);
  renew(g);
  assert.equal(o.deal.bids.length, 0);
  assert.equal(o.deal.renewal, renewal);
  g.day--;
  renew(g);
  assert.equal(o.deal.renewal, null);
});
