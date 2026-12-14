import test from "node:test";
import assert from "node:assert/strict";
import { create, defaults, events, world } from "../src/engine/model";
import {
  marketAdvice,
  movement,
  restoreMarkets,
  consultantTeam,
  salary,
} from "../src/engine/markets";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";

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
    Math.abs(g.y.costs - control.y.costs - salary(g.p, consultantTeam) / 365) <
      0.001,
  );
  const uncertainty = () => marketAdvice(g).forecasts[0]!.uncertainty;
  const first = uncertainty();
  act(g, { kind: "staff", team: consultantTeam, delta: 1 });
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
  for (let i = 0; i < 31; i++) tick(g);
  assert.equal(g.step, 1);
  assert.ok(g.ethics < defaults.ethics);
  assert.equal(g.insideUsed, false);
});
test("older saves keep their existing holdings when consultants are added", () => {
  const g = company();
  g.teams.pop();
  g.stocks[0].units = 20;
  for (const s of g.stocks) Reflect.deleteProperty(s, "history");
  restoreMarkets(g);
  tick(g);
  assert.equal(g.teams.length, world.teams.length);
  assert.equal(g.stocks[0].units, 20);
  assert.ok(Number.isFinite(g.cash));
});
