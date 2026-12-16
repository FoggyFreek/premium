import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { closeAllocation, settleShorts } from "../src/engine/allocation";
import { auditChance, inspectRecords } from "../src/engine/audit";
import { startCompany, rankedSeed, totals } from "../src/engine/campaign";
import { marketImpact } from "../src/engine/marketNews";
import { marketAdvice, restoreMarkets } from "../src/engine/markets";
import {
  capital,
  required,
  shorts,
  buyLimit,
  equities,
  mood,
  shortLimit,
  lockedDays,
  investmentReserve,
  type Game,
} from "../src/engine/model";
import { replay } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { serializeGame, deserializeGame } from "../src/stores/save";

function company(mode: "sandbox" | "ranked" = "ranked") {
  const g = startCompany(
    { years: 5, mode, name: "Short test" },
    rankedSeed(5),
    "test",
  );
  act(g, { kind: "office", city: 2 });
  return g;
}
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-5, a + " vs " + b);
function order(g: Game, sector = 1, amount = 100000) {
  act(g, { kind: "short", sector, amount });
}

test("short gains settle once in cash and net profit includes both fees and borrow", () => {
  const g = company(),
    before = capital(g),
    base = required(g);
  order(g);
  close(capital(g), before - 400);
  close(required(g), base + 60000);
  marketImpact(g, "Fall", [0, -0.1]);
  close(g.marketNews.headlines[0].gain, 10000);
  close(capital(g), before + 9600);
  close(investmentReserve(g), 54000);
  settleShorts(g);
  close(g.y.items.shortBorrow, (90000 * 0.03) / 365);
  order(g, 1, -45000);
  close(shorts(g), 45000);
  marketImpact(g, "Rally", [0, 0.2]);
  order(g, 1, -1e9);
  close(g.shortBook.gross, 1000);
  close(g.shortBook.fees, (100000 + 45000 + 54000) * 0.004);
  close(g.cash, before + 1000 - g.shortBook.fees - g.shortBook.borrow);
  close(required(g), base);
  assert.equal(totals(g).profit, Math.round((g.cash - before) * 100) / 100);
});

test("gross limits include long holdings, bonds cannot be shorted, legacy sells cannot open shorts", () => {
  const g = company();
  order(g, 0);
  order(g, 1, NaN);
  order(g, 1, -1e6);
  order(g, 99);
  act(g, { kind: "trade", sector: 1, amount: -1e9 });
  assert.equal(shorts(g), 0);
  assert.equal(g.allocation.traded, -90);
  order(g, 1, 1e9);
  close(shorts(g), capital(g) * 0.1);
  assert.equal(buyLimit(g, 1), 0);
  act(g, { kind: "trade", sector: 1, amount: 5000 });
  assert.equal(g.stocks[1].units, 0);
  order(g, 2, 1e9);
  close(shorts(g), capital(g) * 0.15);
  for (const sector of [3, 4]) act(g, { kind: "trade", sector, amount: 1e9 });
  close(equities(g) + shorts(g), capital(g) * 0.35);
  assert.equal(shortLimit(g, 3), 0);
  marketImpact(g, "Drift", [0, 0.12, 0.08, 0.2, 0.1]);
  g.day = 90;
  closeAllocation(g);
  assert.ok(equities(g) + shorts(g) <= capital(g) * 0.35 + 0.00001);
  assert.ok(shorts(g) <= capital(g) * 0.15 + 0.00001);
  assert.ok(
    g.stocks[1].short!.units * g.stocks[1].price <= capital(g) * 0.1 + 0.00001,
  );
});

test("a short can trigger scrutiny without evidence or a violation", () => {
  const g = company(),
    chance = auditChance(g);
  order(g, 1, shortLimit(g, 1));
  assert.equal(mood(g), "Watching");
  assert.ok(auditChance(g) > chance);
  g.day = 1;
  assert.equal(inspectRecords(g, { insiderDays: 0, fine: 0 }), "Clear");
  assert.equal(g.step, 0);
});

test("ranked lock allows forced covers but blocks voluntary exits until day 90", () => {
  const g = company();
  order(g);
  g.day = 1;
  order(g, 1, -1e6);
  order(g, 2);
  close(shorts(g), 100000);
  marketImpact(g, "Gap", [0, 0.35]);
  settleShorts(g);
  assert.equal(shorts(g), 0);
  assert.equal(g.shortBook.calls, 1);
  close(g.shortBook.gross, -35000);
  assert.equal(lockedDays(g), 89);
  g.day = 90;
  order(g);
  g.day = 180;
  order(g, 1, -1e8);
  assert.equal(shorts(g), 0);
  const sandbox = company("sandbox");
  order(sandbox);
  sandbox.day++;
  order(sandbox, 1, -1e8);
  assert.equal(shorts(sandbox), 0);
});

test("cash margin, automatic buyback and term close all include costs", () => {
  const g = company();
  g.cash = required(g) + 10000;
  order(g);
  close(g.cash, required(g));
  g.day = 1;
  settleShorts(g);
  assert.equal(shorts(g), 0);
  assert.equal(g.shortBook.calls, 1);
  assert.match(g.news[0], /Margin call/);
  const end = company();
  order(end);
  end.day = 365 * 5;
  settleShorts(end);
  assert.equal(shorts(end), 0);
  close(end.shortBook.fees, 800);
  assert.equal(end.shortBook.calls, 0);
});

test("saved shorts and replays agree after a month of market moves", () => {
  const g = company();
  order(g);
  for (let i = 0; i < 30; i++) tick(g);
  close(g.shortBook.gross, (100 - g.stocks[1].price) * 1000);
  const restored = deserializeGame(serializeGame(g));
  const copy = replay({
    seed: g.seed,
    campaign: g.campaign,
    day: 30,
    logs: [
      { kind: "decision", day: 0, action: { kind: "office", city: 2 } },
      {
        kind: "decision",
        day: 0,
        action: { kind: "short", sector: 1, amount: 100000 },
      },
    ],
  });
  for (const other of [restored, copy]) {
    assert.deepEqual(other.shortBook, g.shortBook);
    assert.deepEqual(other.stocks[1].short, g.stocks[1].short);
    close(other.cash, g.cash);
  }
  const old = company();
  Reflect.deleteProperty(old, "shortBook");
  restoreMarkets(old);
  assert.equal(old.shortBook.gross, 0);
});

test("forecasts distinguish opening and covering shorts", () => {
  const g = company("sandbox");
  act(g, { kind: "rule", key: "inside", value: 1 });
  g.stocks[1].nextDraw = -10;
  assert.equal(marketAdvice(g).forecasts[1]?.action, "Short");
  order(g);
  g.stocks[1].nextDraw = 10;
  assert.equal(marketAdvice(g).forecasts[1]?.action, "Cover");
});
