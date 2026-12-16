import test from "node:test";
import assert from "node:assert/strict";
import { create, standard, world } from "../src/engine/model";
import {
  accrue,
  M,
  restoreAnalytics,
  trackBook,
} from "../src/engine/analytics";
import { localPerils, damageFactor } from "../src/engine/claims";
import { localFrequency } from "../src/engine/localRisk";
import { quotePlan, defaultPlan } from "../src/engine/prevention";
import {
  HISTORY,
  hazardDay,
  republic,
  yearOf,
  type Hazard,
} from "../src/engine/republic";
import { PERILS, segments, perilProfile } from "../src/engine/risk";
import {
  claimSeason,
  hazardDuration,
  seasonOn,
} from "../src/engine/seasonality";

function close(actual: number, expected: number) {
  assert.ok(
    Math.abs(actual - expected) < 1e-9 * Math.max(1, expected),
    actual + " vs " + expected,
  );
}

test("all eight lines have seasonal peaks and each individual peril retains its annual weight", () => {
  const jan = seasonOn(15),
    june = seasonOn(166),
    july = seasonOn(197),
    dec = seasonOn(350);
  assert.ok(jan[0][0] > july[0][0]);
  assert.ok(june[1][6] / jan[1][6] > june[1][0] / jan[1][0]);
  assert.ok(july[2][1] > jan[2][1] && july[2][0] > jan[2][0]);
  assert.ok(july[3][3] > jan[3][3] && june[3][4] > july[3][4]);
  assert.equal(july[3][6], 1); // business travel
  assert.ok(july[4][1] > 5 * jan[4][1]);
  assert.ok(jan[5][0] > july[5][0]);
  assert.ok(dec[6][0] > june[6][0]);
  assert.ok(seasonOn(365)[7][0] > 3 * june[7][0]);
  for (let d = 1; d <= 365; d++) {
    assert.deepEqual(seasonOn(d), seasonOn(d + 365));
    assert.equal(seasonOn(d)[4][0], 1);
    assert.equal(seasonOn(d)[5][1], 1);
  }
  for (const [line, names] of segments.entries()) {
    for (let i = 0; i < names.length * PERILS; i++) {
      let sum = 0;
      for (let d = 1; d <= 365; d++) {
        const weight = seasonOn(d)[line][i];
        assert.ok(weight > 0);
        sum += weight;
      }
      close(sum, 365);
    }
  }
});

test("overlapping and cross-year hazards keep their full original frequency and damage exactly once", () => {
  const g = create(123);
  g.trends = [];
  const source = republic(g.seed);
  const site = source.sites.find((s) => s.plain > 0.3)!.id;
  const kinds = ["storm", "flood", "fire", "fire", "theft"] as const;
  const hazards: Hazard[] = kinds.map((kind, id) => ({
    id,
    kind,
    t: HISTORY,
    doy: [356, 358, 355, 362, 340][id],
    sites: [site],
    days: 48,
    severity: 2,
    area: 0,
    name: kind,
    homes: [5],
  }));
  const rep = { ...source, hazards };
  for (const line of [2, 4, 5, 6]) {
    const a = {
      ...g.agents.find((a) => a.line === line)!,
      site,
      local: rep.local[site][line],
    };
    const base = perilProfile(null, line, a.segment);
    for (let year = 0; year < 2; year++) {
      const ordinary = [0, 0, 0],
        count = [0, 0, 0];
      for (let d = 1; d <= 365; d++) {
        g.day = year * 365 + d;
        g.active = hazards
          .map((h) => ({
            kind: h.kind,
            hazard: h.id,
            sites: h.sites,
            area: h.area,
            power: h.severity,
            end: hazardDay(h) + hazardDuration(g.p, h),
          }))
          .filter(
            (e) => hazardDay(hazards[e.hazard]) <= g.day && g.day < e.end,
          );
        const season = claimSeason(rep, g.p, g.day);
        const result = localPerils(g, rep, a, season);
        for (let k = 0; k < PERILS; k++) {
          const local = localFrequency(
            a.local.history[k],
            rep.current[yearOf(g.day)][site][line][k],
          );
          const factor = result.risk.weights[k] / (local * base.weights[k]);
          const id = result.hazards[k];
          if (id === undefined) {
            assert.ok(factor <= season.peak + 1e-10);
            ordinary[k] += factor;
            count[k]++;
          } else {
            const damage = damageFactor(2, g.p.catSeverity);
            close(result.damage[k], damage);
            close(factor, g.p[hazards[id].kind + "Factor"] * damage);
          }
          if (line === 5 && year === 0 && d === 365)
            assert.deepEqual(result.hazards, [1, 0, 2]);
        }
      }
      ordinary.forEach((v, k) => close(v, count[k]));
    }
  }
});

test("seasonal analyst benchmarks reconcile to annual pricing by filter, segment and peril after migration", () => {
  const g = create(47);
  for (const [line, names] of segments.entries()) {
    for (const segment of names.keys()) {
      const a = g.agents.find((a) => a.line === line && a.segment === segment)!;
      a.count = 25;
      g.contracts[a.id] = standard(g.p, line);
      trackBook(g, a, a.count, g.contracts[a.id]);
    }
  }
  const original = g.cube;
  Reflect.deleteProperty(original, "groupRisks");
  restoreAnalytics(g, g.agents);
  assert.notEqual(g.cube, original);
  for (g.day = 1; g.day <= 365; g.day++) accrue(g);
  for (const l of world.lines.keys()) {
    const rows = g.month.l[l]!,
      matrix = g.month.k[l]!;
    original.expClaims[l].forEach((v, c) => close(rows[M.expClaims][c], v));
    original.expCost[l].forEach((v, c) => close(rows[M.expCost][c], v));
    original.kClaims[l].forEach((v, i) => close(matrix[2][i], v));
    original.kCost[l].forEach((v, i) => close(matrix[3][i], v));
  }
});

test("prevention forecasts reward timing a riding campaign before the summer peak", () => {
  const g = create(92);
  const a = g.agents.find((a) => a.line === 1 && a.segment === 2)!;
  a.count = 100;
  g.book.push(a.id);
  g.contracts[a.id] = standard(g.p, 1);
  const p = defaultPlan(g, "refresher");
  const spring = quotePlan(g, { ...p, start: 100 });
  const autumn = quotePlan(g, { ...p, start: 275 });
  assert.ok(spring.saved > autumn.saved && autumn.saved > 0);
  close(spring.annualLoss, autumn.annualLoss);
});
