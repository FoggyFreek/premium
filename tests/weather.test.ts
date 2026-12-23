import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import { create, defaults, standard, type Game } from "../src/engine/model";
import { republic, steady, hazardDay } from "../src/engine/republic";
import {
  temperatureSpells,
  temperaturesOn,
  temperatureRisk,
  weatherPower,
  temperaturePerils,
} from "../src/engine/temperature";
import { provinceWeather, weatherForecast } from "../src/engine/weather";
import { tick } from "../src/engine/tick";
import { claimSeason, seasonOn } from "../src/engine/seasonality";
import { localPerils } from "../src/engine/claims";
import { PERILS } from "../src/engine/risk";
import {
  catalogueEstimate,
  weatherExposure,
  weatherPlan,
  quotePlan,
  protection,
  forecastStrength,
  endDay,
} from "../src/engine/prevention";
import { replay, type Playtest } from "../src/engine/replay";
import { logDecision } from "../src/engine/journal";
import { setLanguage, translator } from "../src/lib/i18n";
import { deserializeGame, serializeGame } from "../src/stores/save";

function company(seed = 8) {
  const g = create(seed, {
    ...defaults,
    samples: 1000,
    products: 0,
    cash: 10000000,
  });
  act(g, { kind: "office", city: 0 });
  return g;
}
function advance(g: Game, day: number) {
  while (g.day < day && !g.ending) tick(g);
  assert.equal(g.day, day);
}
test("a forecast is bounded, deterministic and separate from unpublished damage and historical RNG", () => {
  const g = company(),
    rep = republic(g.seed);
  g.day = 710;
  assert.ok(!weatherForecast(g).some((w) => w.name === "Storm Kaja"));
  g.day++;
  const before = serializeGame(g),
    hazards = JSON.stringify(rep.hazards);
  const watches = weatherForecast(g),
    w = watches.find((w) => w.name === "Storm Kaja")!;
  assert.ok(w.from >= 712 && w.to <= 718 && w.areas.length > 1);
  assert.ok(w.path && !("sites" in w) && !("severity" in w) && !("homes" in w));
  for (const area of w.areas) {
    const reading = provinceWeather(rep, w.to, watches)[area];
    assert.equal(reading.condition, "Windy");
    assert.equal(reading.high, temperaturesOn(rep, w.to)[area].high);
  }
  assert.deepEqual(weatherForecast(g), watches);
  assert.equal(serializeGame(g), before);
  assert.equal(JSON.stringify(rep.hazards), hazards);
  const nearer = weatherForecast({ ...g, day: 715 }).find(
    (v) => v.id === w.id,
  )!;
  assert.ok(nearer.width! < w.width!);
  assert.equal(
    hazardDay(
      rep.hazards.find((h) => h.name === w.name && hazardDay(h) === 718)!,
    ),
    718,
  );
  const calm = company(19700);
  steady(calm.seed);
  assert.deepEqual(temperatureSpells(republic(calm.seed)), []);
  assert.deepEqual(weatherForecast(calm), []);
  assert.deepEqual(claimSeason(republic(calm.seed), calm.p, 1).weather, []);
  g.day = g.p.years * 365;
  assert.deepEqual(weatherForecast(g), []);
});
test("daily readings are seasonal, local and repeatable across the year boundary", () => {
  const g = company(),
    rep = republic(g.seed);
  const before = serializeGame(g);
  const week = Array.from({ length: 7 }, (_, i) =>
    provinceWeather(rep, 362 + i),
  );
  assert.deepEqual(provinceWeather(rep, 366), week[4]);
  assert.notDeepEqual(week[4], provinceWeather(rep, 1));
  assert.notDeepEqual(week[4], provinceWeather(republic(91), 366));
  const average = (first: number, area: number) =>
    Array.from(
      { length: 30 },
      (_, i) => provinceWeather(rep, first + i)[area].temperature,
    ).reduce((a, b) => a + b, 0) / 30;
  for (let area = 0; area < 4; area++) {
    assert.ok(average(185, area) > average(1, area) + 10);
  }
  assert.ok(average(1, 2) < average(1, 3));
  for (const rows of week)
    for (const { low, high, temperature } of rows) {
      assert.ok(low <= temperature && temperature <= high);
    }
  assert.equal(serializeGame(g), before);
});

test("temperature changes ordinary risk and the intensity of weather events", () => {
  const rep = republic(8);
  const cold = temperatureSpells(rep)[0],
    heat = temperatureSpells(rep)[1];
  const power = (kind: "fire" | "storm" | "flood" | "theft", day: number) =>
    weatherPower(rep, day, { ...rep.hazards[0], area: 2, kind, severity: 1 });
  assert.ok(power("storm", cold.start) > 1);
  assert.equal(power("storm", heat.start), 1);
  assert.ok(power("fire", heat.start) > 1);
  assert.equal(power("fire", cold.start), 1);
  assert.equal(power("theft", cold.start), 1);
  assert.ok(power("flood", cold.end + 1) > 1);
  assert.equal(power("flood", heat.start), 1);
  assert.equal(temperatureRisk({ low: 8, high: 18 }), undefined);
  for (const s of [cold, heat]) {
    const lift = (day: number) =>
      temperatureRisk(temperaturesOn(rep, day)[2])?.lift ?? 1;
    assert.ok(lift(s.start + 1) > lift(s.start));
    assert.ok(lift(s.start) > lift(s.start - 1));
  }
});
test("cold and heat change only their local ordinary perils and preserve annual weight", () => {
  const g = company(),
    rep = republic(g.seed);
  g.trends = [];
  const spells = temperatureSpells(rep).slice(0, 4);
  assert.deepEqual(
    spells.map((s) => s.kind),
    ["cold", "heat", "heat", "cold"],
  );
  assert.notDeepEqual(temperatureSpells(republic(91)).slice(0, 4), spells);
  for (const s of spells) {
    g.day = s.start - 7;
    const w = weatherForecast(g).find((w) => w.kind === s.kind)!;
    assert.equal(w.from, s.start);
    assert.deepEqual(w.areas, s.areas);
    const p = weatherPlan(g, w, w.areas[0]);
    assert.equal(quotePlan(g, p).error, "");
    const site = rep.sites.find((site) => s.areas.includes(site.area))!;
    for (const [line, k] of temperaturePerils[s.kind]) {
      const a = {
        ...g.agents.find((a) => a.line === line)!,
        area: site.area,
        site: site.id,
        local: rep.local[site.id][line],
      };
      const i = a.segment * PERILS + k;
      const at = (d: number) => {
        g.day = d;
        return localPerils(g, rep, a).local[k] / seasonOn(d)[line][i];
      };
      const ordinary = at(100);
      for (let day = s.start; day <= s.end; day++) {
        const reading = temperaturesOn(rep, day)[site.area];
        assert.ok(s.kind === "cold" ? reading.low <= -5 : reading.high >= 32);
        const risk = temperatureRisk(reading)!;
        assert.equal(risk.kind, s.kind);
        assert.ok(Math.abs(at(day) / ordinary - risk.lift) < 1e-8);
        const other = rep.sites.find((v) => !s.areas.includes(v.area))!.area;
        const elsewhere =
          claimSeason(rep, g.p, day).weather[other]?.[line * PERILS + k] ?? 1;
        assert.ok(elsewhere < risk.lift);
      }
      let sum = 0;
      for (let day = 1; day <= 365; day++) {
        const season = claimSeason(rep, g.p, day);
        const rate =
          season.rates[line][i] *
          (season.weather[site.area]?.[line * PERILS + k] ?? 1) *
          (season.scales[site.id]?.[line]?.[i] ?? 1);
        assert.ok(rate <= season.peak + 1e-9);
        sum += rate;
      }
      assert.ok(Math.abs(sum - 365) < 1e-8);
    }
  }
});
test("alert validation, public pricing, immediate effect, three-day cutoff and duplicate protection", () => {
  const g = company();
  g.day = 711;
  const w = weatherForecast(g).find((w) => w.kind === "storm")!;
  const p = weatherPlan(g, w, 0),
    q = quotePlan(g, p);
  assert.equal(q.error, "");
  assert.equal(q.peak, g.p.campaignReach);
  assert.equal(q.policies, 0);
  assert.equal(q.setup, 350);
  assert.ok(Math.abs(q.total - 583.1) < 1e-7);
  const modest = weatherPlan(g, w, 2, true, 0);
  assert.ok(Math.abs(quotePlan(g, modest).total - 222.25) < 1e-7);
  const regular = weatherPlan(g, w, 0, false);
  assert.ok(Math.abs(quotePlan(g, regular).total - 593.24) < 1e-7);
  assert.equal(catalogueEstimate(g, p).total, q.total);
  for (const patch of [
    { watch: 0 },
    { key: "heatAlert" },
    { area: -1 },
    { line: 5 },
    { start: p.start + 1 },
    { weeks: 2 },
    { source: 0 },
    { budget: 4 },
  ]) {
    act(g, { kind: "prevent", plan: { ...p, ...patch } });
  }
  assert.equal(g.prevention.length, 0);
  const start = g.cash;
  act(g, { kind: "prevent", plan: p });
  assert.equal(g.cash, start);
  assert.ok(quotePlan(g, p).error);
  const r = g.prevention[0];
  assert.equal(endDay(p), p.start + 2);
  assert.equal(forecastStrength(r, g.day, r.start - 1), 0);
  assert.equal(forecastStrength(r, g.day, r.start), q.peak);
  assert.equal(forecastStrength(r, g.day, r.end + 1), 0);
  const a = g.agents.find((a) => a.line === 5 && a.area === 0)!;
  advance(g, r.start);
  assert.ok(r.launched && r.strength === r.peak);
  const effect = protection(g, a, 1, true);
  assert.ok(effect.sev < 0.9 && effect.freq === 1);
  assert.equal(protection(g, a, 0, false).sev, 1);
  advance(g, r.end);
  assert.ok(r.finished && !r.strength);
  assert.ok(Math.abs(r.spent - q.total) < 1e-6);
  assert.equal(protection(g, a, 1, true).sev, 1);
  assert.equal(g.y.items.awareness, r.spent);
});
test("temperature alerts reduce matching local losses immediately and stop on cancellation", () => {
  for (const kind of ["cold", "heat"] as const) {
    const g = company();
    const spell = temperatureSpells(republic(g.seed)).find(
      (s) => s.kind === kind,
    )!;
    g.day = spell.start - 1;
    const w = weatherForecast(g).find((v) => v.kind === kind)!;
    const area = w.areas[0];
    act(g, { kind: "prevent", plan: weatherPlan(g, w, area) });
    const r = g.prevention[0];
    advance(g, spell.start);
    for (const [line, k] of temperaturePerils[kind]) {
      const a = g.agents.find((a) => a.area === area && a.line === line)!;
      const other = g.agents.find((a) => a.area !== area && a.line === line)!;
      const effect = protection(g, a, k, false);
      assert.ok(effect.freq < 0.91 && effect.sev < 0.94);
      assert.equal(protection(g, other, k, false).freq, 1);
    }
    const spent = r.spent;
    act(g, { kind: "stopPrevention", id: r.id });
    assert.ok(r.stopped && !r.strength);
    advance(g, spell.end);
    assert.equal(r.spent, spent);
  }
});

test("weather alerts use normal campaign slots and keep booked dates when the forecast narrows", () => {
  const g = company();
  g.day = 711;
  const w = weatherForecast(g).find((w) => w.kind === "storm")!;
  const plans = w.areas.map((area) => weatherPlan(g, w, area));
  assert.ok(plans.length >= 3);
  for (const plan of plans.slice(0, 2)) act(g, { kind: "prevent", plan });
  assert.match(quotePlan(g, plans[2]).error, /slot/);
  act(g, { kind: "stopPrevention", id: g.prevention[1].id });
  act(g, { kind: "prevent", plan: plans[2] });
  advance(g, plans[2].start);
  assert.ok(g.prevention[0].launched && g.prevention[2].launched);
  assert.equal(g.prevention[1].spent, 0);
});

test("alert reservations survive plain and compressed saves and replay a real cold spell", () => {
  const g = company();
  advance(g, 10);
  const w = weatherForecast(g)[0],
    p = weatherPlan(g, w, 2);
  assert.equal(w.kind, "cold");
  const logs: Playtest["logs"] = [
    { day: 0, kind: "decision", action: { kind: "office", city: 0 } },
    { day: g.day, kind: "decision", action: { kind: "prevent", plan: p } },
  ];
  act(g, { kind: "prevent", plan: p });
  const raw = serializeGame(g);
  advance(g, 20);
  for (const next of [
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
    replay({ seed: g.seed, day: g.day, initial: g.initial, logs }),
  ]) {
    advance(next, g.day);
    assert.deepEqual(
      JSON.parse(serializeGame(next)),
      JSON.parse(serializeGame(g)),
    );
  }
  assert.ok(g.prevention[0].spent > 0);
  assert.ok(quotePlan(g, weatherPlan(g, weatherForecast(g)[0], 2)).error);
});
test("warnings count in-force policies with matching modules and display Dutch journal text", () => {
  const g = company(91);
  const w = weatherForecast(g).find((w) => w.kind === "flood")!;
  const area = w.areas[0],
    a = g.agents.find((a) => a.line === 5 && a.area === area)!;
  a.count = 42;
  g.book.push(a.id);
  g.contracts[a.id] = standard(g.p, 5);
  assert.equal(weatherExposure(g, "flood")[area][5], 42);
  g.contracts[a.id].modules = [
    { id: "p1", mode: "included", limit: 2000, price: 0 },
  ];
  assert.equal(weatherExposure(g, "flood")[area][5], 0);
  assert.equal(weatherExposure(g, "storm")[area][5], 42);
  const plan = weatherPlan(g, w, area);
  logDecision(g, { kind: "prevent", plan });
  const key = g.journal!.entries.at(-1)!.label;
  const tr = translator("map");
  try {
    setLanguage("nl");
    assert.equal(tr(key), "Waarschuwing voor hoogwater inplannen · 3 dagen");
    assert.equal(tr("Frost alert · Started"), "Vorstwaarschuwing · Gestart");
    assert.equal(tr("Heatwave"), "Hittegolf");
  } finally {
    setLanguage("en");
  }
});
