import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  standard,
  market,
  world,
  defaults,
  type Game,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { replay } from "../src/engine/replay";
import { partnerPolicies } from "../src/engine/analytics";
import {
  agreementTerms,
  canAdjust,
  commissionOf,
  fits,
  partnerResults,
  partnerSeverity,
  lapseOffers,
  refreshOffers,
  publishOffer,
} from "../src/engine/partners";
import {
  ARCHITECTURE,
  disrupt,
  operationsPaused,
  studySlots,
} from "../src/engine/systems";
import { fileLoss } from "../src/engine/claims";
import { deserializeGame, serializeGame } from "../src/stores/save";

// Standard rates run near a 100% loss ratio: extra capital keeps multi-year tests alive.
function company(products = true, seed = 23) {
  const g = create(seed, { ...defaults, cash: 3 * defaults.cash });
  g.offers[0].arrives = 1;
  act(g, { kind: "office", city: 0 });
  if (products)
    world.lines.forEach((_, line) =>
      act(g, { kind: "product", line, value: standard(g.p, line) }),
    );
  act(g, { kind: "staff", team: 1, delta: 10 });
  return g;
}
const advance = (g: Game, day: number) => {
  while (g.day < day && !g.ending) tick(g);
  assert.equal(g.ending, "", "the company survives");
};
const book = (g: Game, i: number) =>
  g.book.filter((id) => g.contracts[id].partner === i);

test("only distributors have a seeded tender calendar", () => {
  const schedule = (seed: number) => {
    const g = create(seed);
    const order = g.offers
      .flatMap((o, i) => (o.round ? [i] : []))
      .sort((a, b) => g.offers[a].arrives - g.offers[b].arrives);
    assert.deepEqual(order.slice().sort(), [0, 1, 2, 5]);
    const days = order.map((i) => g.offers[i].arrives);
    for (const day of days) assert.ok(day % 120 >= 14 && day % 120 <= 28);
    assert.equal(new Set(days).size, 4);
    for (const i of [3, 4]) {
      assert.equal(g.offers[i].state, "lapsed");
      assert.equal(g.offers[i].arrives, 0);
      assert.ok(!g.agents.some((a) => a.agency === i + 1));
    }
    for (const id of order) {
      const o = g.offers[id];
      g.day = o.arrives + Math.round(g.p.offerValid);
      lapseOffers(g);
      g.day = o.arrives + g.p.offerDays * g.offers.length;
      refreshOffers(g);
      assert.equal(g.offers[id].arrives, g.day);
    }
    return { days, order };
  };
  const opening = schedule(25123);
  assert.deepEqual(opening, schedule(25123));
  assert.equal(opening.order[0], 0);
  assert.notDeepEqual(schedule(23), opening);
});

test("saved companies and telemetry retain their original offer rules", () => {
  const run = {
    seed: 23,
    day: 0,
    logs: [],
    initial: { ...defaults, offerDays: 60 },
  };
  const fresh = create(run.seed, run.initial);
  const copy = replay(run);
  assert.deepEqual(deserializeGame(serializeGame(fresh)).offers, fresh.offers);
  assert.deepEqual(copy.offers, fresh.offers);
});

test("top reputation earns a 20% tariff uplift and half-price purchase", () => {
  const g = company(false);
  // Hold the market flat to isolate the effect of reputation.
  g.p.cycle = 0;
  g.rep = 100;
  g.day = 1;
  const { premium, price, loss } = g.offers[0];
  publishOffer(g, 0);
  assert.equal(g.offers[0].premium, premium * 1.2);
  assert.equal(g.offers[0].price, Math.round(price / 2));
  assert.equal(g.offers[0].loss, loss / 1.2);
});

test("each offer is a book of real households on the partner's product line", () => {
  const g = company();
  g.offers.forEach((o, i) => {
    const info = world.partners[i],
      members = g.agents.filter((a) => a.agency === i + 1);
    if (info.rival) {
      assert.equal(members.length, 0);
      assert.equal(o.members, 0);
      return;
    }
    assert.equal(o.line, info.line);
    assert.equal(members.length, o.members);
    assert.equal(o.policies, o.count * o.members);
    assert.ok(members.every((a) => fits(info, a) && a.owner > 0));
    assert.ok(
      o.premium > 0 && o.loss > 0.2 && o.loss < 1.5,
      info.name + " loss " + o.loss,
    );
    assert.equal(o.history.length, info.years);
  });
});

test("buying a book moves its policies into your register, tagged with the partner", () => {
  const g = company();
  advance(g, 1);
  const o = g.offers[0],
    cash = g.cash;
  act(g, { kind: "accept", id: 0, services: { accept: false, claims: true } });
  assert.equal(o.state, "signed");
  assert.equal(g.y.items.acquisition, o.price);
  assert.ok(cash - g.cash >= o.price);
  const ids = book(g, 0);
  assert.equal(ids.length, o.members);
  assert.equal(partnerPolicies(g, 0), o.policies);
  // Claims service only: commission is distribution plus the claims fee.
  const info = world.partners[0];
  assert.equal(o.commission, info.commission + info.claims.fee);
  assert.ok(
    ids.every((id) => g.contracts[id].settles && !g.contracts[id].bind),
  );
  assert.equal(g.delegated[0], 0);
  advance(g, 200);
  // Partner-settled claims never reach your queue and pay out on their due date.
  assert.ok(!g.queue.some((q) => q.partner === 0));
  assert.ok(g.recent.some((q) => q.partner === 0 && q.status !== "Pending"));
  assert.ok(g.partnerQueue.every((q) => q.partner === 0 && q.due! >= g.day));
  const r = partnerResults(g)[0];
  assert.ok(r.earned > 0 && r.claims > 0 && r.commission > 0);
});

test("a delegated claim can settle during an in-house ransomware shutdown", () => {
  const g = company();
  advance(g, 1);
  act(g, { kind: "accept", id: 0, services: { accept: false, claims: true } });
  disrupt(g, ARCHITECTURE, "ransomware");
  fileLoss(g, g.agents[book(g, 0)[0]], 0, 3, 1, false);
  const claim = g.partnerQueue.at(-1)!;
  assert.equal(claim.partner, 0);
  advance(g, claim.due!);
  assert.ok(operationsPaused(g));
  assert.ok(!g.partnerQueue.includes(claim));
  assert.notEqual(claim.status, "Pending");
});

test("dictated terms override the player's choice", () => {
  const g = company(true, 6);
  const study = 1,
    veritas = 3;
  g.offers[study].arrives = 180;
  advance(g, 180);
  assert.ok(g.offers[veritas].sale);
  act(g, {
    kind: "accept",
    id: study,
    services: { accept: false, claims: true },
  });
  act(g, {
    kind: "accept",
    id: veritas,
    services: { accept: true, claims: true },
  });
  // StudyGo always binds its own policies and offers no claims service.
  assert.deepEqual(g.offers[study].services, { accept: true, claims: false });
  assert.equal(
    g.offers[study].commission,
    commissionOf(world.partners[study], { accept: true, claims: false }),
  );
  assert.ok(book(g, study).every((id) => g.contracts[id].bind));
  // A carrier's run-off sale comes without commission or services.
  assert.deepEqual(g.offers[veritas].services, {
    accept: false,
    claims: false,
  });
  assert.equal(g.offers[veritas].commission, 0);
});

test("bought carrier books move to your own product at renewal, or leave without one", () => {
  for (const sell of [true, false]) {
    const g = company(sell, 6);
    advance(g, 180);
    const o = g.offers[3],
      ids = o.sale!.ids;
    assert.ok(act(g, { kind: "accept", id: 3 }));
    assert.deepEqual(book(g, 3), ids);
    advance(g, o.arrives + 366);
    assert.equal(g.offers[3].deal.renewal, null);
    assert.equal(book(g, 3).length, 0);
    const retained = ids.filter((id) => g.agents[id].owner === 0);
    assert.equal(retained.length > 0, sell);
    for (const id of retained) {
      assert.equal(g.contracts[id].partner, undefined);
      assert.equal(g.agents[id].count, o.count);
    }
  }
});

test("partners sell new policies, and ending the agreement takes the book away at renewal", () => {
  const g = company();
  const velora = 5;
  advance(g, g.offers[velora].arrives);
  act(g, { kind: "accept", id: velora });
  // Isolate sales from the initial transfer, which also counts as added.
  const o = g.offers[velora];
  const transferred = partnerResults(g, 2)[velora].added;
  o.base = market(g, o.line);
  advance(g, 600);
  assert.ok(g.offers[velora].reach > 0);
  assert.ok(
    partnerResults(g, 2)[velora].added > transferred,
    "new business through the partner",
  );
  act(g, { kind: "terminate", id: velora });
  assert.equal(g.offers[velora].state, "ended");
  advance(g, g.day + 366);
  assert.equal(book(g, velora).length, 0);
  assert.ok(!g.agents.some((a) => a.agency === velora + 1 && a.owner !== 0));
});

test("unanswered offers lapse and their households return to the market", () => {
  const g = company();
  const o = g.offers[0];
  advance(g, o.arrives + Math.round(g.p.offerValid) + 1);
  assert.equal(o.state, "lapsed");
  assert.ok(!g.agents.some((a) => a.agency === 1));
  act(g, { kind: "accept", id: 0 });
  assert.equal(o.state, "lapsed");
});

test("reputation sets a better fixed quote on the same book, including later rounds", () => {
  const high = company(false),
    low = company(false);
  for (const g of [high, low]) {
    g.rep = g === high ? 90 : 10;
    advance(g, 1);
    const first = g.offers[0];
    const price = first.price;
    g.rep = 50;
    advance(g, 2);
    assert.equal(first.price, price);
    act(g, { kind: "decline", id: 0 });
    const returns = first.arrives + g.offers.length * g.p.offerDays;
    advance(g, returns - 1);
    g.rep = g === high ? 90 : 10;
    advance(g, returns);
    const next = g.offers[0];
    assert.equal(next.round, 2);
    assert.equal(next.previous?.outcome, "declined");
    assert.equal(next.previous?.policies, first.policies);
    assert.equal(next.state, "pending");
    assert.notEqual(first.base, next.base);
    assert.equal(next.members, g.agents.filter((a) => a.agency === 1).length);
    assert.equal(next.history.at(-1)?.year, 2025);
  }
  const a = high.offers[0],
    b = low.offers[0];
  assert.equal(a.policies, b.policies);
  assert.ok(a.price < b.price && a.premium > b.premium && a.loss < b.loss);
});

test("annual loss experience is stable within a year and varies by partner, year and seed", () => {
  const series = (seed: number, id: number) =>
    Array.from({ length: 20 }, (_, y) =>
      partnerSeverity(seed, id, 1 + y * 365),
    );
  const values = series(18, 0);
  assert.deepEqual(values, series(18, 0));
  assert.notDeepEqual(values, series(19, 0));
  assert.notDeepEqual(values, series(18, 1));
  assert.equal(values[0], partnerSeverity(18, 0, 365));
  assert.ok(Math.max(...values) > 1.3 && Math.min(...values) < 0.8);
});

test("paid reviews share analyst capacity, survive saves and only reprice future policies", () => {
  const g = company(false);
  g.offers[1].arrives = 2;
  // Hold the market flat so that only the chosen plan moves the tariff.
  g.p.cycle = 0;
  advance(g, 1);
  act(g, { kind: "accept", id: 0, services: { accept: true, claims: true } });
  act(g, { kind: "staff", team: 3, delta: 1 });
  act(g, { kind: "reviewPartner", id: 0 });
  assert.equal(g.offers[0].analysis, 0);
  advance(g, 91);
  const cash = g.cash;
  act(g, { kind: "reviewPartner", id: 0 });
  const second = g.offers.findIndex((o) => o.arrives > 1 && o.arrives <= 31);
  act(g, { kind: "analyse", id: second });
  assert.equal(g.offers[second].analysis, 0);
  assert.equal(studySlots(g), 0);
  assert.equal(g.cash, cash - 20000);
  const days = g.offers[0].analysis;
  assert.ok(days > 0);
  act(g, { kind: "staff", team: 3, delta: -1 });
  advance(g, 93);
  assert.equal(g.offers[0].analysis, days);
  const saved = deserializeGame(serializeGame(g));
  act(saved, { kind: "staff", team: 3, delta: 1 });
  advance(saved, 93 + days);
  const o = saved.offers[0];
  assert.ok(canAdjust(saved, 0));
  const review = o.reviews[0];
  assert.ok(Math.abs(review.combined - review.costs - review.loss) < 1e-6);
  const before = structuredClone(saved.contracts);
  act(saved, { kind: "adjustPartner", id: 0, plan: "repair" });
  act(saved, { kind: "adjustPartner", id: 0, plan: "expand" });
  assert.equal(o.plan, "repair");
  assert.deepEqual(saved.contracts, before);
  assert.equal(agreementTerms(saved, 0).base, o.base * 1.18);
  advance(saved, 366);
  assert.equal(saved.offers[0], o);
  assert.ok(
    book(saved, 0).some((id) => saved.contracts[id].base === o.base * 1.18),
  );
  act(saved, { kind: "terminate", id: 0 });
  advance(saved, 732);
  assert.equal(book(saved, 0).length, 0);
  assert.equal(saved.offers[0].state, "ended");
  advance(saved, o.arrives + 2 * saved.p.offerDays * saved.offers.length);
  assert.equal(saved.offers[0].round, 2);
  assert.equal(saved.offers[0].previous?.outcome, "ended");
  assert.equal(saved.offers[0].plan, "standard");
  assert.equal(saved.offers[0].previousReviews.length, 1);
  assert.equal(canAdjust(saved, 0), false);
});

test("Compliance lowers daily partner costs across the statement, line and review without repricing a contract", () => {
  const g = company(false);
  tick(g);
  act(g, { kind: "accept", id: 0, services: { accept: true, claims: true } });
  const gross = g.partnerFees[0];
  assert.ok(gross > 0);
  const line = g.lines[g.offers[0].line];
  act(g, { kind: "staff", team: 5, delta: 1 });
  Object.assign(g.teams[5], { skill: 3, sick: 0, load: 0 });
  tick(g);
  const net = (g.partnerFees[0] * 0.65) / 365;
  for (const fee of [
    g.y.items.partners,
    line.commission,
    g.month.f[0],
    g.offers[0].deal.year.commission,
  ])
    assert.ok(Math.abs(fee - net) < 1e-6);
  act(g, { kind: "staff", team: 5, delta: -1 });
  tick(g);
  assert.ok(Math.abs(g.y.items.partners - net - g.partnerFees[0] / 365) < 1e-6);
});
