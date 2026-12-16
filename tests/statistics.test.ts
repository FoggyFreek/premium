import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { create } from "../src/engine/model";
import { exposures } from "../src/engine/localRisk";
import {
  families,
  familyIndex,
  familyInfo,
  HISTORY,
  lineWeights,
  nationalRate,
  observedFactor,
  republic,
  unitsFor,
  type Family,
} from "../src/engine/republic";
import { perils, perilShares } from "../src/engine/risk";
import { stats, trendOf } from "../src/features/map/statistics";
import { createChartWindow } from "./chartWindow";

test("claim weights, tariff and atlas use the same local and national proportions", () => {
  const rep = republic(91);
  const t = HISTORY;
  const national = [0, 0, 0, 0.2465, 0, 0, 0, 0.195];
  for (const [l, names] of perils.entries()) {
    assert.deepEqual(Object.keys(exposures[l]), names);
    assert.ok(Math.abs((lineWeights[l].one ?? 0) - national[l]) < 1e-10);
    for (const { id } of rep.sites) {
      let priced = 0,
        observed = 0;
      names.forEach((name, k) => {
        const mix = exposures[l][name];
        const sum = Object.values(mix).reduce((a, b) => a + b, 0);
        assert.ok(sum > 0 && sum <= 1 + 1e-10);
        let current = 1 - sum,
          published = 1 - sum;
        for (const key of Object.keys(mix) as Family[]) {
          const f = familyIndex[key];
          current += (mix[key]! * rep.rel[f][id][t]) / rep.scale[f];
          published +=
            (mix[key]! * rep.rates[f][id][t]) /
            rep.natObserved[f] /
            rep.scale[f];
        }
        assert.ok(Math.abs(current - rep.current[t][id][l][k]) < 1e-10);
        priced += perilShares[l][k] * rep.local[id][l].history[k];
        observed += perilShares[l][k] * published;
      });
      assert.ok(Math.abs(priced - rep.basis[id][l]) < 1e-10);
      assert.ok(
        Math.abs(observed - observedFactor(rep, [id], l, t, t)) < 1e-10,
      );
    }
  }
  assert.deepEqual(exposures[0].Glass, {
    hail: 0.35,
    collision: 0.3,
    vandalism: 0.2,
    storm: 0.15,
  });
  assert.deepEqual(exposures[5].Water, {
    waterDamage: 0.7,
    flood: 0.2,
    storm: 0.1,
  });
  assert.deepEqual(exposures[7]["Pet damage"], {
    propertyDamage: 0.4,
    personalAccident: 0.25,
  });
  assert.deepEqual(exposures[3].Baggage, {
    travelIncident: 0.65,
    travelDisruption: 0.15,
  });
});

test("all seven layers have records, trends and consistent denominators across the map", async (ctx) => {
  const window = createChartWindow();
  ctx.after(() => window.close());
  const { SitePanel } = await import("../src/features/map/SitePanel");
  const g = create(91),
    rep = republic(g.seed),
    t = HISTORY - 1;
  assert.equal(stats.length, 16);
  assert.deepEqual(
    new Set(stats.map((s) => s.id)),
    new Set(["population", ...families]),
  );
  const panels = [false, true].map((whole) =>
    renderToStaticMarkup(
      createElement(SitePanel, {
        g,
        rep,
        site: rep.sites[0],
        whole,
        setWhole() {},
        t,
        pub: HISTORY,
        stat: "travelDisruption",
        mode: "year",
        onClose() {},
      }),
    ),
  );
  for (const key of [
    "waterDamage",
    "hail",
    "vandalism",
    "personalAccident",
    "propertyDamage",
    "travelIncident",
    "travelDisruption",
  ] as const) {
    const f = familyIndex[key];
    assert.equal(stats.find((s) => s.id === key)?.unlock, 0);
    for (const html of panels)
      assert.ok(
        html.includes(familyInfo[key].label + " " + familyInfo[key].unit),
      );
    for (const year of [0, t, HISTORY, HISTORY + 19]) {
      let counts = 0,
        units = 0;
      for (const { id } of rep.sites) {
        const n = rep.counts[f][id][year],
          u = unitsFor(rep, f, id, year);
        assert.ok(Number.isInteger(n) && n >= 0);
        assert.equal(rep.rates[f][id][year], (1000 * n) / u);
        counts += n;
        units += u;
      }
      assert.ok(counts > 0);
      assert.equal(nationalRate(rep, f, year), (1000 * counts) / units);
    }
    assert.ok(Number.isFinite(trendOf(rep, key, 0, t)));
    assert.ok(new Set(rep.expected[f].map((row) => row[t])).size > 1);
  }
});
