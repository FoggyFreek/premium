import assert from "node:assert/strict";
import test from "node:test";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import { blank, cellsOf, newMonth } from "../src/engine/analytics";
import { groupKey, packGroups } from "../src/engine/cohorts";
import { pricingStudy } from "../src/engine/pricingResearch";
import { researchOptions } from "../src/engine/studies";
import { schedule, selectTerms } from "../src/engine/coverage";
import {
  changeRegion,
  create,
  defaults,
  effectiveBase,
  market,
  quote,
  world,
  type Action,
} from "../src/engine/model";
import { replay } from "../src/engine/replay";
import { republic } from "../src/engine/republic";
import { tick } from "../src/engine/tick";
import { buyer, competition, opportunity } from "../src/engine/underwriting";
import { validAction } from "../src/engine/validAction";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("only player rates change otherwise identical quotes across the country", () => {
  const g = create(36489);
  const line = 2;
  const x = schedule(g.p, line);
  const { sites, basis } = republic(g.seed);
  const person = g.agents.find((a) => a.line === line)!;
  const flat = quote(g.p, x, person);
  const regional = { ...x, regions: [1.1, 0.9, 1, 1.2] };
  const split = { ...regional, localPrices: { 0: { city: 1.2, towns: 0.95 } } };
  for (const { id, area, kind } of sites) {
    const city = kind === "city";
    const a = { ...person, site: id, area, city, ratings: basis[id] };
    assert.equal(quote(g.p, x, a), flat);
    const factor = regional.regions[area];
    assert.ok(Math.abs(quote(g.p, regional, a) - flat * factor) < 1e-8);
    const adjusted = area === 0 ? (city ? 1.2 : 0.95) : factor;
    assert.ok(Math.abs(quote(g.p, split, a) - flat * adjusted) < 1e-8);
  }
});

test("city prices apply only to capitals and outskirts include towns and villages", () => {
  const g = create(537);
  act(g, { kind: "office", city: 0 });
  const { sites } = republic(g.seed);
  const x = { ...schedule(g.p, 0), base: market(g, 0) };
  const draft = { ...x, localPrices: { 0: { city: 1.5, towns: 0.8 } } };
  const start = serializeGame(g);
  const marketRates = competition(g, 0);
  const seen = new Set<string>();
  for (const a of g.agents) {
    if (a.line !== 0) continue;
    const site = sites[a.site];
    const factor = a.area !== 0 ? 1 : site.kind === "city" ? 1.5 : 0.8;
    if (a.area === 0) seen.add(site.kind);
    assert.ok(
      Math.abs(quote(g.p, draft, a) - quote(g.p, x, a) * factor) < 1e-8,
    );
    const flat = { ...x, regions: world.cities.map(() => factor) };
    const demand = buyer(g, a, draft, marketRates).probability(x.base);
    assert.equal(demand, buyer(g, a, flat, marketRates).probability(x.base));
    if (factor === 1.5) assert.equal(demand, 0);
  }
  assert.deepEqual(seen, new Set(["city", "town", "village"]));
  const locals = sites.filter((s) => s.area === 0);
  const share =
    locals.find((s) => s.kind === "city")!.pop /
    locals.reduce((n, s) => n + s.pop, 0);
  assert.ok(
    Math.abs(
      effectiveBase(draft, g.seed) -
        x.base * (1 + world.cities[0].share * (0.7 * share - 0.2)),
    ) < 1e-8,
  );
  assert.notEqual(
    opportunity(g, 0, draft).expectedPremium,
    opportunity(g, 0, x).expectedPremium,
  );
  assert.equal(serializeGame(g), start);
});

test("optional cover decisions use the local factor on the extra premium", () => {
  const g = create(537);
  const x = schedule(g.p, 3);
  x.modules[2].mode = "optional";
  x.modules[2].price = 8;
  const draft = { ...x, localPrices: { 0: { city: 1.5, towns: 0.7 } } };
  let different = 0;
  for (const a of g.agents) {
    if (a.line !== 3 || a.area !== 0) continue;
    const held = selectTerms(g.p, draft, a).modules;
    const flat = { ...x, regions: [a.city ? 1.5 : 0.7] };
    assert.deepEqual(held, selectTerms(g.p, flat, a).modules);
    if (held?.length !== selectTerms(g.p, x, a).modules?.length) different++;
  }
  assert.ok(different > 0);
});

test("provincial comparisons require enough claims on both sides and compare rates, not volume", () => {
  const m = newMonth(0);
  const key = (area: number) =>
    groupKey(0, cellsOf({ line: 0, area, age: 30, channel: 0, segment: 0 }));
  function compare(claims: number, exposure: number, amount: number) {
    m.groups = packGroups({
      [key(0)]: [10000, 100, 100, 0, 0, 10, 5000, 10, 5000, 0, 0],
      [key(1)]: [
        exposure * 100,
        exposure,
        100,
        0,
        0,
        claims,
        amount,
        10,
        5000,
        0,
        0,
      ],
    });
    return pricingStudy([m], blank(0));
  }
  assert.equal(compare(7, 100, 9000), undefined);
  assert.equal(compare(20, 200, 10000), undefined);
  assert.equal(compare(11, 100, 5500), undefined);
  assert.equal(compare(12, 100, 6000)?.metric, "frequency");
  assert.equal(compare(10, 100, 6000)?.metric, "severity");
  assert.equal(compare(11, 100, 6050)?.metric, "loss");
  assert.equal(pricingStudy([m], { ...blank(0), area: 2 }), undefined);
});

test("province rates work at launch without staff or discoveries", () => {
  const g = create(537);
  assert.ok(act(g, { kind: "office", city: 0 }));
  assert.ok(
    act(g, {
      kind: "product",
      line: 0,
      value: { ...schedule(g.p, 0), regions: [1.1, 1, 1, 1] },
    }),
  );
  assert.ok(act(g, { kind: "region", line: 0, area: 1, value: 0.9 }));
  assert.deepEqual(g.products[0]?.regions, [1.1, 0.9, 1, 1]);
  assert.deepEqual(g.unlocked, []);
  assert.equal(g.insights, 0);
});

test("local edits, regional shifts and capped prices are replayable without changing old quotes", () => {
  const g = create(538);
  const logs: { day: number; kind: string; action: Action }[] = [];
  function decide(action: Action) {
    assert.ok(validAction(action));
    assert.ok(act(g, action));
    logs.push({ day: g.day, kind: "decision", action });
  }
  decide({ kind: "office", city: 0 });
  decide({ kind: "staff", team: 0, delta: 1 });
  decide({ kind: "staff", team: 3, delta: 1 });
  decide({
    kind: "product",
    line: 0,
    value: { ...schedule(g.p, 0), base: 650 },
  });
  const adjust: Action = { kind: "region", line: 0, area: 0, value: 1.1 };
  function refused(action: Action) {
    const before = serializeGame(g);
    assert.equal(act(g, action), false);
    assert.equal(serializeGame(g), before);
  }
  const x = schedule(g.p, 3);
  x.base = 78;
  const draft = { ...x, ...changeRegion(x, 0, 1.1, "city") };
  const value = { ...draft, ...changeRegion(draft, 0, 0.9, "towns") };
  refused({ kind: "product", line: 3, value });
  for (let i = 0; i < 151; i++) tick(g);
  const before = serializeGame(g);
  const order = pricingStudy(g.months, blank(0))!;
  assert.ok(order);
  assert.equal(serializeGame(g), before);
  const bypass = { ...order, topic: "local-pricing" };
  assert.equal(validAction(bypass), false);
  refused(bypass);
  decide(order);
  decide(adjust);
  refused({ kind: "product", line: 3, value });
  while (g.day < g.studies[0].due) tick(g);
  assert.deepEqual(g.unlocked, ["local-pricing"]);
  assert.equal(g.insights, 1);
  assert.deepEqual(researchOptions(g, g.studies[0]), []);
  refused(bypass);
  decide({ kind: "product", line: 3, value });
  decide({ kind: "rule", key: "reviewAll", value: 1 });
  for (let i = 0; i < 8; i++) tick(g);
  const request = g.desk.pending.find(
    (q) => g.agents[q.agent].area === 0 && g.agents[q.agent].line === 3,
  )!;
  assert.ok(request);
  const original = structuredClone(request);
  decide({ kind: "region", line: 3, area: 0, value: 1.15 });
  assert.deepEqual(g.products[3]!.localPrices?.[0], {
    city: 1.25,
    towns: 1.05,
  });
  decide({ kind: "region", line: 3, area: 0, value: 1.5 });
  assert.deepEqual(g.products[3]!.localPrices?.[0], { city: 1.5, towns: 1.4 });
  assert.deepEqual(request, original);
  decide({ kind: "decide", id: request.id, accept: true });
  assert.equal(g.agents[request.agent].premium, original.premium);
  assert.deepEqual(
    g.contracts[request.agent].localPrices,
    original.terms.localPrices,
  );
  const raw = serializeGame(g);
  const copy = replay({ seed: g.seed, day: g.day, logs }, { strict: true });
  for (const company of [
    copy,
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
  ]) {
    assert.equal(serializeGame(company), raw);
    assert.equal(
      company.agents[request.agent].city,
      g.agents[request.agent].city,
    );
  }
});

test("invalid local prices leave the company untouched and fail replay validation", () => {
  const g = create(537, { ...defaults, samples: 100 });
  act(g, { kind: "office", city: 0 });
  const start = serializeGame(g);
  for (const localPrices of [
    { 0: { city: 1.01, towns: 1 } },
    { 0: { city: 1, towns: 0.6 } },
    { 4: { city: 1, towns: 1 } },
    { 0: { city: 1 } },
    { 0: { city: 1, towns: 1, extra: true } },
    { 0: null },
    [],
  ]) {
    const action = {
      kind: "product",
      line: 0,
      value: { ...schedule(g.p, 0), localPrices },
    };
    assert.equal(validAction(action), false);
    assert.equal(act(g, action as Action), false);
    assert.equal(serializeGame(g), start);
  }
});
