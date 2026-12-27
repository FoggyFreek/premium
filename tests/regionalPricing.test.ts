import assert from "node:assert/strict";
import test from "node:test";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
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

test("local edits, regional shifts and capped prices are replayable without changing old quotes", () => {
  const g = create(537);
  const logs: { day: number; kind: string; action: Action }[] = [];
  function decide(action: Action) {
    assert.ok(validAction(action));
    assert.ok(act(g, action));
    logs.push({ day: g.day, kind: "decision", action });
  }
  decide({ kind: "office", city: 0 });
  decide({ kind: "staff", team: 0, delta: 1 });
  const x = schedule(g.p, 3);
  x.base = 78;
  const draft = { ...x, ...changeRegion(x, 0, 1.1, "city") };
  const value = { ...draft, ...changeRegion(draft, 0, 0.9, "towns") };
  decide({ kind: "product", line: 3, value });
  decide({ kind: "rule", key: "reviewAll", value: 1 });
  for (let i = 0; i < 8; i++) tick(g);
  const request = g.desk.pending.find((q) => g.agents[q.agent].area === 0)!;
  assert.ok(request);
  const before = structuredClone(request);
  decide({ kind: "region", line: 3, area: 0, value: 1.15 });
  assert.deepEqual(g.products[3]!.localPrices?.[0], {
    city: 1.25,
    towns: 1.05,
  });
  decide({ kind: "region", line: 3, area: 0, value: 1.5 });
  assert.deepEqual(g.products[3]!.localPrices?.[0], { city: 1.5, towns: 1.4 });
  assert.deepEqual(request, before);
  decide({ kind: "decide", id: request.id, accept: true });
  assert.equal(g.agents[request.agent].premium, before.premium);
  assert.deepEqual(
    g.contracts[request.agent].localPrices,
    before.terms.localPrices,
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
