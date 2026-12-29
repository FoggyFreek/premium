import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import {
  marketAccess,
  nationalAccess,
  officePreview,
  totalRent,
} from "../src/engine/offices";
import { create, defaults, standard, type Game } from "../src/engine/model";
import { directReach } from "../src/engine/partners";
import { totals } from "../src/engine/campaign";
import { opportunity } from "../src/engine/underwriting";
import {
  branchOutlook,
  operatingBudget,
  provinceResults,
} from "../src/engine/review";
import { buckets } from "../src/engine/journal";
import { statement } from "../src/engine/statement";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { setLanguage, translator } from "../src/lib/i18n";

const hq = { kind: "office", city: 2 } as const;
const build = { kind: "branch", area: 0, level: 1 } as const;
const upgrade = { ...build, level: 2 } as const;
function advance(g: Game, day: number) {
  while (g.day < day && !g.ending) tick(g);
  assert.equal(g.day, day);
}
test("expansion spends cumulative underwriting profit only once, including open claims and past losses", () => {
  const g = create(41);
  act(g, hq);
  const cash = g.cash;
  g.y.investments = 500000;
  act(g, build);
  assert.equal(g.cash, cash);
  assert.equal(officePreview(g, 0)?.shortfall, 100000);
  advance(g, 365);
  const pastLoss = totals(g).underwriting;
  assert.ok(pastLoss < 0);
  g.y.premium = 120000 - pastLoss;
  g.y.reserveChange = 20000.01;
  assert.equal(officePreview(g, 0)?.canBuild, false);
  act(g, build);
  assert.equal(g.offices[0].opens, 0);
  g.y.reserveChange = 20000;
  assert.equal(officePreview(g, 0)?.canBuild, true);
  act(g, build);
  assert.equal(officePreview(g, 3)?.shortfall, 60000);
  act(g, { ...build, area: 3 });
  assert.equal(g.offices[3].opens, 0);
  assert.equal(g.y.items.construction, 100000);
  advance(g, 425);
  act(g, upgrade);
  assert.equal(g.offices[0].opens, 0);
});
test("construction uses cash, rejects unavailable sites and duplicate orders, and accrues rent only after opening", () => {
  const g = create(41);
  act(g, build);
  act(g, hq);
  g.y.premium = 500000;
  const initial = g.cash;
  for (const area of [-1, 2, 4, 0.5, NaN]) act(g, { ...build, area });
  act(g, upgrade);
  assert.equal(g.cash, initial);
  g.cash = 99999;
  act(g, build);
  assert.equal(buckets(g, "day")[0].entries.length, 0);
  assert.equal(g.offices[0].opens, 0);
  g.cash = 100000;
  act(g, build);
  assert.equal(g.cash, 0);
  g.cash += initial - 100000;
  act(g, build);
  act(g, upgrade);
  assert.equal(g.y.costs, 100000);
  assert.equal(g.journal?.entries.length, 1);
  assert.equal(marketAccess(g, 2), 1);
  assert.equal(totalRent(g), 45000);
  assert.equal(marketAccess(g, 0), 0.35);
  const budget = operatingBudget(g);
  advance(g, 60);
  assert.ok(Math.abs(g.y.items!.rent - (45000 * 60) / 365) < 1e-6);
  assert.equal(marketAccess(g, 0), 0.7);
  assert.equal(totalRent(g), 60000);
  assert.equal(operatingBudget(g).other - budget.other, 15000);
  act(g, upgrade);
  assert.equal(g.y.items!.construction, 300000);
  const rows = statement(g).costs.flatMap((r) => r.children ?? []);
  assert.equal(rows.find((r) => r.key === "costs.construction")?.value, 300000);
  advance(g, 179);
  assert.equal(marketAccess(g, 0), 0.7);
  advance(g, 180);
  assert.equal(marketAccess(g, 0), 1);
  assert.equal(totalRent(g), 90000);
  assert.equal(officePreview(g, 0), undefined);
  assert.equal(g.office, 2);
  g.day = g.p.years * 365 - 60;
  act(g, { ...build, area: 3 });
  assert.equal(g.offices[3].opens, 0);
});

test("incremental office forecast matches new direct quotes without changing partners, renewals or the RNG", () => {
  const g = create(36489);
  act(g, hq);
  const x = standard(g.p, 0);
  act(g, { kind: "product", line: 0, value: x });
  g.offers[0].arrives = 1;
  advance(g, 1);
  act(g, { kind: "accept", id: 0 });
  advance(g, 90);
  const saved = serializeGame(g);
  const before = opportunity(g, 0, x);
  const f = branchOutlook(g, 0)!;
  assert.ok(f.policies > 0);
  assert.equal(f.load, null);
  assert.ok(f.extraHandlers > 0);
  assert.equal(serializeGame(g), saved);
  const staffed = deserializeGame(saved);
  act(staffed, { kind: "staff", team: 1, delta: 10 });
  const ready = branchOutlook(staffed, 0)!;
  assert.ok(ready.load !== null && ready.load > 0 && ready.load < 0.8);
  assert.equal(ready.extraHandlers, 0);
  const after = deserializeGame(saved);
  after.offices[0].level = 1;
  const forecast = opportunity(after, 0, x);
  assert.ok(
    Math.abs(forecast.expectedPolicies - before.expectedPolicies - f.policies) <
      1e-6,
  );
  assert.ok(
    Math.abs(forecast.contribution - before.contribution - 15000 - f.net) <
      1e-6,
  );
  assert.ok(
    Math.abs(nationalAccess(after) - nationalAccess(g) - 0.1295) < 1e-10,
  );
  assert.equal(forecast.renewalRate, before.renewalRate);
  const partner = g.book.find((i) => g.contracts[i].partner === 0);
  assert.notEqual(partner, undefined);
  assert.equal(directReach(after, after.agents[partner!]), 0);
  assert.ok(
    g.book.some(
      (i) =>
        g.agents[i].area === 0 && directReach(after, after.agents[i]) === 1,
    ),
  );
  const rows = provinceResults(g);
  assert.equal(
    rows.reduce((n, r) => n + r.policies, 0),
    g.policies,
  );
  assert.ok(
    Math.abs(rows.reduce((n, r) => n + r.earned, 0) - g.y.premium) < 100,
  );
});

test("parallel construction, upgrades and dated timeline entries survive both save formats and replay", () => {
  const g = create(77, {
    ...defaults,
    samples: 5000,
    reach: 15,
    rate0: 2200,
    freq0: 0.06,
  });
  const logs: Playtest["logs"] = [];
  const product = {
    kind: "product",
    line: 0,
    value: standard(g.p, 0),
  } as const;
  const handlers = { kind: "staff", team: 1, delta: 2 } as const;
  for (const action of [hq, handlers, product, build, { ...build, area: 3 }]) {
    if (action === build) advance(g, 300);
    logs.push({ day: g.day, kind: "decision", action });
    act(g, action);
  }
  advance(g, 360);
  act(g, upgrade);
  logs.push({ day: g.day, kind: "decision", action: upgrade });
  advance(g, 400);
  const raw = serializeGame(g);
  const copies = [
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
  ];
  advance(g, 540);
  const entries = g.journal!.entries;
  assert.deepEqual(
    entries.map((e) => e.day),
    [300, 300, 360, 360, 360, 480],
  );
  assert.equal(
    buckets(g, "day")[480].entries[0].label,
    "Regional branch opened in Aurel",
  );
  assert.equal(
    g.newsArchive.filter((n) => n.headline.includes("opened in")).length,
    3,
  );
  const tr = translator("company");
  try {
    setLanguage("nl");
    assert.deepEqual(
      entries.map((e) => tr(e.label)),
      [
        "Bouw van verkoopkantoor in Aurel gestart",
        "Bouw van verkoopkantoor in Saltmere gestart",
        "Verkoopkantoor geopend in Aurel",
        "Verkoopkantoor geopend in Saltmere",
        "Uitbouw tot regiokantoor in Aurel gestart",
        "Regiokantoor geopend in Aurel",
      ],
    );
  } finally {
    setLanguage("en");
  }
  for (const copy of [
    ...copies,
    replay({ seed: g.seed, initial: g.initial, logs, day: g.day }),
  ]) {
    advance(copy, 540);
    assert.deepEqual(copy.offices, g.offices);
    assert.deepEqual(copy.journal, g.journal);
    assert.equal(copy.cash, g.cash);
    assert.equal(copy.rng, g.rng);
    assert.deepEqual(copy.book, g.book);
  }
});
