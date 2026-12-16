import {
  createMarketNews,
  marketBulletin,
  paperDue,
} from "../src/engine/marketNews";
import test from "node:test";
import assert from "node:assert/strict";
import { create, defaults, events, normal, world, capital, required, standard, buyLimit, equities } from "../src/engine/model";
import {
  marketAdvice,
  regularMove,
  reportDays,
  movement,
  restoreMarkets,
  consultantTeam,
  salary,
} from "../src/engine/markets";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";

test("sector limits, capital charges and round-trip costs apply to bulk orders", () => {
  const g = company(), cash = g.cash, reserve = required(g);
  act(g, {kind:"trade",sector:4,amount:1e9});
  const value = g.stocks[4].price * g.stocks[4].units;
  assert.ok(Math.abs(value - capital(g) * 0.15) < 1e-6);
  assert.ok(Math.abs(required(g) - reserve - value * 0.15) < 1e-6);
  assert.ok(buyLimit(g,4) < 1e-6);
  act(g, {kind:"trade",sector:4,amount:-1e9});
  assert.ok(Math.abs(cash - g.cash - value * 0.008) < 1e-6);
  // Isolate the equity constraint before adding bonds or exhausting cash.
  for (let sector = 1; sector < g.stocks.length; sector++)
    act(g, {kind:"trade",sector,amount:1e9});
  assert.ok(Math.abs(equities(g) - 0.35 * capital(g)) < 1e-6);
  assert.ok(g.cash >= required(g));
  g.stocks[1].price *= 2;
  for (let i=1; i<g.stocks.length; i++) assert.equal(buyLimit(g,i),0);
  act(g,{kind:"trade",sector:1,amount:-1e9});
  assert.ok(buyLimit(g,6)>0);
  const liquid = company();
  act(liquid,{kind:"trade",sector:0,amount:1e9});
  assert.ok(Math.abs(liquid.stocks[0].units * liquid.stocks[0].price - capital(liquid)*0.4) < 1e-6);
  for (let sector=1; sector<8; sector++)
    act(liquid,{kind:"trade",sector,amount:1e9});
  assert.ok(equities(liquid) <= capital(liquid)*0.35 + 1e-6);
  assert.ok(Math.abs(liquid.cash - required(liquid)) < 1e-6);
});

test("temporary consultants cost money and lose their tenure on dismissal", () => {
  const g = company(), cash = g.cash;
  act(g, {kind:"staff", team: consultantTeam, delta:1});
  act(g, {kind:"staff", team: consultantTeam, delta:-1});
  act(g, {kind:"staff", team: consultantTeam, delta:-1});
  assert.ok(Math.abs(cash - g.cash - 37 * salary(g.p, consultantTeam) / 365) < 1e-6);
  assert.deepEqual(g.consultantDays, []);
  assert.equal(marketAdvice(g).forecasts[0], null);
});

test("insurance volume cannot reroll the market", () => {
  const g = company(), control = company();
  act(g, {kind:"product", line:0, value: standard(g.p,0)});
  for (let d=0; d<365; d++) {
    tick(g);
    tick(control);
    assert.deepEqual(g.stocks.map(s => s.price), control.stocks.map(s => s.price));
  }
  assert.ok(g.policies > 0);
});

function company() {
  const g = create(173, { ...defaults, turnover: 0 });
  for (const [kind] of events.shocks) g.p[kind] = 0;
  act(g, { kind: "office", city: 0 });
  return g;
}
test("market movement keeps seven daily changes and starts without invented history", () => {
  const g = company(),
    stock = g.stocks[0];
  assert.equal(movement(stock), null);
  tick(g);
  const first = stock.price;
  for (let i = 0; i < 7; i++) tick(g);
  assert.equal(stock.history.length, 7);
  assert.equal(movement(stock), (stock.price / first - 1) * 100);
});
test("consultants cost specialist wages and hiring and training improve forecasts", () => {
  const g = company(),
    control = company();
  assert.equal(marketAdvice(g).forecasts[0], null);
  act(g, { kind: "staff", team: consultantTeam, delta: 1 });
  tick(g);
  tick(control);
  assert.ok(
    Math.abs(g.y.costs - control.y.costs - 8 * salary(g.p, consultantTeam) / 365) <
      0.001,
  );
  for (let d = 1; d < 29; d++) tick(g);
  assert.equal(marketAdvice(g).forecasts[0], null);
  tick(g);
  const uncertainty = () => marketAdvice(g).forecasts[0]!.uncertainty;
  const first = uncertainty();
  act(g, { kind: "staff", team: consultantTeam, delta: 1 });
  for (let d = 0; d < 30; d++) tick(g);
  const second = uncertainty();
  assert.ok(second < first);
  g.teams[consultantTeam].skill = 5;
  assert.ok(uncertainty() < second);
  g.cash = 1;
  assert.ok(marketAdvice(g).forecasts.every((f) => f?.action !== "Buy"));
});
test("foresight reveals the next regular close without moving market prices or consuming RNG", () => {
  const g = company(),
    control = company();
  act(g, { kind: "rule", key: "inside", value: 1 });
  for (let day = 0; day < 5; day++) {
    const before = g.rng,
      forecast = marketAdvice(g);
    assert.equal(g.rng, before);
    const closes = g.stocks.map(
      (s, i) => s.price * (1 + forecast.forecasts[i]!.estimate),
    );
    tick(g);
    tick(control);
    assert.deepEqual(
      g.stocks.map((s) => s.price),
      closes,
    );
    assert.deepEqual(g.stocks, control.stocks);
  }
});
test("switching off foresight leaves an ethics and regulator consequence", () => {
  const g = company();
  g.p.investigate = 1;
  for (const value of [1, 0]) act(g, { kind: "rule", key: "inside", value });
  assert.equal(g.audit.evidence.insider, 1);
  for (let i = 0; i < 31; i++) tick(g);
  assert.equal(g.step, 1);
  assert.ok(g.ethics < defaults.ethics);
  assert.equal(g.insideUsed, false);
});
test("older saves keep their existing holdings when consultants are added", () => {
  const g = company();
  Reflect.deleteProperty(g, "marketNews");
  Reflect.deleteProperty(g.teams, consultantTeam);
  g.stocks[0].units = 20;
  for (const s of g.stocks) Reflect.deleteProperty(s, "history");
  restoreMarkets(g);
  tick(g);
  assert.equal(g.teams.length, world.teams.length);
  assert.equal(g.stocks[0].units, 20);
  assert.ok(Number.isFinite(g.cash));
});

test("consultants publish one outlook per 90 days without advancing RNG", () => {
  const g = company();
  act(g, { kind: "staff", team: consultantTeam, delta: 1 });
  for (let d = 0; d < reportDays; d++) tick(g);
  const before = g.rng;
  const first = marketAdvice(g);
  assert.equal(first.daysLeft, 90);
  assert.equal(g.rng, before);
  for (let d = 1; d < reportDays; d++) tick(g);
  const last = marketAdvice(g);
  assert.equal(last.daysLeft, 1);
  assert.deepEqual(last.forecasts, first.forecasts);
  tick(g);
  assert.equal(marketAdvice(g).daysLeft, reportDays);
  assert.notDeepEqual(marketAdvice(g).forecasts, first.forecasts);
});

test("regular closes preserve sector risk and share equity market moves", () => {
  const g = company();
  const days = 36500;
  const returns = g.stocks.map(() => new Float64Array(days));
  for (let d = 0; d < days; d++) {
    g.stocks.forEach((s, i) => {
      returns[i][d] = regularMove(g, i, d);
      s.nextDraw = normal(g);
    });
  }
  const mean = returns.map((row) => row.reduce((a, b) => a + b, 0) / days);
  const cov = (i: number, j: number) =>
    returns[i].reduce(
      (sum, r, d) => sum + (r - mean[i]) * (returns[j][d] - mean[j]),
      0,
    ) / days;
  const vol = returns.map((_, i) => Math.sqrt(cov(i, i) * 365));
  const correlation = (i: number, j: number) =>
    (cov(i, j) * 365) / vol[i] / vol[j];
  vol.forEach((v, i) =>
    assert.ok(Math.abs(v / g.p["vol" + i] - 1) < 0.04, world.sectors[i]),
  );
  assert.ok(Math.abs(correlation(0, 7)) < 0.12);
  assert.ok(Math.abs(correlation(4, 6) - 0.55) < 0.06);
  assert.ok(Math.abs(correlation(1, 2) - 0.45) < 0.06);
});

test("every sector gets a turn without routine popups or rerolling the game", () => {
  const g = company();
  const rng = g.rng;
  const leaders = new Set<number>();
  for (let seed = 1; seed <= 100; seed++) {
    g.marketNews = createMarketNews(seed);
    leaders.add(g.marketNews.leader);
    let count = 0,
      last = 0;
    for (g.day = 1; g.day <= 365; g.day++) {
      if (g.day !== g.marketNews.next) continue;
      marketBulletin(g);
      assert.ok(!paperDue(g));
      assert.ok(!last || g.day - last >= 26);
      last = g.day;
      if (++count === 8) assert.ok(g.marketNews.previous.every((n) => n >= 0));
    }
    assert.ok(count >= 9 && count <= 14);
  }
  assert.equal(leaders.size, world.sectors.length);
  assert.equal(g.rng, rng);
});

test("shock effects reach holdings, future returns and the next report", () => {
  const g = company();
  g.stocks[2].units = 10;
  g.p.oil = 365;
  tick(g);
  assert.ok(paperDue(g));
  assert.ok(g.marketNews.impulse[2] > 0 && g.marketNews.impulse[5] < 0);
  assert.equal(g.marketNews.headlines[0].gain, 120);
  assert.ok(Math.abs(g.y.investments - 10 * (g.stocks[2].price - 100)) < 1e-8);
  assert.equal(g.marketNews.reportImpulse[2], 0);
  g.marketNews.readDay = g.day;
  assert.ok(!paperDue(g));
  g.p.oil = 0;
  while (g.day < reportDays) tick(g);
  assert.deepEqual(g.marketNews.reportImpulse, g.marketNews.impulse);
});
