import assert from "node:assert/strict";
import test from "node:test";
import {
  communityPlan,
  expansion,
  launchOutlook,
  manageConduct,
  negotiate,
  reviewPartnerPrice,
  reviewPrices,
  targetedPlan,
  tariff,
} from "../scripts/benchDecisions";
import { act } from "../src/engine/actions";
import { complaintFinding, inspectRecords } from "../src/engine/audit";
import { rankedSeed, startCompany } from "../src/engine/campaign";
import { schedule } from "../src/engine/coverage";
import {
  create,
  defaults,
  market,
  world,
  type Action,
} from "../src/engine/model";
import { reportedLoss } from "../src/engine/partnerDeals";
import { resolve } from "../src/engine/partners";
import { quotePlan } from "../src/engine/prevention";
import { productResearch } from "../src/engine/productResearch";
import { tick } from "../src/engine/tick";
import { serializeGame } from "../src/stores/save";

test("each licence compares fresh market drafts and only the forecast shown to the player", () => {
  const g = startCompany(
    { years: 3, name: "Lab", mode: "ranked" },
    rankedSeed(3),
    "test",
  );
  act(g, { kind: "office", city: 1 });
  const before = serializeGame(g);
  const options = launchOutlook(g, 0.85);
  assert.equal(serializeGame(g), before);
  assert.equal(options.length, world.lines.length);
  const [bike, liability, buildings] = options;
  assert.equal(bike.line, 2);
  assert.equal(liability.line, 7);
  assert.equal(g.rivalMarket.sole[liability.line], 1);
  assert.equal(buildings.line, 5);
  assert.equal(bike.base, Math.round(market(g, bike.line)));
  assert.equal(bike.change, 6);
  assert.equal(bike.score, Math.round(bike.contribution + bike.premium * 0.03));
  assert.ok(buildings.score < buildings.contribution);
  g.trends = [];
  assert.deepEqual(launchOutlook(g, 0.85), options);

  act(g, { kind: "product", line: bike.line, value: schedule(g.p, bike.line) });
  const next = launchOutlook(g, 0.85);
  assert.ok(next.every((o) => o.line !== bike.line));
  assert.equal(next[0].line, 5);
  assert.ok(next[0].premium < buildings.premium);
  g.rivals[0][buildings.line] = g.rivals[1][buildings.line] = 100;
  assert.notEqual(launchOutlook(g, 0.85)[0].line, buildings.line);
  g.day = 365 * g.p.years - 29;
  assert.ok(
    launchOutlook(g, 0.85).every(
      (o) => o.change === 0 && o.score === o.contribution,
    ),
  );
});

test("Founder conduct stops on visible regulator action and fresh complaints", () => {
  for (const practice of ["mislead", "deny"] as const) {
    const g = startCompany(
      { years: 3, name: "Lab", mode: "ranked" },
      rankedSeed(3),
      "test",
    );
    assert.ok(act(g, { kind: "office", city: 3 }));
    const review = () => {
      const actions: Action[] = [];
      manageConduct(g, practice, (a) => {
        assert.ok(act(g, a));
        actions.push(a);
      });
      return actions;
    };
    g.day = 364;
    assert.deepEqual(review(), []);
    g.day++;
    assert.deepEqual(review(), [
      { kind: "rule", key: practice, value: 1 },
      { kind: "rule", key: "hide", value: 1 },
    ]);
    g.day++;
    assert.deepEqual(review(), []);
    const { threshold } = complaintFinding(g);
    g.complaints = threshold;
    assert.equal(inspectRecords(g, "daily"), "Warning");
    assert.deepEqual(review(), [{ kind: "rule", key: practice, value: 0 }]);
    g.complaints += Math.ceil(threshold / 2) - 1;
    assert.deepEqual(review(), []);
    if (practice === "deny") g.complaints++;
    else g.step = 2;
    assert.deepEqual(review(), [{ kind: "rule", key: "hide", value: 0 }]);
    g.day = 730;
    assert.deepEqual(review(), []);
  }
});

test("price reviews trade the analyst's margin against demand without reading hidden losses", () => {
  const g = create(23);
  act(g, { kind: "office", city: 0 });
  g.offers[0].arrives = 1;
  tick(g);
  act(g, { kind: "accept", id: 0 });
  const o = g.offers[0];
  o.base = 1.8 * market(g, o.line);
  o.estimate = 0.35;
  const before = serializeGame(g);
  assert.equal(reviewPartnerPrice(g, 0), "expand");
  assert.equal(serializeGame(g), before);
  o.loss = 1.2;
  assert.equal(reviewPartnerPrice(g, 0), "expand");
  o.estimate = 0.75;
  assert.equal(reviewPartnerPrice(g, 0), "standard");
  o.base = 0.8 * market(g, o.line);
  assert.equal(reviewPartnerPrice(g, 0), "repair");
});

test("a tariff uses published trends and credible local reports without compounding past changes", () => {
  const g = create(537);
  act(g, { kind: "office", city: 3 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  const r = productResearch(g).lines[0];
  const prior = schedule(g.p, 0);
  prior.measures = ["proof-0"];
  const original = tariff(r, prior);
  assert.deepEqual(tariff(r, original), original);
  assert.deepEqual(original.measures, prior.measures);
  for (const rate of r.national) rate.change = 50;
  assert.ok(tariff(r, prior).base > original.base);
  const p = r.provinces[0];
  p.rates = structuredClone(r.national);
  p.loss = 1.5;
  p.claims = 2;
  assert.equal(tariff(r, prior).regions?.[0], 1);
  p.claims = 30;
  assert.ok(tariff(r, prior).regions![0] > 1);
  p.localRisk = { city: 1.3, towns: 0.9 };
  const split = tariff(r, prior, true);
  assert.deepEqual(split.localPrices?.[0], { city: 1.3, towns: 1.1 });
  assert.deepEqual(tariff(r, split, true), split);
  assert.equal(tariff(r, prior).localPrices, undefined);
});

test("counteroffers adjust after a refusal and leave signature and renewal to the player", () => {
  const g = create(23);
  const send = (a: Action) => act(g, a);
  send({ kind: "office", city: 1 });
  g.offers[0].arrives = 1;
  tick(g);
  const o = g.offers[0];
  o.estimate = reportedLoss(o);
  const services = resolve(world.partners[0]);
  const ask = o.deal.fees.distribution;
  negotiate(o, 0, services, 5, send);
  assert.equal(o.deal.bids.length, 2);
  assert.equal(o.deal.response, "accepted");
  assert.equal(o.state, "pending");
  assert.ok(o.deal.fees.distribution < ask);
  send({ kind: "accept", id: 0, services });
  send({ kind: "staff", team: 1, delta: 2 });
  while (g.day < 366 && !g.ending) tick(g);
  assert.ok(o.deal.renewal);
  o.deal.renewal.reputation = 30;
  negotiate(o, 0, o.services, 4, send);
  assert.equal(o.deal.bids.length, 0);
  o.deal.renewal.reputation = 70;
  negotiate(o, 0, o.services, 4, send);
  assert.ok(o.deal.bids.length > 0);
  assert.ok(o.deal.bids.every((b) => !b.price));
  assert.ok(o.deal.renewal);
});

test("the expansion review waits for profit, staff and time to recover the investment", () => {
  const g = create(36489);
  act(g, { kind: "office", city: 1 });
  for (const line of world.lines.keys())
    act(g, { kind: "product", line, value: schedule(g.p, line) });
  const targets = [2, 0, 2, 2];
  assert.equal(expansion(g, targets), undefined);
  g.y.premium = 300000;
  assert.equal(expansion(g, targets), undefined);
  act(g, { kind: "staff", team: 1, delta: 3 });
  const order = expansion(g, targets);
  assert.ok(order);
  act(g, order);
  assert.equal(expansion(g, targets), undefined);
  g.offices[order.area].opens = 0;
  g.day = g.p.years * 365 - 90;
  assert.equal(expansion(g, targets), undefined);
});

test("research and campaign previews use reported losses, available funds and slots without state changes", () => {
  const g = create(36489, { ...defaults, turnover: 0, rdIncident: 0 });
  act(g, { kind: "office", city: 1 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  act(g, { kind: "staff", team: 1, delta: 3 });
  for (const line of world.lines.keys())
    act(g, { kind: "product", line, value: schedule(g.p, line) });
  assert.equal(targetedPlan(g), undefined);
  while (g.day < 365 && !g.ending) tick(g);
  const saved = serializeGame(g);
  const actions: Action[] = [];
  reviewPrices(g, (a) => actions.push(a));
  assert.ok(
    actions.some(
      (a) => a.kind === "product" && a.value?.regions?.some((v) => v !== 1),
    ),
  );
  assert.ok(
    actions.every((a) => a.kind !== "product" || !a.value?.localPrices),
  );
  const plan = targetedPlan(g);
  assert.ok(plan);
  const q = quotePlan(g, plan);
  assert.ok(!q.error && q.saved > q.total);
  const local = communityPlan(g);
  assert.ok(local && local.area >= 0);
  assert.equal(serializeGame(g), saved);
  act(g, { kind: "prevent", plan });
  act(g, { kind: "prevent", plan: local });
  assert.equal(g.prevention.length, 2);
  assert.equal(targetedPlan(g), undefined);
  g.rep = 80;
  assert.equal(communityPlan(g), undefined);
});
