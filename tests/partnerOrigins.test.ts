import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import { expectation } from "../src/engine/analytics";
import {
  costPressure,
  economicHistory,
  economicYear,
} from "../src/engine/economy";
import {
  create,
  defaults,
  market,
  marketFrequency,
  people,
  world,
} from "../src/engine/model";
import { sellerBook } from "../src/engine/partnerOrigins";
import {
  partnerBook,
  partnerTerms,
  publishOffer,
} from "../src/engine/partners";
import { republic } from "../src/engine/republic";
import { tick } from "../src/engine/tick";

const study = world.partners.findIndex((p) => p.name === "StudyGo");

test("StudyGo earns its opening customers and cannot recover lost demand by increasing group size", () => {
  const [cheap, normal, expensive] = [0.03, 0.06, 0.09].map(
    (freq3) => create(3, { ...defaults, cycle: 0, freq3 }).offers,
  );
  const [a, b, c] = [cheap[study], normal[study], expensive[study]];
  assert.ok(a.base < b.base && b.base < c.base);
  assert.ok(a.members > b.members && b.members > c.members);
  assert.equal(a.count, c.count);
  assert.ok(a.policies > b.policies && b.policies > c.policies);
  assert.ok(a.loss < b.loss && b.loss < c.loss && c.loss > 1);
  assert.ok(
    a.history.every((row, j) => row.tariffRatio < c.history[j].tariffRatio),
  );
  // Changing travel risk must not redraw any other seller's terms or book.
  for (const [i, o] of cheap.entries())
    if (i !== study) assert.deepEqual(o, expensive[i]);
});

test("price sensitivity changes take-up at the same historical tariffs", () => {
  const [relaxed, sensitive] = [-0.8, -3].map(
    (elasticity) =>
      create(1, { ...defaults, cycle: 0, elasticity }).offers[study],
  );
  for (const [j, row] of relaxed.history.entries()) {
    assert.ok(row.tariffRatio > 1);
    assert.equal(row.tariffRatio, sensitive.history[j].tariffRatio);
    assert.ok(row.policies > sensitive.history[j].policies);
  }
  assert.ok(relaxed.members > sensitive.members);
});

test("the archive indexes historical premiums and claims without manufacturing growth", () => {
  const seed = 23;
  const history = economicHistory(republic(seed), 0);
  const build = (scale: number) =>
    sellerBook(
      { rng: 123 },
      seed,
      defaults,
      people(seed, defaults),
      0,
      1,
      partnerTerms(1, 0),
      history.map((year) => ({
        ...year,
        index: scale * year.index,
        pressure: { ...year.pressure, lines: [] },
      })),
    );
  const original = build(1),
    discounted = build(0.5);
  for (const [i, row] of original.history.entries()) {
    const half = discounted.history[i];
    assert.ok(row.premium > 0);
    assert.equal(row.policies, half.policies);
    assert.equal(row.tariffRatio, half.tariffRatio);
    assert.ok(Math.abs(row.premium - 2 * half.premium) <= 1);
    assert.ok(Math.abs(row.claims - 2 * half.claims) <= 3);
  }
  assert.equal(original.premium, discounted.premium);
  assert.equal(original.policies, discounted.policies);
});

test("the last seller cohort is the actual transfer and diligence reflects the real claims exposure", () => {
  const g = create(23);
  act(g, { kind: "office", city: 0 });
  const o = g.offers[study];
  const history = structuredClone(o.history);
  const ask = o.price;
  while (g.day < o.arrives - 1 && !g.ending) tick(g);
  // Isolate inflation from the reputation discount on the day of sale.
  g.rep = 50;
  tick(g);
  assert.equal(g.period, 1);
  assert.equal(g.rep, 50);
  assert.equal(o.price, Math.round(ask * economicYear(g.seed, 1).index));
  assert.equal(o.history.at(-1)!.year, 2025);
  assert.ok(o.base < 1.5 * market(g, o.line));
  const members = g.agents.filter((a) => a.agency === study + 1);
  const risk = marketFrequency(g.seed, o.line, g.period);
  const terms = partnerTerms(o.base, study);
  const cost = members.reduce(
    (sum, a) =>
      sum + expectation(g.p, a, terms, risk).cost.reduce((s, v) => s + v, 0),
    0,
  );
  assert.ok(
    Math.abs(
      o.loss * o.premium - o.count * cost * (1 + costPressure(g, o.line) / 100),
    ) < 1e-6,
  );
  assert.ok(act(g, { kind: "accept", id: study }));
  const sold = partnerBook(g, study);
  assert.deepEqual(o.history, history);
  assert.equal(sold.policies, history.at(-1)!.policies);
  assert.ok(Math.abs(sold.premium - o.premium) < 1e-6);
  assert.deepEqual(
    g.book,
    members.map((a) => a.id),
  );
});

test("neither future economic data nor buyer reputation rewrite a seller's history", () => {
  const g = create(23);
  economicHistory(republic(g.seed), 15);
  const other = create(23);
  assert.deepEqual(g.offers, other.offers);
  for (const [i, o] of g.offers.entries()) {
    if (world.partners[i].rival) continue;
    const arrivalYear = 2025 + Math.floor((o.arrives - 1) / 365);
    assert.equal(o.history.at(-1)!.year, arrivalYear - 1);
    assert.equal(o.history.at(-1)!.policies, o.policies);
    assert.ok(
      o.history.every((row) => row.tariffRatio > 0 && row.tariffRatio < 1.5),
    );
    g.day = o.arrives;
    g.period = Math.floor((g.day - 1) / 365);
    g.rep = 100;
    publishOffer(g, i);
    assert.deepEqual(o.history, other.offers[i].history);
    assert.equal(o.members, other.offers[i].members);
  }
});

test("every world has its own version of each seller, and its track record shows it", () => {
  const worlds = Array.from(
    { length: 40 },
    (_, i) => create((7001 + Math.imul(i, 0x9e3779b1)) >>> 0).offers,
  );
  const mean = (list: number[]) =>
    list.reduce((a, b) => a + b, 0) / list.length;
  let matching = 0,
    spread = 0;
  for (const [i, partner] of world.partners.entries()) {
    if (partner.rival) continue;
    const books = worlds.map((offers) => offers[i]);
    // Bold prices never price a seller out of its own market.
    assert.ok(
      books.every((o) => o.members > 0 && o.base > 0),
      partner.name,
    );
    const losses = books.map((o) => o.loss).sort((a, b) => a - b);
    spread +=
      (losses[35] - losses[4]) / world.partners.filter((p) => !p.rival).length;
    // Sellers with a worse record in recent years also hand over worse books.
    const record = books.map((o) => {
      const recent = o.history.slice(-3);
      return (
        recent.reduce((n, y) => n + y.claims, 0) /
        recent.reduce((n, y) => n + y.premium, 0)
      );
    });
    const middle = [...record].sort((a, b) => a - b)[20];
    const good = books.filter((_, j) => record[j] < middle),
      bad = books.filter((_, j) => record[j] >= middle);
    if (mean(good.map((o) => o.loss)) < mean(bad.map((o) => o.loss)))
      matching++;
  }
  assert.ok(spread > 0.28, String(spread));
  assert.equal(matching, world.partners.filter((p) => !p.rival).length);
  // A good name is no guarantee: some worlds have a better seller than LexAid.
  assert.ok(
    worlds.filter((offers) =>
      offers.slice(1).some((o) => o.members > 0 && o.loss < offers[0].loss),
    ).length >= 4,
  );
});
