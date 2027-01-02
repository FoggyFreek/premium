import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { archive, historyRows, snapshot } from "../src/stores/archive";
import {
  startCompany,
  totals,
  leaderboard,
  result,
  horizons,
  extremes,
  rankedSeed,
} from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { defaults, balance } from "../src/engine/model";
import { tick, report } from "../src/engine/tick";
import { bot } from "../scripts/strategy";

const ranked = (years: number, id: string) =>
  startCompany(
    { name: "Atlas", years, mode: "ranked", settings: extremes["Easy growth"] },
    rankedSeed(years),
    id,
  );

test("official starts lock rules, seeds and three horizons", () => {
  assert.deepEqual(horizons, [3, 7, 15]);
  for (const years of [5, 10, 20])
    assert.throws(() => ranked(years, "invalid"));
  for (const years of horizons) {
    const g = ranked(years, "seed" + years);
    assert.equal(g.p.years, years);
    assert.equal(g.seed, rankedSeed(years));
    act(g, { kind: "tune", key: "cash", value: 10000000 });
    const cash = years === 3 ? 4_000_000 : defaults.cash;
    assert.equal(g.cash, cash);
    assert.equal(g.p.cash, cash);
    assert.equal(g.initial.cash, cash);
    assert.equal(g.campaign?.mode, "ranked");
  }
});

test("three-year sandbox keeps the standard opening cash", () => {
  const g = startCompany(
    { name: "Atlas", years: 3, mode: "sandbox" },
    1,
    "sandbox",
  );
  assert.equal(g.cash, defaults.cash);
});

test("Founder rankings add the displayed ratings before comparing profit and finish time", () => {
  const row = {
    ...result(ranked(3, "base")),
    eligible: true,
    ethics: 100,
    rep: 59,
    profit: 100,
  };
  const rows = [
    { ...row, id: "wealthy", ethics: 99, profit: 10_000_000 },
    { ...row, id: "late", finished: 20 },
    { ...row, id: "earlier", ethics: 70, rep: 89, finished: 10 },
    { ...row, id: "profit", ethics: 60, rep: 99, profit: 101 },
    { ...row, id: "leader", ethics: 69.6, rep: 89.6, profit: -10 },
    { ...row, id: "revoked", rep: 100, eligible: false },
  ];
  assert.deepEqual(
    leaderboard(rows, 3, balance.version).map((r) => r.id),
    ["leader", "profit", "earlier", "late", "wealthy"],
  );
});

test("negative net profits qualify, empty insurers, modified rules and non-official seeds do not", () => {
  const g = ranked(3, "three");
  g.day = 1095;
  g.ending = "The quiet survivor";
  assert.equal(result(g).eligible, false);
  g.period = 3;
  g.reports = Array.from({ length: 3 }, (_, i) => ({
    ...report(g),
    premium: i === 0 ? 60 : 20,
  }));
  g.lineHistory = g.reports.map(({ premium }, i) => ({
    year: i + 1,
    premium,
    costs: 0,
    lines: g.lines,
  }));
  g.policies = 1_050;
  g.y.costs = 140;
  g.y.claims = 28;
  g.y.reserveChange = 20;
  g.y.investments = 2;
  assert.equal(result(g).profit, -86);
  assert.equal(result(g).eligible, false);
  g.y.costs = 52;
  g.y.investments = 100;
  assert.equal(result(g).eligible, false);
  g.y.costs = 50;
  g.y.investments = -88;
  g.policies = 0;
  assert.equal(result(g).eligible, false);
  // A large underwriting profit no longer buys an exception.
  g.policies = 501;
  g.reports[0].premium += 1_000_000;
  g.lineHistory[0].premium += 1_000_000;
  assert.ok(result(g).underwriting > 750_000);
  assert.equal(result(g).reason, "Market share below target at finish");
  g.reports[0].premium = g.lineHistory[0].premium = 60;
  g.policies = 1_050;
  g.reports[2].premium = 0;
  g.reports[1].premium = 40;
  assert.equal(result(g).eligible, false);
  g.reports[2].premium = g.reports[1].premium = 20;
  assert.equal(result(g).profit, -86);
  assert.equal(result(g).eligible, true);
  g.y.costs = 51.99;
  assert.equal(result(g).underwriting, 0.01);
  assert.equal(result(g).eligible, true);
  const r = result(g);
  const rows = [
    r,
    { ...r, id: "best", profit: 102 },
    { ...r, id: "seven", years: 7 },
    { ...r, id: "old", version: "old" },
    { ...r, id: "failed", eligible: false },
  ];
  assert.deepEqual(
    leaderboard(rows, 3, balance.version).map((x) => x.id),
    ["best", "three"],
  );
  g.p.salary++;
  assert.equal(result(g).eligible, false);
  g.p.salary--;
  g.seed++;
  assert.equal(result(g).eligible, false);
});

test("all ranked terms require final share and strictly sub-100 cumulative gross COR", () => {
  for (const [years, threshold] of [
    [3, 1_050],
    [7, 42_000],
    [15, 63_000],
  ]) {
    const g = ranked(years, "share");
    g.day = years * 365;
    g.ending = "The quiet survivor";
    g.period = years;
    g.policies = threshold;
    // No earlier market share. Reinsurance and trading fees make the net
    // underwriting result negative even when gross COR is just below 100.
    g.reports = Array.from({ length: years }, (_, i) => ({
      ...report(g),
      year: i + 1,
      premium: 100,
      claims: 80,
      share: 0,
      costs: 35,
    }));
    g.lineHistory = g.reports.map(({ year, premium, costs }) => ({
      year,
      premium,
      costs,
      lines: g.lines,
      items: { xlPremium: 10, trading: 5 },
    }));
    g.y.investments = 100_000_000;
    assert.equal(result(g).cumulativeCOR, 100);
    assert.equal(result(g).reason, "Cumulative COR must be below 100%");
    g.y.investments = 0;
    g.reports[0].claims -= 0.001;
    assert.ok(result(g).profit < 0);
    assert.equal(result(g).eligible, true);
    g.policies--;
    assert.equal(result(g).reason, "Market share below target at finish");
    g.policies++;
    g.reports[0].premium = 0;
    assert.equal(result(g).reason, "Earn premiums every year");
  }
});

test("solvency revocation freezes the partial ledger exactly once and persists through duplicate archive attempts", async () => {
  const g = startCompany(
    {
      name: "Squeeze",
      mode: "sandbox",
      years: 5,
      settings: extremes["Capital squeeze"],
    },
    91,
    "squeeze",
  );
  while (!g.ending) {
    bot(g, "balanced", { holdPrice: true });
    tick(g);
  }
  assert.equal(g.ending, "Licence revoked");
  assert.equal(g.solvencyReview?.day, g.day);
  assert.ok(g.day % 365);
  const r = result(g);
  assert.equal(r.eligible, false);
  assert.ok(
    Math.abs(r.profit - g.reports.reduce((n, x) => n + x.profit, 0)) < 0.01,
  );
  const first = archive(g, []);
  g.cash = 999;
  await first;
  await archive(g, []);
  assert.equal((await historyRows()).filter((x) => x.id === r.id).length, 1);
  const frozen = await snapshot(r.id);
  assert.equal(frozen.cash, r.cash);
  assert.equal(frozen.day, r.day);
  assert.equal(frozen.agents.length, g.agents.length);
  assert.deepEqual(frozen.contracts, g.contracts);
  assert.deepEqual(result(frozen), r);
});

test("a full campaign uses the closed ledger, and failures include the following partial period", () => {
  const g = ranked(3, "closed");
  while (!g.ending) {
    // Highfold keeps this fixture solvent through the final close.
    bot(g, "balanced", { city: 2, holdPrice: true });
    tick(g);
  }
  assert.equal(g.day, 1095);
  assert.equal(
    result(g).eligible,
    (result(g).cumulativeCOR ?? Infinity) < 100 &&
      g.policies >= 1_050 &&
      g.reports.every((r) => r.premium > 0),
  );
  assert.ok(Math.abs(g.totalProfit - totals(g).profit) < 0.01);
  g.campaign!.years = 7;
  g.day++;
  g.ending = "Licence revoked";
  g.y.costs = 1000;
  g.reports.push(report(g));
  assert.ok(Math.abs(totals(g).profit - (g.totalProfit - 1000)) < 0.01);
  assert.equal(result(g).eligible, false);
});

test("sandbox tuning preserves identity, cannot change horizon and never ranks", () => {
  const g = startCompany(
    { name: "Test", years: 1, mode: "sandbox" },
    900,
    "custom",
  );
  act(g, { kind: "tune", key: "cash", value: 4000000 });
  act(g, { kind: "tune", key: "years", value: 25 });
  assert.equal(g.campaign?.id, "custom");
  assert.equal(g.p.cash, 4000000);
  assert.equal(g.p.years, 1);
  act(g, { kind: "office", city: 1 });
  while (!g.ending) tick(g);
  assert.equal(g.day, 365);
  assert.equal(result(g).eligible, false);
});
