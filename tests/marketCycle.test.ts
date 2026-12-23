import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { costPressure, economicYear } from "../src/engine/economy";
import { marketLevel, tightness } from "../src/engine/marketCycle";
import {
  marketMovers,
  marketPhase,
  rateOutlook,
  yearlyChange,
} from "../src/engine/marketOutlook";
import {
  create,
  defaults,
  market,
  marketBase,
  marketFrequency,
  standard,
  world,
} from "../src/engine/model";
import { agreementTerms, publishOffer } from "../src/engine/partners";
import { tick } from "../src/engine/tick";
import { opportunity } from "../src/engine/underwriting";
import { setLanguage, translator } from "../src/lib/i18n";
import { rankedSeed } from "../src/config/challenges";

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);
}
const seeds = Array.from(
  { length: 40 },
  (_, i) => (7001 + Math.imul(i, 0x9e3779b1)) >>> 0,
);

test("rivals follow the general index while temporary claims spikes stay local", () => {
  const g = create(72);
  g.period = 6;
  g.day = 6 * 365 + 1;
  const { index, pressure } = economicYear(g.seed, g.period);
  close(costPressure(g, 3) - costPressure(g, 1), pressure.points);
  for (const line of [3, 1]) {
    const risk = marketFrequency(g.seed, line, g.period);
    const frequency = Math.min(1.18, Math.max(0.88, 1 + 0.65 * (risk - 1)));
    const prior =
      g.p["rate" + line] * frequency * marketLevel(g.p, g.seed, line, g.day);
    close(marketBase(g.p, g.seed, line, g.period, g.day) / prior, index);
  }
  const offer = g.offers[0];
  const cycle = (day: number) =>
    1 + g.p.cycle * tightness(g.seed, offer.line, day);
  close(
    agreementTerms(g, 0).base / offer.base,
    (index * cycle(g.day)) / cycle(offer.arrives),
  );
});

test("each product has its own bounded market cycle and every world differs", () => {
  for (const seed of seeds)
    for (let line = 0; line < 8; line++) {
      const path = Array.from({ length: 80 }, (_, q) =>
        tightness(seed, line, q * 91),
      );
      assert.ok(path.every((n) => Math.abs(n) <= 1));
      // A ten-year game sees rates move, but never overnight.
      const decade = path.slice(0, 40);
      assert.ok(Math.max(...decade) - Math.min(...decade) > 0.8);
      path.slice(1).forEach((n, i) => assert.ok(Math.abs(n - path[i]) < 0.35));
      assert.equal(tightness(seed, line, 700), tightness(seed, line, 700));
    }
  const hardest = seeds.map((seed) =>
    world.lines
      .map((_, line) => tightness(seed, line, 100))
      .reduce((best, n, i, all) => (n > all[best] ? i : best), 0),
  );
  assert.ok(new Set(hardest).size >= 6);
});

test("companies started before this rule keep a flat market", () => {
  const { cycle, ...older } = defaults;
  assert.ok(cycle > 0);
  assert.equal(marketLevel(older, 211, 0, 3000), 1);
});

test("quarterly rates follow the cycle and reading them leaves the game untouched", () => {
  const g = create(91);
  act(g, { kind: "office", city: 2 });
  while (g.day < 720) tick(g);
  for (let line = 0; line < 8; line++) {
    const expected = marketLevel(g.p, g.seed, line, 720);
    const before = JSON.stringify(g);
    yearlyChange(g, line);
    rateOutlook(g, line);
    marketMovers(g);
    assert.equal(JSON.stringify(g), before);
    const frequency = market(g, line) / (g.p["rate" + line] * expected);
    assert.ok(frequency > 0.86 && frequency < 1.2, `${line}: ${frequency}`);
  }
});

test("both soft and hard markets remain on offer late in a long game", () => {
  for (const year of [1, 8, 13, 18]) {
    const phases = seeds.flatMap((seed) => {
      const g = create(seed);
      g.day = year * 365 + 100;
      g.period = year;
      return world.lines.map((_, line) => marketPhase(g, line));
    });
    for (const phase of ["Hard", "Balanced", "Soft"])
      assert.ok(
        phases.filter((x) => x === phase).length > 0.1 * phases.length,
        `${phase} in year ${year + 1}`,
      );
  }
});

test("only analysts forecast rates, and skilled teams come closer", () => {
  const error = (skill: number, period: number) => {
    let total = 0;
    for (const seed of seeds) {
      const g = create(seed);
      g.office = 0;
      g.period = period;
      g.day = g.period * 365 + 35;
      assert.equal(rateOutlook(g, 0), null);
      Object.assign(g.teams[3], { count: 1, skill, sick: 0, load: 0 });
      const forecast = rateOutlook(g, 0)!;
      const inflation = 1 + economicYear(seed, period).inflation / 100;
      const actual =
        (marketLevel(g.p, seed, 0, g.day + 365) * inflation) /
          marketLevel(g.p, seed, 0, g.day) -
        1;
      assert.ok(Math.abs(forecast.change - actual) <= forecast.margin);
      total += Math.abs(forecast.change - actual);
    }
    return total;
  };
  assert.ok(error(5, 1) < error(1, 1));
  assert.ok(error(5, 6) < error(1, 6));
});

test("rivals ignore a small discounter and answer a large one", () => {
  const rates = (policies: number) => {
    const g = create(42);
    act(g, { kind: "office", city: 0 });
    const base = Math.round(g.p.rate0 * 0.8);
    act(g, { kind: "product", line: 0, value: { ...standard(g.p, 0), base } });
    while (g.day < 89) tick(g);
    g.lines[0].active = policies;
    tick(g);
    return {
      rate: market(g, 0),
      war: g.news.some((n) => n.includes("Price war")),
    };
  };
  const small = rates(0),
    large = rates(defaults.population * defaults.priceWar);
  assert.ok(large.rate < small.rate * 0.95);
  assert.equal(small.war, false);
  assert.equal(large.war, true);
});

test("partner tariffs move with their market and keep the quoted loss in step", () => {
  const g = create(23);
  const o = g.offers[0];
  g.day = o.arrives;
  const { base, loss } = o;
  publishOffer(g, 0);
  const level = (day: number) => 1 + g.p.cycle * tightness(g.seed, o.line, day);
  close(o.base / base, level(o.arrives));
  close(loss / o.loss, level(o.arrives));
  const quoted = o.base;
  g.day += 800;
  close(
    agreementTerms(g, 0).base / quoted,
    (economicYear(g.seed, Math.floor((g.day - 1) / 365)).index * level(g.day)) /
      level(o.arrives),
  );
});

test("every ranked world opens with a choice of workable products", () => {
  for (const years of [5, 10, 20]) {
    const g = create(rankedSeed(years));
    act(g, { kind: "office", city: 2 });
    const workable = world.lines.filter((_, line) => {
      const x = { ...standard(g.p, line), base: market(g, line) * 1.15 };
      return opportunity(g, line, x).contribution > 150000;
    });
    assert.ok(workable.length >= 3, years + ": " + workable.join());
  }
});

test("market headlines render in Dutch", () => {
  const tr = translator("news");
  setLanguage("nl");
  try {
    assert.equal(
      tr("Economy · Weak demand · Annual inflation 0.88% · Review pricing"),
      "Economie · Zwakke vraag · Jaarinflatie 0,88% · Controleer je tarieven",
    );
    assert.equal(
      tr(
        "Temporary claims costs · Travel and Liability · +33 pp above general inflation since launch",
      ),
      "Tijdelijk hogere schadekosten · Reis en Aansprakelijkheid · +33 procentpunt boven de algemene inflatie sinds de start",
    );
    assert.equal(
      tr(
        "Market rates in one year · Car +14%, Liability -9% · Compare your prices",
      ),
      "Markttarieven in één jaar · Auto +14%, Aansprakelijkheid -9% · Vergelijk je tarieven",
    );
    assert.equal(
      tr("Price war · Rivals answer your low rates for Home contents"),
      "Prijzenoorlog · Concurrenten reageren op je lage tarieven voor Inboedel",
    );
  } finally {
    setLanguage("en");
  }
});
