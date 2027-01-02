import assert from "node:assert/strict";
import test from "node:test";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import {
  create,
  defaults,
  market,
  standard,
  type Action,
  type Game,
} from "../src/engine/model";
import { paperDue } from "../src/engine/marketNews";
import { rivalInterest } from "../src/engine/rivalSales";
import { rivalBooks } from "../src/engine/rivalMarket";
import { publishOffer } from "../src/engine/partners";
import { replay } from "../src/engine/replay";
import { renewPolicies } from "../src/engine/renewals";
import {
  repriceRivals,
  requirement,
  rivalHeadline,
  warThreshold,
} from "../src/engine/rivalReview";
import {
  carriers,
  rivalOptions,
  rivalReport,
  rivalStrategy,
  saleTerms,
  withdrawal,
} from "../src/engine/rivals";
import { disrupt, WAREHOUSE } from "../src/engine/systems";
import { tick } from "../src/engine/tick";
import { buyer, competition, opportunity } from "../src/engine/underwriting";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("staffed reviews reveal permanent, carrier-specific preferences without consuming the game stream", () => {
  const g = create(42);
  const rng = g.rng;
  const profile = rivalStrategy(g.seed, 1);
  assert.notDeepEqual(profile, rivalStrategy(g.seed, 2));
  assert.notDeepEqual(profile, rivalStrategy(43, 1));
  assert.equal(g.rng, rng);
  const review = (expected: number) => {
    g.day += g.p.reprice;
    repriceRivals(g);
    for (const { rival } of carriers) {
      const report = rivalReport(g, rival);
      assert.equal(
        Object.values(report).filter((v) => v !== null).length,
        expected,
      );
      for (const [key, value] of Object.entries(report))
        if (value !== null)
          assert.equal(
            value,
            rivalStrategy(g.seed, rival)[key as keyof typeof report],
          );
    }
  };
  review(0);
  g.teams[3].count = 1;
  review(1);
  g.teams[3].count = 0;
  review(1);
  g.teams[3].count = 1;
  g.day += g.p.reprice;
  disrupt(g, WAREHOUSE);
  repriceRivals(g);
  assert.equal(g.rivalReview?.observations, 1);
  g.rd.systems[WAREHOUSE].outage = null;
  review(2);
  review(3);
  review(4);
  assert.deepEqual(rivalReport(g, 1), profile);
});

test("a growing discounter gets an early warning and then a price war, not a fresh alert every review", () => {
  const g = create(42, { ...defaults, cycle: 0 });
  act(g, { kind: "office", city: 0 });
  const threshold = warThreshold(g.p, rivalStrategy(42, 2).ambition);
  g.products[0] = { ...standard(g.p, 0), base: g.p.rate0 * 0.8 };
  function review(active: number) {
    g.day += g.p.reprice;
    g.lines[0].active = active;
    repriceRivals(g);
    return g.rivalReview!.moves;
  }
  const warning = review(Math.ceil(threshold * 0.55)).find(
    (m) => m.kind === "watch",
  );
  assert.ok(warning);
  assert.equal(warning.line, 0);
  assert.ok(paperDue(g));
  assert.ok(g.news.includes(rivalHeadline(warning)));
  act(g, { kind: "readPaper" });
  assert.ok(!paperDue(g));
  const low = market(g, 0);
  const war = review(2 * threshold).find((m) => m.kind === "war");
  assert.ok(war && war.after < war.before);
  assert.ok(market(g, 0) < low);
  assert.ok(!review(2 * threshold).some((m) => m.kind === "war"));
});

test("risk and prevention change the requirement under the same margin pressure", () => {
  const s = { ambition: 0.5, margin: 0.5, appetite: 1, prevention: 0 };
  assert.equal(requirement(s, 0.09), "open");
  assert.equal(requirement({ ...s, appetite: 0 }, 0.09), "repeat");
  assert.equal(requirement({ ...s, prevention: 1 }, 0.09), "proof");
});

test("only affected prospects benefit from looser terms, with consistent previews and live fallback", () => {
  const g = create(42);
  g.day = 90;
  repriceRivals(g);
  const line = 2;
  const a = g.agents.find(
    (a) => a.owner === 1 && a.line === line && !a.agency,
  )!;
  a.prior = 2;
  a.value = 1.25;
  const x = standard(g.p, line);
  const m = competition(g, line);
  const demand = (proof = false) =>
    buyer(g, a, { ...x, proof }, m).probability(m.average);
  const rules = g.rivalReview!.rules;
  rules[0][line] = rules[1][line] = "open";
  const plain = demand();
  const proven = demand(true);
  const forecast = opportunity(g, line, x);
  rules[0][line] = "proof";
  assert.ok(demand() > plain);
  assert.equal(demand(true), proven);
  assert.ok(
    opportunity(g, line, x).expectedPolicies > forecast.expectedPolicies,
  );
  rules[0][line] = "repeat";
  assert.equal(rivalOptions(g, a).competitor, 2);
  assert.ok(demand() > plain);
  assert.equal(buyer(g, a, x, m).probability(1.5 * m.average), 0);
  assert.equal(rivalOptions(g, { ...a, prior: 1 }).closed, 0);
  renewPolicies(g, a.id % 365);
  assert.equal(a.owner, 2);
  rules[1][line] = "repeat";
  renewPolicies(g, a.id % 365);
  assert.equal(a.owner, -1);
});

function playTo(seed: number, day: number) {
  const g = create(seed);
  assert.ok(act(g, { kind: "office", city: 1 }));
  while (g.day < day && !g.ending) tick(g);
  assert.equal(g.day, day);
  return g;
}

test("a sale requires sustained pressure and offers only unencumbered regional customers", () => {
  const g = playTo(6, 179);
  assert.equal(g.offers[3].round, 0);
  assert.equal(g.sellers[0].streak, 1);
  tick(g);
  const o = g.offers[3],
    sale = o.sale!;
  assert.equal(o.arrives, 180);
  assert.equal(sale.cause, "loss");
  assert.equal(o.line, 5);
  assert.equal(o.policies, o.count * sale.ids.length);
  assert.equal(sale.outcome, null);
  assert.equal(withdrawal(g, 1), undefined);
  assert.ok(
    sale.ids.every((id) => {
      const a = g.agents[id];
      return (
        a.owner === 1 &&
        a.agency === 4 &&
        a.area === sale.area &&
        a.line === o.line &&
        a.owns[o.line] &&
        !g.desk.pending.some((q) => q.agent === id)
      );
    }),
  );
  const quote = o.price;
  g.rep = 100;
  publishOffer(g, 3);
  assert.equal(o.price, quote);
  const dormant = playTo(23, 720);
  assert.ok(carriers.every((c) => !dormant.offers[c.partner].sale));
});

test("buying first protects the entire transfer and closes only the sold region for the seller", () => {
  const g = playTo(6, 180);
  const o = g.offers[3],
    sale = o.sale!,
    sole = g.rivalMarket.sole[o.line];
  assert.equal(sole, 1);
  const opening = g.policies;
  act(g, { kind: "readPaper" });
  assert.ok(!paperDue(g));
  assert.ok(act(g, { kind: "accept", id: 3 }));
  assert.ok(paperDue(g));
  assert.equal(sale.outcome, "player");
  assert.equal(g.policies - opening, o.policies);
  assert.equal(g.y.items.acquisition, o.price);
  assert.equal(g.rivalMarket.sole[o.line], sole);
  assert.ok(
    sale.ids.every(
      (i) =>
        g.agents[i].owner === 0 &&
        g.contracts[i].partner === 3 &&
        g.agents[i].count === o.count,
    ),
  );
  const a = { ...g.agents[sale.ids[0]], prior: 0, history: 0 };
  assert.equal(rivalOptions(g, a).competitor, -1);
  assert.equal(rivalOptions(g, { ...a, area: (a.area + 1) % 4 }).competitor, 1);
  const until = withdrawal(g, 1)!;
  assert.equal(until, g.day + saleTerms(g.seed, 1).days - 1);
  g.day = until;
  assert.equal(rivalOptions(g, a).competitor, -1);
  g.day++;
  assert.equal(rivalOptions(g, a).competitor, 1);
});

test("a decline lets the other insurer buy a new product without creating policies or moving player cash", () => {
  const g = playTo(6, 180);
  const o = g.offers[3],
    sale = o.sale!,
    before = rivalBooks(g.agents),
    cash = g.cash;
  assert.ok(act(g, { kind: "decline", id: 3 }));
  assert.equal(sale.outcome, "rival");
  assert.ok(sale.entry);
  assert.equal(g.rivalMarket.sole[o.line], 0);
  assert.equal(g.rivalMarket.launches.at(-1)?.reason, "acquisition");
  assert.equal(g.rivalMarket.lastLaunch[1], 2);
  assert.equal(g.cash, cash);
  assert.equal(g.policies, 0);
  assert.ok(
    sale.ids.every((id) => g.agents[id].owner === 2 && !g.agents[id].agency),
  );
  const after = rivalBooks(g.agents);
  assert.deepEqual(after.volume, before.volume);
  assert.equal(
    after.counts[1][o.line] - before.counts[1][o.line],
    sale.ids.length,
  );
  const saved = serializeGame(g);
  assert.ok(!act(g, { kind: "accept", id: 3 }));
  assert.ok(!act(g, { kind: "decline", id: 3 }));
  assert.equal(serializeGame(g), saved);
});

test("a counterbid that ends talks releases first refusal to the rival exactly once", () => {
  const g = playTo(6, 180),
    o = g.offers[3];
  assert.ok(act(g, { kind: "counterPartner", id: 3, cuts: { price: 60 } }));
  assert.equal(o.deal.response, "withdrawn");
  assert.equal(o.sale?.outcome, "rival");
  assert.ok(
    o.sale!.ids.every((i) => g.agents[i].owner === 2 && !g.agents[i].agency),
  );
  const settled = serializeGame(g);
  assert.ok(!act(g, { kind: "accept", id: 3 }));
  assert.equal(serializeGame(g), settled);
});

test("analysts need four observed reviews and due diligence to estimate a rival bid", () => {
  const g = playTo(11, 0);
  assert.ok(act(g, { kind: "staff", team: 3, delta: 1 }));
  while (g.day < 450 && !g.ending) tick(g);
  assert.equal(g.rivalReview?.observations, 4);
  assert.equal(rivalInterest(g, 3), null);
  assert.ok(act(g, { kind: "analyse", id: 3 }));
  while (g.offers[3].analysis && g.day < 569 && !g.ending) tick(g);
  assert.ok(g.offers[3].estimate);
  const saved = serializeGame(g);
  const interest = rivalInterest(g, 3);
  assert.equal(typeof interest, "boolean");
  assert.equal(serializeGame(g), saved);
  g.offers[3].loss = 0.1;
  assert.equal(rivalInterest(g, 3), interest);
  g.rivalReview!.observations = 3;
  assert.equal(rivalInterest(g, 3), null);
});

test("the 120-day exclusive window bars an earlier rival bid, including after reload", () => {
  const g = playTo(12, 299);
  const o = g.offers[3];
  assert.equal(o.state, "pending");
  assert.equal(o.sale?.outcome, null);
  assert.ok(o.sale!.ids.every((id) => g.agents[id].owner === 1));
  const other = deserializeGame(serializeGame(g));
  tick(g);
  tick(other);
  assert.equal(o.state, "lapsed");
  assert.equal(o.sale?.outcome, "rival");
  assert.equal(o.sale?.newsDay, 300);
  assert.equal(serializeGame(g), serializeGame(other));
  const waited = playTo(6, 300);
  assert.equal(waited.offers[3].sale?.outcome, "unsold");
  assert.equal(withdrawal(waited, 1), undefined);
});

test("a failed sale stays open to renewals and returns once with cheaper surviving policies", () => {
  const g = playTo(11, 450);
  const first = g.offers[3],
    sale = first.sale!;
  assert.ok(act(g, { kind: "decline", id: 3 }));
  assert.equal(sale.outcome, "unsold");
  assert.equal(withdrawal(g, 1), undefined);
  assert.ok(
    sale.ids.every((id) => !g.agents[id].agency && g.agents[id].owner === 1),
  );
  const other = deserializeGame("lz:" + LZ.compressToUTF16(serializeGame(g)));
  for (const run of [g, other]) {
    while (run.day < 719 && !run.ending) tick(run);
    assert.equal(run.offers[3].round, 1);
    tick(run);
  }
  assert.equal(serializeGame(g), serializeGame(other));
  const second = g.offers[3],
    retry = second.sale!;
  assert.equal(second.round, 2);
  assert.equal(second.state, "pending");
  assert.equal(retry.outcome, null);
  assert.equal(second.line, first.line);
  assert.equal(retry.area, sale.area);
  assert.equal(retry.retry?.price, first.price);
  assert.ok(retry.ids.every((i) => sale.ids.includes(i)));
  assert.ok(second.policies >= 0.4 * first.policies);
  assert.ok(
    second.price / second.policies <= (0.75 * first.price) / first.policies,
  );
  assert.ok(
    second.price / second.premium <= (0.75 * first.price) / first.premium,
  );
  assert.ok(act(g, { kind: "decline", id: 3 }));
  assert.equal(retry.retryDay, 0);
  assert.equal(g.sellers[0].listed.length, 1);
});

test("an unsold portfolio cannot be refilled with new households for a retry", () => {
  const g = playTo(11, 450),
    o = g.offers[3];
  assert.ok(act(g, { kind: "decline", id: 3 }));
  while (g.day < 719 && !g.ending) tick(g);
  const ids = o.sale!.ids;
  for (const id of ids.slice(Math.floor(0.39 * ids.length)))
    g.agents[id].owner = -1;
  tick(g);
  assert.equal(o.sale!.retryDay, 0);
  assert.equal(g.offers[3].round, 1);
  assert.equal(g.offers[3].state, "declined");
});

test("the other carrier can refuse a cheap book when buying would breach the dominance limit", () => {
  const g = playTo(6, 180),
    o = g.offers[3];
  for (const a of g.agents)
    if (a.owner === 1 && !a.agency && g.rivalMarket.sole[a.line] !== 1)
      a.owner = 2;
  assert.ok(rivalBooks(g.agents).veritasShare < 0.3);
  o.price = 1;
  assert.ok(act(g, { kind: "decline", id: 3 }));
  assert.equal(o.sale?.outcome, "unsold");
  assert.equal(withdrawal(g, 1), undefined);
  assert.equal(g.rivalMarket.sole[o.line], 1);
});

test("a fixed log replays across a sale and review and resumes from plain and compressed saves", () => {
  const g = create(6);
  const logs: { kind: string; day: number; action: Action }[] = [];
  function decide(action: Action) {
    assert.ok(act(g, action));
    logs.push({ kind: "decision", day: g.day, action });
  }
  function advance(company: Game, day: number) {
    while (company.day < day && !company.ending) tick(company);
    assert.equal(company.day, day);
  }
  decide({ kind: "office", city: 1 });
  decide({ kind: "staff", team: 3, delta: 1 });
  advance(g, 180);
  decide({ kind: "decline", id: 3 });
  const saved = serializeGame(g);
  advance(g, 270);
  const played = replay({ seed: g.seed, day: g.day, logs }, { strict: true });
  assert.equal(serializeGame(played), serializeGame(g));
  for (const raw of [saved, "lz:" + LZ.compressToUTF16(saved)]) {
    const resumed = deserializeGame(raw);
    advance(resumed, g.day);
    assert.equal(serializeGame(resumed), serializeGame(g));
  }
});
