import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import {
  economicHistory,
  economicYear,
  shortBorrowRate,
} from "../src/engine/economy";
import { marketAdvice, regularMove, sectorReturn } from "../src/engine/markets";
import { marketBulletin } from "../src/engine/marketNews";
import { create, shorts } from "../src/engine/model";
import { HISTORY, republic } from "../src/engine/republic";
import { tick } from "../src/engine/tick";
import { setLanguage, translator } from "../src/lib/i18n";
import { shiftPoints } from "../src/lib/economicLabels";

test("the market desk and country archive round half basis points consistently", () => {
  const { bank } = economicYear(91, 6);
  assert.equal(shiftPoints(bank.returns[0]), "+0.08 pp");
  assert.equal(shiftPoints(-bank.returns[0]), "-0.08 pp");
});

test("policy and sector drivers use public reports across the full country archive", () => {
  const decisions = new Set<number>();
  const rates = new Set<number>();
  for (const seed of [91, 501, 72, 456795764]) {
    const rep = republic(seed);
    const series = economicHistory(rep, 20);
    for (const [t, y] of series.entries()) {
      const { rate, change } = y.bank;
      assert.ok(rate >= 0.5 && rate <= 6 && Number.isInteger(rate * 4));
      assert.ok(Math.abs(change) <= 1.25);
      if (t === HISTORY) {
        assert.equal(rate, 2);
        assert.ok(y.returns.every((r) => r === 0));
      } else {
        assert.equal(rate - change, t ? series[t - 1].bank.rate : 2);
        decisions.add(Math.sign(change));
      }
      if (t === HISTORY + 4) rates.add(rate);
      for (const source of y.developments)
        assert.ok(
          rep.eras.some(
            (e) => e.name === source.name && e.publicAt < t && e.end >= t,
          ),
        );
      for (const [i, total] of y.returns.entries()) {
        const effects = y.developments.filter((e) => e.sector === i);
        assert.equal(
          total,
          effects.reduce(
            (r, e) => r + e.shift,
            y.climateReturns[i] + y.bank.returns[i],
          ),
        );
      }
    }
  }
  assert.equal(decisions.size, 3);
  assert.ok(rates.size > 1);
});

test("a rate decision reaches the daily market, short ledger and translated newspaper without a second shock", () => {
  const g = create(91);
  act(g, { kind: "office", city: 1 });
  act(g, { kind: "short", sector: 4, amount: 50000 });
  assert.ok(shorts(g) > 0);
  assert.equal(shortBorrowRate(g), 0.03);
  g.period = 1;
  g.day = 365;
  g.marketNews.next = 800;
  const { bank } = economicYear(g.seed, g.period);
  assert.equal(bank.change, -0.5);
  assert.equal(shortBorrowRate(g), 0.025);
  const move = regularMove(g, 4, 366);
  const price = g.stocks[4].price;
  tick(g);
  assert.equal(g.stocks[4].price, price * (1 + move));
  assert.equal(g.y.items.shortBorrow, (shorts(g) * 0.025) / 365);
  const headline = g.news.find((s) => s.startsWith("Central bank cuts"))!;
  assert.equal(
    headline,
    "Central bank cuts the policy rate to 1.50% · See Investments",
  );
  tick(g);
  assert.equal(g.newsArchive.filter((n) => n.headline === headline).length, 1);
  setLanguage("nl");
  try {
    const tr = translator("news");
    assert.equal(
      tr(headline),
      "Centrale bank verlaagt de beleidsrente naar 1,50% · Zie Beleggingen",
    );
    assert.match(
      tr("Central bank raises the policy rate to 3.25% · See Investments"),
      /verhoogt.*3,25%/,
    );
    assert.match(
      tr("Central bank holds the policy rate at 1.25% · See Investments"),
      /houdt.*1,25%/,
    );
  } finally {
    setLanguage("en");
  }
});

test("a 90-day forecast stays on its published assumptions over January while today's sector return changes", () => {
  const g = create(91);
  g.day = 360;
  g.teams[7].count = 1;
  g.consultantDays = [100];
  const before = marketAdvice(g).forecasts.map((f) => f?.estimate);
  assert.ok(before.every(Number.isFinite));
  g.period = 1;
  g.day = 366;
  const saved = JSON.stringify(g);
  assert.deepEqual(
    marketAdvice(g).forecasts.map((f) => f?.estimate),
    before,
  );
  assert.notEqual(sectorReturn(g, 4), g.p.return4);
  assert.equal(JSON.stringify(g), saved);
  g.day = 450;
  assert.notDeepEqual(
    marketAdvice(g).forecasts.map((f) => f?.estimate),
    before,
  );
});

test("routine bond news never fabricates a policy decision", () => {
  const g = create(91);
  for (let n = 0; n < 150; n++) {
    g.day = g.marketNews.next;
    g.period = Math.floor((g.day - 1) / 365);
    marketBulletin(g);
    assert.doesNotMatch(g.marketNews.headlines[0].title, /central bank/i);
  }
});
