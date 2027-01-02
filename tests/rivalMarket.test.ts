import test from "node:test";
import assert from "node:assert/strict";
import { M, newMonth } from "../src/engine/analytics";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import { replay } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { create, defaults, standard, world } from "../src/engine/model";
import { foundations } from "../src/engine/rivalHistory";
import {
  entryThresholds,
  initialCatalogue,
  newRivalMarket,
  reviewEntries,
  rivalBooks,
} from "../src/engine/rivalMarket";
import { repriceRivals, rivalHeadline } from "../src/engine/rivalReview";
import { rivalOptions, rivalStrategy, rivalTerms } from "../src/engine/rivals";
import { renewPolicies } from "../src/engine/renewals";
import { opportunity } from "../src/engine/underwriting";
import { serializeGame, deserializeGame } from "../src/stores/save";
import { paperDue } from "../src/engine/marketNews";

test("the first launch replays from a fixed log and only changes future quotes", () => {
  const seed = 839541406,
    g = create(seed);
  const action = { kind: "office", city: 1 } as const;
  assert.ok(act(g, action));
  while (g.day < 179 && !g.ending) tick(g);
  assert.equal(g.rivalMarket.sole[3], 2);
  assert.equal(g.rivalMarket.priceStreak[3], 1);
  tick(g);
  assert.equal(g.rivalMarket.sole[3], 0);
  assert.ok(
    g.rivalReview?.moves.some(
      (m) => m.kind === "enterPrice" && m.line === 3 && m.rival === 1,
    ),
  );
  const played = replay(
    { seed, day: g.day, logs: [{ day: 0, kind: "decision", action }] },
    { strict: true },
  );
  assert.equal(serializeGame(played), serializeGame(g));
});

test("seeded founding dates, protected products and distinct home markets leave at least fifteen trading years", () => {
  const sizes = new Set<number>();
  for (let seed = 1; seed <= 128; seed++) {
    const [a, b] = foundations(seed);
    assert.notEqual(a.year, b.year);
    assert.notEqual(a.home, b.home);
    assert.ok([a, b].every((f) => 1995 <= f.year && f.year <= 2010));
    const cat = initialCatalogue(seed);
    sizes.add(cat.filter(Boolean).length);
    assert.equal(cat[0], 0);
    assert.equal(cat[6], 0);
    assert.ok(cat.includes(1) && cat.includes(2));
  }
  assert.deepEqual([...sizes].sort(), [2, 3, 4]);
  const g = create(36489);
  assert.deepEqual(
    foundations(g.seed).map((f) => f.year),
    [1999, 1995],
  );
  assert.deepEqual(g.rivalMarket.launches, [
    { rival: 2, line: 5, reason: "price", review: -53 },
  ]);
  assert.deepEqual(g.rivalMarket.sole, [0, 2, 2, 0, 0, 0, 0, 1]);
  assert.ok(Math.abs(rivalBooks(g.agents).veritasShare - 0.62339) < 0.00001);
  assert.deepEqual(rivalBooks(create(g.seed).agents), rivalBooks(g.agents));
  assert.notDeepEqual(g.rivalMarket.sole, create(42).rivalMarket.sole);
});

test("one carrier backs every exclusive policy, including neutral partners, without competing for the other's business", () => {
  const g = create(42);
  for (const a of g.agents) {
    const owner = g.rivalMarket.sole[a.line];
    if (!owner || !a.owns[a.line]) continue;
    if (a.owner > 0) assert.equal(a.owner, owner);
    assert.equal(rivalOptions(g, a).competitor, owner);
    assert.equal(rivalTerms(g, 3 - owner, a.line).offered, false);
  }
  const line = g.rivalMarket.sole.indexOf(1);
  const draft = standard(g.p, line);
  const saved = serializeGame(g);
  const exclusive = opportunity(g, line, draft).expectedPolicies;
  assert.equal(serializeGame(g), saved);
  g.rivalMarket.sole[line] = 0;
  assert.ok(exclusive > opportunity(g, line, draft).expectedPolicies);
});

test("a sustained price spike takes priority over size, with a four-review cooldown and a dominance guard", () => {
  const m = newRivalMarket(42);
  m.sole = [0, 1, 1, 1, 1, 0, 0, 0];
  const volume = [1, 10, 20, 30, 40, 1, 1, 1];
  const premium = world.lines.map(() => 0);
  const review = (q: number, v = 0.8) =>
    reviewEntries(m, 42, q, v, volume, [premium, world.lines.map(() => 0)]);
  const { share, premium: limit } = entryThresholds(rivalStrategy(42, 2));
  assert.ok(share >= 0.6 && share <= 0.7 && limit >= 0.125 && limit <= 0.205);
  premium[1] = limit + 0.01;
  assert.deepEqual(review(1, 0.5), []);
  premium[1] = 0;
  assert.deepEqual(review(2, 0.5), []);
  premium[1] = limit + 0.01;
  assert.deepEqual(review(3), []);
  assert.deepEqual(review(4), [
    { rival: 2, line: 1, review: 4, reason: "price" },
  ]);
  for (let q = 5; q <= 7; q++) assert.deepEqual(review(q), []);
  assert.deepEqual(review(8), [
    { rival: 2, line: 4, review: 8, reason: "share" },
  ]);
  premium[2] = 0.35;
  for (let q = 9; q <= 13; q++) assert.deepEqual(review(q, 0.4), []);
  assert.equal(m.sole[2], 1);
});

test("a challenger enters through quotes, then undercuts the strongest shared book after the cooldown", () => {
  const g = create(42, { ...defaults, cycle: 0 });
  act(g, { kind: "office", city: 0 });
  g.rivalMarket = newRivalMarket(g.seed);
  g.rivalMarket.sole.fill(0);
  g.rivalMarket.sole[3] = 1;
  for (const a of g.agents) if (a.owner > 0) a.owner = 1;
  const before = rivalBooks(g.agents);
  const review = () => {
    g.day += g.p.reprice;
    repriceRivals(g);
    return g.rivalReview!.moves;
  };
  assert.ok(!review().some((m) => m.kind === "enterShare"));
  const saved = serializeGame(g);
  const entry = review().find((m) => m.kind === "enterShare");
  assert.ok(entry && entry.rival === 2 && entry.line === 3);
  assert.equal(g.rivalMarket.sole[3], 0);
  assert.ok(g.rivals[1][3] < g.rivals[0][3]);
  assert.ok(paperDue(g) && g.news.includes(rivalHeadline(entry)));
  assert.deepEqual(rivalBooks(g.agents), before);
  for (const raw of [saved, "lz:" + LZ.compressToUTF16(saved)]) {
    const resumed = deserializeGame(raw);
    resumed.day += resumed.p.reprice;
    repriceRivals(resumed);
    assert.equal(serializeGame(resumed), serializeGame(g));
  }
  for (let q = 0; q < 3; q++)
    assert.ok(!review().some((m) => m.kind === "challenge"));
  const move = review().find((m) => m.kind === "challenge");
  assert.ok(
    move &&
      move.rival === 2 &&
      move.after < move.before &&
      move.after < g.rivals[0][move.line],
  );
  assert.ok(!review().some((m) => m.kind === "challenge"));
});

test("an unsuccessful player offer preserves competitive incumbents and lets some households shop", () => {
  const g = create(42);
  g.products[0] = { ...standard(g.p, 0), base: 1e6 };
  g.rivals[0][0] = 101;
  g.rivals[1][0] = 98;
  const pool = g.agents.filter(
    (a) => a.owner === 1 && !a.agency && a.line === 0,
  );
  for (let i = 0; i < 365; i++) renewPolicies(g, i);
  const retained = pool.filter((a) => a.owner === 1).length;
  assert.ok(retained > pool.length * 0.75 && retained < pool.length);
  g.rivals[0][0] = 140;
  for (let i = 0; i < 365; i++) renewPolicies(g, i);
  assert.ok(pool.every((a) => a.owner === 2));
});

test("Veritas enters Bike only after substantial share and two profitable periods", () => {
  const g = create(36489, { ...defaults, cycle: 0 });
  const line = 2;
  g.products[line] = standard(g.p, line);
  g.months = Array.from({ length: 6 }, (_, i) => {
    const m = newMonth(i);
    m.l[line]![M.earned][0] = 100;
    m.l[line]![M.exposure][0] = 1;
    m.l[line]![M.claimed][0] = 75;
    m.c = 20;
    return m;
  });
  const review = () => {
    g.day += g.p.reprice;
    repriceRivals(g);
    return g.rivalReview!.moves.find((m) => m.kind === "enterProfit");
  };
  g.lines[line].active = 10;
  assert.equal(review(), undefined);
  const competitors =
    (rivalBooks(g.agents).volume[line] * g.p.population) / g.agents.length;
  g.lines[line].active = Math.ceil(competitors / 19);
  g.months[0].c = 40;
  assert.equal(review(), undefined);
  g.months[0].c = 20;
  g.months[5].l[line]![M.claimed][0] = 99;
  assert.equal(review(), undefined);
  g.months[5].l[line]![M.claimed][0] = 75;
  assert.equal(g.rivalMarket.sole[line], 2);
  const before = rivalBooks(g.agents);
  const launch = review();
  assert.ok(launch && launch.rival === 1 && launch.line === line);
  assert.equal(g.rivalMarket.sole[line], 0);
  assert.deepEqual(rivalBooks(g.agents), before);
  assert.equal(review(), undefined);
});
