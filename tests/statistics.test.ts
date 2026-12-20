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
import {
  stats,
  trendOf,
  riskRadius,
  riskStroke,
  pulseGeometry,
} from "../src/features/map/statistics";
import { policyBars } from "../src/features/map/settlementBars";
import { densityField } from "../src/features/map/heatmap";
import { PolicyMix } from "../src/features/map/PolicyMix";
import { Reading } from "../src/features/map/Reading";
import { setLanguage } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

test("animated strokes stay inside the risk outline while zooming", () => {
  for (const site of republic(42).sites) {
    for (const scale of [0.55, 1, 2, 4]) {
      const inner = riskRadius(site, 1 / scale) - riskStroke / scale;
      for (const phase of [0, 0.5, 1]) {
        const { radius, width } = pulseGeometry(inner, 4.5 / scale, phase);
        assert.ok(radius > width / 2);
        assert.ok(radius + width / 2 <= inner + 1e-8);
      }
    }
  }
});

test("density combines nearby populations using only the selected census year", () => {
  const rep = republic(42);
  const village = rep.sites.find((s) => s.kind === "village")!;
  const census = {
    ...rep,
    sites: [
      { ...rep.sites[0], x: 300, y: 200 },
      { ...village, x: 342, y: 200 },
    ],
    popAt(id: number, year: number) {
      assert.equal(year, HISTORY - 1);
      return id === village.id ? 20000 : 100000;
    },
  };
  const { values: field } = densityField(census, "population", HISTORY - 1);
  const at = (x: number, y: number) => field[y * 1200 + x];
  assert.ok(at(300, 200) > 100000);
  assert.ok(at(342, 200) > 20000);
  assert.ok(at(300, 200) > at(342, 200));
  assert.equal(at(321, 180), at(321, 220));
  assert.ok(at(321, 200) > at(321, 180));
  assert.equal(at(500, 300), 0);
});

test("incident heatmaps use each category's local case counts for the selected year", () => {
  const rep = republic(42);
  const sites = [
    { ...rep.sites[0], x: 300, y: 200 },
    { ...rep.sites[1], x: 600, y: 200 },
  ];
  for (const stat of families) {
    const t = HISTORY - 2;
    const counts = rep.counts[familyIndex[stat]];
    const { values, peak } = densityField({ ...rep, sites }, stat, t);
    assert.equal(peak, Math.max(1, counts[0][t], counts[1][t]));
    for (const site of sites)
      assert.equal(values[site.y * 1200 + site.x], counts[site.id][t]);
    assert.equal(values[200 * 1200 + 450], 0);
  }
});

test("policy bars count policies in force and scale only to towns and cities", () => {
  const game = create(91);
  const { sites } = republic(game.seed);
  const town = sites.find((site) => site.kind === "town")!;
  const village = sites.find((site) => site.kind === "village")!;
  assert.equal(policyBars(game, sites).max, 0);

  const [a, b, c, d, other] = game.agents;
  Object.assign(a, { site: 0, line: 2, count: 10 });
  Object.assign(b, { site: 0, line: 0, count: 15 });
  Object.assign(c, { site: town.id, line: 2, count: 7 });
  Object.assign(d, { site: village.id, line: 3, count: 40 });
  Object.assign(other, { site: town.id, line: 2, count: 99 });
  game.book.push(a.id, b.id, c.id, d.id);

  const { counts, byLine, max } = policyBars(game, sites);
  assert.equal(counts[0], 25);
  assert.equal(counts[1], 0);
  assert.equal(counts[town.id], 7);
  assert.equal(counts[village.id], 40);
  assert.deepEqual(byLine[0], [15, 0, 10, 0, 0, 0, 0, 0]);
  assert.equal(byLine[town.id][2], 7);
  assert.equal(byLine[village.id][3], 40);
  assert.equal(max, 25);
  a.count = 30;
  assert.equal(policyBars(game, sites).max, 45);
});

test("hover statistics pair labels with values for cities and villages", (ctx) => {
  const rep = republic(42);
  const render = (
    site: (typeof rep.sites)[number],
    mode: "year" | "trend",
    stat: "population" | "theft",
  ) =>
    renderToStaticMarkup(
      createElement(Reading, {
        rep,
        site,
        stat,
        mode,
        t: HISTORY - 1,
        tooltip: true,
      }),
    );
  const city = render(rep.sites[0], "year", "theft");
  assert.match(city, /<dt>Population<\/dt><dd>[\d,]+<\/dd>/);
  assert.match(city, /<dt>per 1,000 households<\/dt><dd>[\d.]+<\/dd>/);
  assert.match(city, /rateChip/);
  const village = rep.sites.find((s) => s.kind === "village")!;
  assert.doesNotMatch(render(village, "year", "population"), /rateChip/);
  setLanguage("nl");
  ctx.after(() => setLanguage("en"));
  assert.match(
    render(village, "trend", "theft"),
    /3-jaarscijfer t.o.v. lokaal gemiddelde over 30 jaar/,
  );
  assert.match(render(village, "trend", "population"), /T.o.v. 2014/);
});

test("the policy tooltip shows empty, single and mixed product books", (ctx) => {
  const render = (byLine: number[]) =>
    renderToStaticMarkup(createElement(PolicyMix, { byLine }));
  assert.match(render([0, 0]), /No active policies here yet/);
  const single = render([12, 0]);
  assert.match(single, /100%/);
  assert.doesNotMatch(single, /Motorbike/);
  assert.match(render([1, 999]), /&lt;1%.*&gt;99%/);
  setLanguage("nl");
  ctx.after(() => setLanguage("en"));
  const mixed = render([750, 0, 250]);
  assert.match(mixed, /Je polissen vandaag.*1\.000/);
  assert.match(mixed, /Auto.*750.*75%/);
  assert.match(mixed, /Fiets \/ e-bike.*250.*25%/);
  assert.match(mixed, /conic-gradient\(.*0turn 0\.75turn, .*0\.75turn 1turn\)/);
});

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
