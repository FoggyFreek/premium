import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { campaignOutlook } from "../src/engine/campaignOutlook";
import { create, market, standard } from "../src/engine/model";
import {
  defaultPlan,
  quotePlan,
  shoppingChance,
} from "../src/engine/prevention";
import { replay } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { buyer, competition, opportunity } from "../src/engine/underwriting";
import { initiative } from "../src/engine/initiatives";
import { translator, setLanguage } from "../src/lib/i18n";

test("a partner-only forecast uses partner sales and renewal terms", () => {
  const g = create(23);
  act(g, { kind: "office", city: 0 });
  g.offers[0].arrives = 0;
  act(g, { kind: "accept", id: 0 });
  const forecast = (key: string) => {
    const plan = { ...defaultPlan(g, key), source: 1 };
    return campaignOutlook(g, plan, quotePlan(g, plan))!;
  };
  // Beyond the close-price window reputation cannot lift new sales.
  const average = market(g, g.offers[0].line);
  g.offers[0].base = average * 1.2;
  const loyalty = forecast("here");
  const outreach = forecast("local");
  assert.equal(loyalty.applications, 0);
  assert.ok(loyalty.renewals > outreach.renewals);
  assert.ok(outreach.applications > 0 && outreach.premium > 0);
  g.offers[0].base = average;
  assert.ok(forecast("here").applications > 0);
  g.offers[0].base = average * 1.5;
  for (const key of ["here", "local"]) {
    const closed = forecast(key);
    assert.equal(closed.applications, 0);
    assert.equal(closed.renewals, 0);
    assert.equal(closed.premium, 0);
  }
});

test("public workshops create shoppers even if only rivals have a product, including across replay", () => {
  const seed = 134;
  const plan = { ...defaultPlan(create(seed), "firstCover"), area: 0 };
  const logs = [
    { day: 0, kind: "decision", action: { kind: "office" as const, city: 0 } },
    { day: 0, kind: "decision", action: { kind: "prevent" as const, plan } },
  ];
  const control = replay({ seed, logs: logs.slice(0, 1), day: 56 });
  const g = replay({ seed, logs, day: 56 });
  const run = g.prevention[0];
  assert.ok(run.finished && run.credit > 0);
  assert.equal(g.y.items.marketAwareness, run.spent);
  assert.equal(g.awareness, undefined);
  const converted = g.agents.filter(
    (a) => a.owner > 0 && control.agents[a.id].owner < 0,
  );
  assert.ok(converted.length > 0);
  assert.ok(converted.every((a) => a.area === 0));
  assert.equal(run.half, 12);
  const shopper = g.agents.find(
    (a) => a.owner < 0 && a.area === 0 && a.id % 365 > 140,
  )!;
  const lift = shoppingChance(g, shopper) - g.p.populationGrowth;
  assert.ok(lift > 0);
  assert.equal(
    shoppingChance(g, { ...shopper, area: 1 }),
    g.p.populationGrowth,
  );
  assert.equal(shoppingChance(g, { ...shopper, owner: 1 }), 1);
  for (let d = 0; d < 84; d++) tick(g);
  assert.ok(
    Math.abs(shoppingChance(g, shopper) - g.p.populationGrowth - lift / 2) <
      1e-10,
  );
  const played = replay({ seed, logs, day: 140 });
  assert.deepEqual(played.prevention, g.prevention);
  assert.deepEqual(
    played.agents.map((a) => a.owner),
    g.agents.map((a) => a.owner),
  );
});

test("sponsor trust changes only campaign-driven shopping and previews weight that share", () => {
  const g = create(23);
  act(g, { kind: "office", city: 0 });
  const plan = defaultPlan(g, "firstCover");
  const q = quotePlan(g, plan);
  assert.equal(q.total, 25340);
  assert.equal(q.peak * initiative.firstCover.acquisition!, 2);
  act(g, { kind: "prevent", plan });
  for (let d = 0; d < 56; d++) tick(g);
  const a = g.agents.find(
    (a) => a.owner < 0 && a.owns[0] && a.line === 0 && !a.agency,
  )!;
  const product = standard(g.p, 0);
  const market = competition(g, 0);
  // Outside the ordinary price comparison window, isolate sponsor trust.
  const price = market.average * 1.2;
  const shopping = shoppingChance(g, a);
  assert.ok(shopping > g.p.populationGrowth);
  const neutral = buyer(g, a, product, market, 50).probability(price);
  assert.ok(neutral > 0 && neutral < 1);
  for (const rep of [0, 50, 100]) {
    const { probability } = buyer(g, a, product, market, rep);
    const ordinary = probability(price, 0, false);
    const induced = probability(price, 0, true);
    assert.equal(ordinary, neutral);
    assert.equal(Math.sign(induced - ordinary), Math.sign(rep - 50));
    assert.equal(probability(market.average * 1.6, 0, true), 0);
    const expected =
      g.p.populationGrowth * ordinary +
      (shopping - g.p.populationGrowth) * induced;
    assert.ok(Math.abs(probability(price) * shopping - expected) < 1e-12);
    for (const owner of [0, 1]) {
      const quote = buyer(g, { ...a, owner }, product, market, rep);
      assert.equal(
        quote.probability(price, 0, true),
        quote.probability(price, 0, false),
      );
    }
  }
});

test("drafts leave the book and RNG alone and distinguish interest, conversion and renewal", (t) => {
  const g = create(23);
  act(g, { kind: "office", city: 0 });
  const p = defaultPlan(g, "discover");
  assert.ok(quotePlan(g, { ...p, source: 1 }).error);
  assert.equal(quotePlan(g, p).count, g.p.population);
  const empty = campaignOutlook(g, p, quotePlan(g, p))!;
  assert.ok(empty.shoppers > 0);
  assert.equal(empty.applications, 0);
  assert.equal(empty.canSell, false);
  act(g, { kind: "staff", team: 0, delta: 1 });
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  for (let d = 0; d < 150; d++) tick(g);
  // Move away from fully saturated renewals.
  act(g, {
    kind: "product",
    line: 0,
    value: {
      ...standard(g.p, 0),
      base: Math.round(Math.max(g.rivals[0][0], g.rivals[1][0]) * 1.15),
    },
  });
  const before = JSON.stringify(g);
  const forecast = (key: string, budget = 1) => {
    const plan = { ...defaultPlan(g, key), budget };
    return campaignOutlook(g, plan, quotePlan(g, plan))!;
  };
  const normal = forecast("discover");
  assert.ok(normal.canSell);
  assert.ok(normal.applications > 0 && normal.premium > 0);
  assert.ok(forecast("discover", 3).shoppers > normal.shoppers);
  assert.ok(forecast("firstCover").shoppers > normal.shoppers);
  assert.equal(forecast("local").shoppers, 0);
  assert.ok(forecast("here").renewals > normal.renewals);
  assert.equal(JSON.stringify(g), before);
  act(g, { kind: "prevent", plan: defaultPlan(g, "discover") });
  for (let d = 0; d < 56; d++) tick(g);
  const product = g.products[0]!;
  const live = opportunity(g, 0, product);
  const base = opportunity({ ...g, prevention: [] }, 0, product);
  assert.ok(live.expectedQuotes > base.expectedQuotes);
  assert.equal(live.reachable, base.reachable);
  assert.equal(live.awareness, false);
  t.after(() => setLanguage("en"));
  setLanguage("nl");
  assert.match(
    translator("prevention")("Your First Policy · Completed"),
    /Je eerste polis · Afgerond/,
  );
  assert.match(
    translator("prevention")("Discover the Value of Insurance · Started"),
    /Ontdek de waarde van verzekeren/,
  );
});
