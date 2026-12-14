import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  standard,
  world,
  defaults,
  type Game,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { partnerPolicies } from "../src/engine/analytics";
import { commissionOf, fits, partnerResults } from "../src/engine/partners";

// Standard rates run near a 100% loss ratio: extra capital keeps multi-year tests alive.
function company(products = true) {
  const g = create(23, { ...defaults, cash: 3 * defaults.cash });
  act(g, { kind: "office", city: 0 });
  if (products)
    world.lines.forEach((_, line) =>
      act(g, { kind: "product", line, value: standard(g.p, line) }),
    );
  act(g, { kind: "staff", team: 1, delta: 3 });
  return g;
}
const advance = (g: Game, day: number) => {
  while (g.day < day && !g.ending) tick(g);
  assert.equal(g.ending, "", "the company survives");
};
const book = (g: Game, i: number) =>
  g.book.filter((id) => g.contracts[id].partner === i);

test("each offer is a book of real households on the partner's product line", () => {
  const g = company();
  g.offers.forEach((o, i) => {
    const info = world.partners[i],
      members = g.agents.filter((a) => a.agency === i + 1);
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

test("dictated terms override the player's choice", () => {
  const g = company();
  const study = 1,
    veritas = 3;
  advance(g, g.offers[veritas].arrives);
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
  const withCar = company(),
    withoutCar = company(false);
  for (const g of [withCar, withoutCar]) {
    advance(g, g.offers[3].arrives);
    act(g, { kind: "accept", id: 3 });
    assert.ok(book(g, 3).length > 0);
    advance(g, g.offers[3].arrives + 366);
    assert.equal(book(g, 3).length, 0);
  }
  const migrated = withCar.book.filter((id) => withCar.agents[id].line === 0);
  assert.ok(migrated.length > 0);
  assert.ok(
    migrated.every((id) => withCar.contracts[id].partner === undefined),
  );
  assert.equal(withoutCar.lines[0].active, 0);
});

test("partners sell new policies, and ending the agreement takes the book away at renewal", () => {
  const g = company();
  const velora = 5;
  advance(g, g.offers[velora].arrives);
  act(g, { kind: "accept", id: velora });
  // Velora arrives late in year one; its new sales show in year two.
  advance(g, 600);
  assert.ok(g.offers[velora].reach > 0);
  assert.ok(
    partnerResults(g, 2)[velora].added > 0,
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
