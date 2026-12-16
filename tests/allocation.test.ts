import test from "node:test";
import assert from "node:assert/strict";
import { startCompany, rankedSeed, totals } from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { openAllocation, closeAllocation } from "../src/engine/allocation";
import { replay } from "../src/engine/replay";
import {
  buyLimit,
  capital,
  equities,
  lockedDays,
  standard,
  type Game,
} from "../src/engine/model";

function company(mode: "ranked" | "sandbox" = "ranked") {
  const g = startCompany(
    { mode, years: 5, name: "Test" },
    rankedSeed(5),
    "test",
  );
  act(g, { kind: "office", city: 0 });
  return g;
}
const trade = (g: Game, sector: number, amount = 1e9) =>
  act(g, { kind: "trade", sector, amount });
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.00001, a + " vs " + b);

test("ranked premium caps and rolling commitments cover bonds, equities and sales", () => {
  const g = company();
  trade(g, 0);
  trade(g, 1);
  assert.equal(lockedDays(g), 0);
  assert.equal(equities(g), 0);
  assert.equal(g.stocks[0].units, 0);
  g.allocation.earned = 1e6;
  trade(g, 0);
  trade(g, 1);
  close(g.stocks[0].units * 100, 250000);
  close(equities(g), 150000);
  trade(g, 1, -50000);
  trade(g, 2);
  close(equities(g), 150000);
  tick(g);
  const held = g.stocks.map((s) => s.units);
  trade(g, 0, -1e9);
  trade(g, 1, -1e9);
  trade(g, 3);
  assert.deepEqual(
    g.stocks.map((s) => s.units),
    held,
  );
  assert.equal(lockedDays(g), 89);
  for (let i = 1; i < 90; i++) tick(g);
  assert.equal(lockedDays(g), 0);
  trade(g, 1, -1e9);
  assert.equal(g.stocks[1].units, 0);
  assert.ok(equities(g) <= 150000.01);
  const practice = company("sandbox");
  trade(practice, 1);
  tick(practice);
  assert.ok(practice.stocks[1].units > 0);
  trade(practice, 1, -1e9);
  assert.equal(practice.stocks[1].units, 0);
});

test("excess gains share upside, reverse on drawdown and automatically trim at close", () => {
  const g = company();
  g.allocation.earned = 1e6;
  trade(g, 1);
  openAllocation(g);
  const cash = g.cash;
  function mark(day: number, price: number) {
    const s = g.stocks[1];
    g.y.investments += s.units * (price - s.price);
    s.price = price;
    g.day = day;
    closeAllocation(g, 0);
  }
  mark(1, 110);
  close(g.cash, cash - 6000);
  close(g.y.investments, 9000);
  mark(2, 90);
  close(g.cash, cash);
  close(g.y.investments, -15000);
  mark(90, 120);
  close(equities(g), 150000);
  close(g.allocation.trimmed, 30000);
  close(g.y.investments, 18000);
  close(g.cash, cash - 12000 + 30000 - 120);
  close(capital(g) - cash - 150000, 17880);
  openAllocation(g);
  mark(91, 120);
  close(g.y.investments, 18000);
});

test("rolling premiums expire after 365 days and shrink the mandate", () => {
  const g = company();
  for (let i = 1; i <= 366; i++) {
    openAllocation(g);
    g.day = i;
    closeAllocation(g, i === 1 ? 10000 : 0);
    if (i === 365) close(buyLimit(g, 2), 1500);
  }
  close(buyLimit(g, 2), 0);
});

test("ranked telemetry replays actual trades, premiums and settlement", () => {
  const g = company();
  const product = {
    kind: "product" as const,
    line: 0,
    value: standard(g.p, 0),
  };
  act(g, product);
  for (let i = 0; i < 100; i++) tick(g);
  const order = { kind: "trade" as const, sector: 2, amount: 1e6 };
  act(g, order);
  assert.ok(g.stocks[2].units > 0);
  for (let i = 0; i < 100; i++) tick(g);
  const copy = replay({
    seed: g.seed,
    campaign: g.campaign,
    day: g.day,
    logs: [
      { kind: "decision", day: 0, action: { kind: "office", city: 0 } },
      { kind: "decision", day: 0, action: product },
      { kind: "decision", day: 100, action: order },
    ],
  });
  assert.deepEqual(copy.allocation, g.allocation);
  assert.deepEqual(totals(copy), totals(g));
});
