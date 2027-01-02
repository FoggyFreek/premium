import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { create, standard, world } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { provinceRings } from "../src/engine/geo";
import { decimal, rounded } from "../src/lib/format";
import { exposures } from "../src/engine/localRisk";
import {
  families,
  familyIndex,
  familyInfo,
  HISTORY,
  lineWeights,
  nationalRate,
  observedFactor,
  provinceRate,
  republic,
  unitsFor,
  type Family,
} from "../src/engine/republic";
import { perils, perilShares } from "../src/engine/risk";
import {
  stats,
  extras,
  total,
  value,
  trendOf,
  populationRadius,
  neutralRing,
  hex,
  type Look,
  riskStroke,
  pulseGeometry,
} from "../src/features/map/statistics";
import { drawData } from "../src/features/map/drawing";
import { competitorBars, policyBars } from "../src/features/map/settlementBars";
import { densityField } from "../src/features/map/heatmap";
import { PolicyMix } from "../src/features/map/PolicyMix";
import { Reading } from "../src/features/map/Reading";
import { setLanguage } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

test("fraud is a one-analyst statistic and overlays are independent of staffing", () => {
  assert.equal(stats.find(({ id }) => id === "fraud")?.unlock, 1);
  assert.deepEqual(
    extras.map(({ id }) => id),
    ["plains", "tracks", "hazards", "book", "rivals"],
  );
});

test("animated strokes stay inside the risk outline while zooming", () => {
  for (const site of republic(42).sites) {
    for (const scale of [0.55, 1, 2, 4]) {
      const inner =
        populationRadius(republic(42).popAt(site.id, HISTORY - 1), scale) /
          scale -
        riskStroke / scale;
      for (const phase of [0, 0.5, 1]) {
        const { radius, width } = pulseGeometry(inner, 4.5 / scale, phase);
        assert.ok(radius > width / 2);
        assert.ok(radius + width / 2 <= inner + 1e-8);
      }
    }
  }
});

test("all views match the selected year's population scale at every zoom", () => {
  const game = create(42),
    rep = republic(game.seed),
    site = rep.sites[0];
  const extra: Look["extra"] = {
    book: false,
    rivals: false,
    plains: false,
    tracks: false,
    hazards: false,
  };
  assert.ok(
    populationRadius(rep.popAt(0, 0), 1) <
      populationRadius(rep.popAt(0, HISTORY - 1), 1),
  );
  for (const t of [0, HISTORY - 1])
    for (const mode of ["year", "trend"] as const)
      for (const { id: stat } of stats)
        for (const zoom of [0.75, 2]) {
          let radius = 0,
            colour = 0,
            match = false;
          const gr = {
            clear() {},
            circle(x: number, y: number, r: number) {
              match = x === site.x && y === site.y;
              if (match) radius = r;
              return this;
            },
            stroke(style: { color: number }) {
              if (match) colour = style.color;
              return this;
            },
            fill() {
              return this;
            },
          };
          drawData(
            gr as unknown as Parameters<typeof drawData>[0],
            rep,
            game,
            { stat, t, mode, extra, selected: -1 },
            zoom,
          );
          assert.ok(
            Math.abs(
              radius * zoom - populationRadius(rep.popAt(site.id, t), zoom),
            ) < 1e-6,
          );
          if (mode === "year" && stat === "population")
            assert.equal(colour, hex(neutralRing));
        }
});

test("province selection outlines its map boundary instead of circling the capital", () => {
  const game = create(42),
    rep = republic(game.seed);
  const look: Look = {
    stat: "population",
    mode: "year",
    t: HISTORY - 1,
    selected: 0,
    extra: {
      book: false,
      rivals: false,
      plains: false,
      tracks: false,
      hazards: false,
    },
  };
  let circles = 0;
  const polygons: number[][] = [];
  const gr = {
    clear() {
      circles = polygons.length = 0;
    },
    poly(points: number[]) {
      polygons.push(points);
      return this;
    },
    circle() {
      circles++;
      return this;
    },
    fill() {
      return this;
    },
    stroke() {
      return this;
    },
  };
  const draw = (selected: Look["selected"]) =>
    drawData(
      gr as unknown as Parameters<typeof drawData>[0],
      rep,
      game,
      { ...look, selected },
      1,
    );
  draw(-1);
  const unselected = circles;
  for (const [province, ring] of provinceRings.entries()) {
    draw({ province });
    assert.equal(circles, unselected);
    assert.deepEqual(polygons[0], ring.flat());
  }
  draw(0);
  assert.equal(circles, unselected + 1);
  assert.equal(polygons.length, 0);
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
  const bikes = policyBars(game, sites, 2);
  assert.equal(bikes.max, 10);
  assert.equal(bikes.counts[town.id], 7);
  assert.deepEqual(bikes.byLine, byLine);
  assert.equal(policyBars(game, sites, 3).max, 0);
  assert.equal(policyBars(game, sites, 0).counts[0], 15);
  a.count = 30;
  assert.equal(policyBars(game, sites).max, 45);
});

test("competitor bars project only live insured households and use one scale with the actual player book", () => {
  const g = create(91);
  const { sites } = republic(g.seed);
  const town = sites.find((site) => site.kind === "town")!.id;
  const village = sites.find((site) => site.kind === "village")!.id;
  const weight = g.p.population / g.agents.length;
  for (const a of g.agents) a.owner = -1;
  function place(id: number, owner: number, site: number, line: number) {
    const a = g.agents[id];
    Object.assign(a, { owner, site, line });
    a.owns[line] = true;
    return a;
  }
  const car = place(0, 1, 0, 0);
  place(1, 1, 0, 3);
  place(2, 2, town, 0);
  place(3, 0, 0, 0).count = 17;
  g.book.push(3);
  place(4, 1, 0, 0).owns[0] = false;
  for (let id = 5; id < 9; id++) place(id, 2, village, 0);
  const before = JSON.stringify(g);
  const all = competitorBars(g, sites, -1, policyBars(g, sites));
  assert.equal(JSON.stringify(g), before);
  assert.deepEqual(
    all.groups.map((group) => group.counts[0]),
    [17, 2 * weight, 0],
  );
  assert.equal(all.max, 2 * weight);
  assert.equal(all.groups[2].counts[town], weight);
  assert.equal(all.groups[2].counts[village], 4 * weight);
  const cars = competitorBars(g, sites, 0, null);
  assert.deepEqual(
    cars.groups.map((book) => book.owner),
    [1, 2],
  );
  assert.equal(cars.groups[0].counts[0], weight);
  assert.deepEqual(cars.groups[0].byLine, all.groups[1].byLine);
  car.owner = 2;
  const after = competitorBars(g, sites, 0, null);
  assert.deepEqual(
    after.groups.map((group) => group.counts[0]),
    [0, weight],
  );
});

test("hover and detail statistics pair labels with values for cities and villages", (ctx) => {
  const rep = republic(42);
  const render = (
    site: (typeof rep.sites)[number],
    mode: "year" | "trend",
    stat: "population" | "theft",
  ) =>
    renderToStaticMarkup(
      createElement(Reading, {
        rep,
        scope: site.id,
        stat,
        mode,
        t: HISTORY - 1,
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

test("regional stats show four indicators and the applicable prices without a pricing paragraph", async (ctx) => {
  const window = createChartWindow();
  ctx.after(() => {
    setLanguage("en");
    window.close();
  });
  const { RegionalPricing } =
    await import("../src/features/map/RegionalPricing");
  const g = create(36489);
  const rep = republic(g.seed);
  const root = window.document.createElement("div");
  const line = 2;
  const render = (ids = [0], pub = HISTORY) => {
    root.innerHTML = renderToStaticMarkup(
      createElement(RegionalPricing, { g, rep, ids, area: 0, pub }),
    );
    const table = root.querySelector("table")!;
    assert.equal(table.tHead!.rows[0].cells.length, g.office < 0 ? 5 : 6);
    assert.doesNotMatch(root.textContent!, /€/);
    assert.equal(table.tBodies[0].rows.length, world.lines.length);
    return Array.from(
      table.tBodies[0].rows[line].cells,
      (cell) => cell.textContent,
    );
  };
  const indicators = ["Bike / e-bike", "1.83×", "1.90×", "0.98×", "1.33×"];
  assert.deepEqual(render(), indicators);
  assert.equal(
    root.querySelector("thead th:nth-child(3)")!.textContent,
    "Past\n3-yr risk",
  );
  assert.equal(root.querySelector(".regionalPricing .hint"), null);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "product", line, value: standard(g.p, line) });
  g.unlocked.push("local-pricing");
  act(g, { kind: "region", line, area: 0, value: 1.1 });
  assert.deepEqual(render(), [...indicators, "+10%"]);
  const ids = rep.sites.filter((s) => s.area === 0).map((s) => s.id);
  act(g, {
    kind: "product",
    line,
    value: {
      ...g.products[line]!,
      localPrices: { 0: { city: 1.2, towns: 0.95 } },
    },
  });
  assert.deepEqual(render(), [...indicators, "+20%"]);
  for (const kind of ["town", "village"]) {
    const id = ids.find((id) => rep.sites[id].kind === kind)!;
    assert.equal(render([id]).at(-1), "−5%");
  }
  setLanguage("nl");
  assert.equal(render(ids, HISTORY + 1).at(-1), "+20%−5%");
  assert.equal(root.querySelector(".regionalPricing .hint"), null);
  assert.ok(root.querySelector('output[aria-label*="hoofdstad van"]'));
  assert.equal(
    root.querySelector("thead th:nth-child(3)")!.textContent,
    "3-jaarsrisico",
  );
  assert.match(root.textContent!, /Historisch risico/);
});

test("province readings pool incidents and exposure before comparing years", () => {
  const rep = republic(91),
    scope = { province: 0 };
  const sites = rep.sites.filter((s) => s.area === scope.province);
  const population = (t: number) =>
    sites.reduce((n, s) => n + rep.popAt(s.id, t), 0);
  for (const t of [0, 1, 10, HISTORY - 1]) {
    assert.equal(total(rep, "population", scope, t), population(t));
    assert.equal(
      trendOf(rep, "population", scope, t),
      population(t) / population(Math.max(0, t - 10)),
    );
    for (const stat of families) {
      const f = familyIndex[stat];
      const counts = sites.reduce((n, s) => n + rep.counts[f][s.id][t], 0);
      const units = sites.reduce((n, s) => n + unitsFor(rep, f, s.id, t), 0);
      assert.equal(total(rep, stat, scope, t), counts);
      assert.equal(value(rep, stat, scope, t), (1000 * counts) / units);
      const rates = Array.from({ length: t + 1 }, (_, k) =>
        provinceRate(rep, f, 0, k),
      );
      const mean = (a: number[]) => a.reduce((n, v) => n + v, 0) / a.length;
      const trend = trendOf(rep, stat, scope, t);
      if (mean(rates))
        assert.ok(
          Math.abs(trend - mean(rates.slice(-3)) / mean(rates)) < 1e-10,
        );
      else assert.ok(Number.isNaN(trend));
    }
  }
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
  const renderPanel = (whole: boolean, site = rep.sites[0]) =>
    renderToStaticMarkup(
      createElement(SitePanel, {
        g,
        rep,
        site,
        whole,
        t,
        pub: HISTORY,
        stat: "travelDisruption",
        mode: "year",
        onClose() {},
      }),
    );
  const panels = [renderPanel(false), renderPanel(true)];
  const panel = window.document.createElement("div");
  for (const site of rep.sites.filter((s) => s.kind === "city")) {
    for (const whole of [false, true]) {
      panel.innerHTML = renderPanel(whole, site);
      assert.equal(
        panel.querySelector(".siteHero img")?.getAttribute("src"),
        `/valdoria/${site.name.toLowerCase()}.webp`,
      );
      assert.equal(!!panel.querySelector(".siteHero button"), !whole);
    }
  }
  for (const [site, expected] of [
    [
      rep.sites.find((s) => s.name === "Port Vale")!,
      /^\/valdoria\/towns\/port-vale\.webp$/,
    ],
    [
      rep.sites.find((s) => s.kind === "village" && s.area === 3)!,
      /^\/valdoria\/towns\//,
    ],
  ] as const) {
    panel.innerHTML = renderPanel(false, site);
    const src = panel.querySelector(".siteHero img")!.getAttribute("src")!;
    assert.match(src, expected);
    panel.innerHTML = renderPanel(true, site);
    assert.equal(
      panel.querySelector(".siteHero img")?.getAttribute("src"),
      "/valdoria/saltmere.webp",
    );
  }
  panel.innerHTML = panels[0];
  assert.equal(panel.querySelectorAll(".siteReading dt").length, 3);
  assert.equal(panel.querySelectorAll(".siteReading dd").length, 3);
  assert.equal(
    panel.querySelector(".sitePopulation span")!.textContent,
    rounded(rep.popAt(0, t)) + " residents",
  );
  assert.match(
    panel.querySelector(".siteHero button")!.textContent,
    /Open office.*€1\.2 million/,
  );
  assert.equal(
    panel.querySelector(".siteHero button b")?.getAttribute("title"),
    "€1,200,000",
  );
  assert.match(
    panel.querySelector(".officeBenefit")!.textContent,
    /HQ benefit in Aurel.*Talent 4/,
  );
  assert.match(
    panel.querySelector(".office")!.textContent,
    /HQ benefit.*Talent.*Annual rent/,
  );
  assert.match(panel.querySelector(".localRisks")!.textContent, /high theft/);
  assert.equal(panel.querySelector(".office .localRisks"), null);
  assert.deepEqual(
    Array.from(
      panel.querySelectorAll(".office dt"),
      (label) => label.textContent,
    ),
    ["Talent", "Annual rent"],
  );
  const brennick = rep.sites.find((s) => s.kind === "city" && s.area === 1)!;
  try {
    setLanguage("nl");
    panel.innerHTML = renderPanel(false, brennick);
    assert.match(
      panel.querySelector(".siteHero button")!.textContent,
      /Kantoor openen.*€\s800K/,
    );
    assert.equal(panel.querySelector(".office dd")?.textContent, "3,5 / 5");
  } finally {
    setLanguage("en");
  }
  const f = familyIndex.travelDisruption;
  const rate = provinceRate(rep, f, 0, t);
  const province = { province: 0 };
  for (const kind of ["city", "town", "village"]) {
    const site = rep.sites.find((s) => s.kind === kind && s.area === 0)!;
    panel.innerHTML = renderPanel(true, site);
    assert.equal(panel.querySelector(".office"), null);
    assert.equal(panel.querySelector(".siteHero button"), null);
    assert.equal(
      panel.querySelector(".sitePopulation span")!.textContent,
      rounded(total(rep, "population", province, t)) + " residents",
    );
    assert.match(
      panel.querySelector(".localRisks")!.textContent,
      /Regional risks.*high theft/,
    );
    assert.deepEqual(
      Array.from(
        panel.querySelectorAll(".siteReading dd"),
        (d) => d.textContent,
      ),
      [
        rounded(total(rep, "travelDisruption", province, t)),
        decimal(rate, 1),
        rounded((100 * rate) / nationalRate(rep, f, t)) + "%",
      ],
    );
  }
  act(g, { kind: "office", city: 0 });
  for (const html of [
    renderPanel(false),
    renderPanel(false, rep.sites[1]),
    renderPanel(true),
  ]) {
    panel.innerHTML = html;
    assert.equal(panel.querySelector(".office"), null);
    assert.equal(panel.querySelector(".siteHero button"), null);
    assert.doesNotMatch(panel.querySelector("h2")!.textContent, /HQ/);
    assert.doesNotMatch(panel.textContent, /policies in force|open claims/);
    assert.ok(panel.querySelector(".records .spark"));
    assert.ok(panel.querySelector(".localRisks"));
  }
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
