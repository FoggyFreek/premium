import test from "node:test";
import assert from "node:assert/strict";
import { startCompany, rankedSeed, totals } from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { closeAllocation } from "../src/engine/allocation";
import { marketImpact } from "../src/engine/marketNews";
import { replay } from "../src/engine/replay";
import {
  buyLimit,
  bonds,
  capital,
  capitalRequirements,
  equities,
  lockedDays,
  ratio,
  required,
  standard,
  type Game,
} from "../src/engine/model";

function company(mode: "ranked" | "sandbox" = "ranked", years = 5) {
  const g = startCompany(
    { mode, years, name: "Test" },
    rankedSeed(years),
    "test",
  );
  act(g, { kind: "office", city: 0 });
  return g;
}
const trade = (g: Game, sector: number, amount = 1e9) =>
  act(g, { kind: "trade", sector, amount });
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.00001, a + " vs " + b);

test("all ranked horizons allow the full capital limits before earning premiums", () => {
  for (const years of [5, 10, 20]) {
    const g = company("ranked", years);
    assert.equal(g.y.premium, 0);
    trade(g, 1);
    close(equities(g), capital(g) * 0.15);
    trade(g, 2);
    trade(g, 3);
    close(equities(g), capital(g) * 0.35);
    close(buyLimit(g, 4), 0);
    const liquid = company("ranked", years);
    trade(liquid, 0);
    close(bonds(liquid), capital(liquid) * 0.4);
    for (let i = 1; i < 5; i++) trade(liquid, i);
    close(liquid.cash, required(liquid));
  }
});

test("ranked orders share a rolling 90-day commitment, sandbox stays flexible", () => {
  const g = company();
  for (let i = 0; i < 17; i++) tick(g);
  trade(g, 0, 250000);
  trade(g, 1, 150000);
  assert.equal(lockedDays(g), 0);
  trade(g, 1, -50000);
  trade(g, 2, 50000);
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
  tick(g);
  assert.equal(lockedDays(g), 89);
  const practice = company("sandbox");
  trade(practice, 1);
  tick(practice);
  assert.ok(practice.stocks[1].units > 0);
  trade(practice, 1, -1e9);
  assert.equal(practice.stocks[1].units, 0);
});

test("ranked gains and losses flow through in full and reserves follow market value", () => {
  const g = company();
  const before = capital(g),
    base = required(g);
  trade(g, 1, 100000);
  close(capital(g), before - 400);
  close(required(g), base + 39000);
  const afterBuy = capital(g) - required(g);
  g.day = 1;
  marketImpact(g, "Rise", [0, 0.1]);
  closeAllocation(g);
  close(g.y.investments, 10000);
  close(capital(g), before - 400 + 10000);
  close(required(g), base + 42900);
  g.day = 2;
  marketImpact(g, "Fall", [0, -0.2]);
  closeAllocation(g);
  close(g.y.investments, -12000);
  close(capital(g), before - 400 - 12000);
  close(required(g), base + 34320);
  // The smaller position releases 39% of the loss from required capital.
  close(capital(g) - required(g), afterBuy - 12000 * 0.61);
});

test("the cash floor includes the mode-specific equity charge and the fee", () => {
  for (const mode of ["ranked", "sandbox"] as const) {
    const g = company(mode);
    const charge = mode === "ranked" ? 0.39 : 0.15;
    g.cash = required(g) + 100000;
    const limit = 100000 / (1 + charge + 0.004);
    close(buyLimit(g, 1), limit);
    trade(g, 1);
    close(equities(g), limit);
    close(capitalRequirements(g).equityCharge, limit * charge);
    close(g.cash, required(g));
  }
});

test("automatic sales enforce post-fee capital caps on rolling closes and at finish", () => {
  const g = company();
  g.day = 17;
  trade(g, 1);
  for (const day of [107, 197, g.p.years * 365]) {
    marketImpact(g, "Rise", [0, 0.2]);
    g.day = day - 1;
    const value = equities(g),
      assets = capital(g),
      sold = g.allocation.trimmed;
    closeAllocation(g);
    close(equities(g), value);
    g.day++;
    closeAllocation(g);
    const sale = g.allocation.trimmed - sold;
    assert.ok(sale > 0);
    close(equities(g), capital(g) * 0.15);
    close(equities(g), value - sale);
    close(capital(g), assets - sale * 0.004);
  }
});

test("solvency reconciles premium reserves, both claims queues, credit and market charges", () => {
  const g = company();
  trade(g, 0, 100000);
  trade(g, 1, 200000);
  g.annual = 1e6;
  const claim = {
    id: 1,
    agent: 0,
    area: 0,
    line: 0,
    amount: 6000,
    score: 0,
    day: 0,
    status: "Open",
    fraud: "",
    shop: 0,
  };
  g.queue.push(claim);
  g.partnerQueue.push({ ...claim, id: 2, amount: 4000 });
  g.reinsurance.credit = 2000;
  assert.deepEqual(capitalRequirements(g), {
    base: 1e6,
    premiums: 120000,
    reserveShare: 1,
    claims: 6000,
    partnerClaims: 4000,
    credit: 2000,
    bondCharge: 3000,
    equityCharge: 78000,
    shortCharge: 0,
    total: 1209000,
  });
  close(ratio(g), (100 * (g.cash + 300000)) / 1209000);
  g.rules.reserve = 1;
  close(capitalRequirements(g).premiums, 78000);
  close(required(g), 1167000);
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
