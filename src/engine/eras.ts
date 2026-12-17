import type { Family } from "./republic";

// One reproducible stream per process. Changes in one province or catalogue
// cannot consume the next storm's draw. No game or UI RNG enters this module.
export function historySeed(seed: number, channel: string, year = 0) {
  let x = seed ^ Math.imul(year, 0x9e3779b1);
  for (const c of channel) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0 || 1;
}

function stream(seed: number, channel: string) {
  let x = historySeed(seed, channel);
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

const dimensions = [
  "economicStability",
  "inequality",
  "urbanisation",
  "institutionalQuality",
  "socialCohesion",
  "infrastructure",
  "climateExposure",
  "technologyAdoption",
  "populationAgeing",
  "internationalDependence",
  "tourismCulture",
  "insuranceMaturity",
] as const;
type Trait = (typeof dimensions)[number];
type Traits = Record<Trait, number>;
const warmup = 30;
const bound = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));

type Template = {
  key: string;
  name: string;
  description: string;
  families: Family[];
  years: [number, number];
  trait: Trait;
  direction: number;
  follows?: string;
};
function episode(
  key: string,
  name: string,
  description: string,
  families: Family[],
  years: [number, number],
  trait: Trait,
  direction = 1,
  follows?: string,
): Template {
  return { key, name, description, families, years, trait, direction, follows };
}

// Each process can be quiet or in one phase, independently of the others.
// Families describe public signals for the archive. Effects act via the state below.
const processes = {
  economy: [
    episode(
      "boom",
      "Investment boom",
      "New jobs fill commuter routes and give households more to spend.",
      ["collision", "travelIncident"],
      [4, 9],
      "economicStability",
    ),
    episode(
      "slump",
      "Credit squeeze",
      "Layoffs reduce commuting and leave households postponing repairs.",
      ["crime", "burglary", "fraud", "collision", "waterDamage"],
      [3, 6],
      "economicStability",
      -1,
      "boom",
    ),
    episode(
      "recovery",
      "Jobs recovery",
      "Reopened workplaces restore incomes and road traffic.",
      ["collision", "crime", "vandalism"],
      [3, 6],
      "institutionalQuality",
      1,
      "slump",
    ),
  ],
  demographics: [
    episode(
      "migration",
      "Rush to the cities",
      "New arrivals crowd city roads and rental homes.",
      ["theft", "propertyDamage", "collision"],
      [6, 12],
      "urbanisation",
    ),
    episode(
      "return",
      "Small-town revival",
      "Families move out of the cities and travel farther to work.",
      ["collision", "personalAccident"],
      [5, 10],
      "socialCohesion",
      1,
      "migration",
    ),
    episode(
      "age",
      "Retirement wave",
      "An older population makes fewer daily journeys and suffers more falls.",
      ["personalAccident", "collision", "travelIncident"],
      [7, 14],
      "populationAgeing",
    ),
  ],
  crime: [
    episode(
      "rings",
      "Organised theft",
      "Resale networks make stolen vehicles and household goods easier to sell.",
      ["theft", "burglary", "crime", "fraud"],
      [3, 8],
      "inequality",
    ),
    episode(
      "security",
      "Neighbourhood watch",
      "Residents and police coordinate patrols and improve locks.",
      ["theft", "burglary", "vandalism"],
      [4, 9],
      "socialCohesion",
      1,
      "rings",
    ),
    episode(
      "enforcement",
      "Fraud inquiry",
      "Investigators match records across insurers. More attempts come to light.",
      ["fraud", "crime"],
      [3, 6],
      "institutionalQuality",
      1,
      "rings",
    ),
  ],
  transport: [
    episode(
      "safety",
      "Safer roads",
      "Redesigned junctions reduce conflict between drivers and cyclists.",
      ["collision", "personalAccident"],
      [5, 10],
      "infrastructure",
      1,
      "cars",
    ),
    episode(
      "cycling",
      "Cycling boom",
      "Bike ownership rises faster than secure parking capacity.",
      ["theft", "personalAccident"],
      [4, 9],
      "urbanisation",
    ),
    episode(
      "cars",
      "Car ownership boom",
      "New drivers and heavier traffic put pressure on roads.",
      ["collision", "propertyDamage"],
      [4, 8],
      "urbanisation",
      -1,
    ),
  ],
  housing: [
    episode(
      "decay",
      "Maintenance backlog",
      "Postponed repairs leave pipes and wiring vulnerable.",
      ["waterDamage", "fire", "flood"],
      [5, 10],
      "infrastructure",
      -1,
    ),
    episode(
      "renewal",
      "Housing renewal",
      "New roofs and plumbing replace worn fittings. Renovations cause some accidental damage.",
      ["waterDamage", "fire", "propertyDamage"],
      [5, 10],
      "infrastructure",
      1,
      "decay",
    ),
    episode(
      "defects",
      "Building defects",
      "Water ingress exposes shortcuts in new housing.",
      ["waterDamage", "storm", "propertyDamage"],
      [3, 7],
      "institutionalQuality",
      -1,
    ),
  ],
  climate: [
    episode(
      "wet",
      "Years of rain",
      "Saturated ground and frequent storms strain drainage systems.",
      ["flood", "storm", "waterDamage", "hail"],
      [5, 11],
      "climateExposure",
    ),
    episode(
      "freeze",
      "Hard winters",
      "Icy roads, falls and burst pipes become common.",
      ["waterDamage", "collision", "personalAccident"],
      [3, 6],
      "climateExposure",
    ),
    episode(
      "dry",
      "Prolonged drought",
      "Dry vegetation carries fire while rivers run low.",
      ["fire", "flood", "storm"],
      [3, 7],
      "climateExposure",
    ),
  ],
  international: [
    episode(
      "tourism",
      "Package holiday boom",
      "Packed resorts and busy airports put pressure on baggage handling.",
      ["travelIncident", "travelDisruption"],
      [4, 9],
      "tourismCulture",
    ),
    episode(
      "health",
      "Travel health crisis",
      "Illness and restrictions interrupt departures and keep people at home.",
      ["travelIncident", "travelDisruption", "collision"],
      [2, 4],
      "internationalDependence",
    ),
    episode(
      "travel",
      "Routes reopen",
      "Airlines restore capacity and holidaymakers return.",
      ["travelDisruption", "travelIncident"],
      [3, 6],
      "internationalDependence",
      1,
      "health",
    ),
  ],
  insurance: [
    episode(
      "litigation",
      "Compensation boom",
      "More households pursue compensation for injuries and accidental damage.",
      ["personalAccident", "propertyDamage", "fraud"],
      [4, 8],
      "insuranceMaturity",
    ),
    episode(
      "distrust",
      "Loss of trust",
      "Disputes deter households from buying cover or reporting losses.",
      ["fraud", "propertyDamage", "crime"],
      [3, 7],
      "socialCohesion",
      -1,
      "litigation",
    ),
    episode(
      "digital",
      "Digital claims",
      "Online reporting and automated checks speed up detection.",
      ["fraud", "propertyDamage"],
      [4, 9],
      "technologyAdoption",
    ),
  ],
};

export type Era = Pick<
  Template,
  "key" | "name" | "description" | "families"
> & {
  id: string;
  start: number;
  end: number; // exclusive
  publicAt: number;
  intensity: number;
};

function chronology(seed: number, years: number, bias: Traits) {
  const eras: Era[] = [];
  for (const [channel, options] of Object.entries(processes)) {
    const draw = stream(seed, channel);
    let next = -warmup + Math.floor(draw() * 8);
    let previous = "";
    while (next < years) {
      const weights = options.map((o) => {
        if (o.key === "digital" && next < 0) return 0;
        // Allow recurrent booms without forcing an intervening crisis.
        const recurrence = previous === o.key ? 0.6 : 1;
        const rarity = o.key === "health" ? 0.16 : o.key === "slump" ? 0.6 : 1;
        if (
          (o.key === "recovery" || o.key === "travel") &&
          previous !== o.follows
        )
          return 0;
        const pressure = eras.some(
          (e) => e.key === "slump" && e.start < next && e.end + 2 >= next,
        );
        const stressed =
          pressure && ["rings", "decay", "distrust"].includes(o.key);
        return (
          recurrence *
          rarity *
          Math.exp(1.15 * bias[o.trait] * o.direction) *
          (previous === o.follows ? 4 : 1) *
          (stressed ? 3 : 1)
        );
      });
      let u = draw() * weights.reduce((s, w) => s + w, 0);
      const selected = options.find((_, i) => (u -= weights[i]) < 0)!;
      const {
        key,
        name,
        description,
        families,
        years: [min, max],
      } = selected;
      const end = next + min + Math.floor(draw() * (max - min + 1));
      eras.push({
        key,
        name,
        description,
        families,
        id: key + "-" + next,
        start: next,
        end,
        publicAt: next + Math.min(end - next - 1, Math.floor(3 * draw())),
        intensity: 0.65 + draw() * 0.8,
      });
      previous = key;
      const pause = key === "health" || key === "slump" ? 3 : 16;
      next = end + Math.floor(draw() * pause);
      if (next === end && pause > 3) next++;
    }
  }
  return eras.sort((a, b) => a.start - b.start);
}

function phase(eras: Era[], t: number) {
  const level: Record<string, number> = {};
  for (const e of eras) {
    if (e.start > t) break;
    const age = t - e.end;
    if (age >= 10) continue;
    const duration = e.end - e.start;
    const amplitude =
      age < 0
        ? Math.min(
            1,
            (t - e.start + 1) / (0.4 * duration),
            -age / (0.32 * duration),
          )
        : 0.32 * Math.exp(-age / 3);
    level[e.key] = (level[e.key] || 0) + e.intensity * amplitude;
  }
  return (key: string) => level[key] || 0;
}

const sectorNames = [
  "Manufacturing",
  "Agriculture",
  "Tourism",
  "Finance",
  "Technology",
  "Retail/logistics",
  "Public services",
];
const initial = [
  [14, 4, 10, 21, 17, 17, 17],
  [30, 8, 7, 9, 10, 22, 14],
  [17, 25, 15, 7, 7, 12, 17],
  [15, 14, 24, 9, 8, 17, 13],
];
function shares(weights: number[]) {
  const sum = weights.reduce((n, w) => n + w, 0);
  return Object.fromEntries(weights.map((w, i) => [sectorNames[i], w / sum]));
}

export function nationalHistory(seed: number, years: number) {
  const identity = stream(seed, "identity");
  const traits = Object.fromEntries(
    dimensions.map((k) => [k, Math.floor(identity() * 101)]),
  ) as Traits;
  const bias = Object.fromEntries(
    dimensions.map((k) => [k, traits[k] / 50 - 1]),
  ) as Traits;
  const eras = chronology(seed, years, bias);
  const profiles = initial.map((weights, a) => {
    const draw = stream(seed, "profile" + a);
    return {
      sectors: shares(weights.map((w) => w * Math.exp(1.6 * (draw() - 0.5)))),
    };
  });
  const innovations = [
    "jobs",
    "weather",
    "technology",
    "crimePressure",
    "trade",
    "disorder",
  ].map((k) => stream(seed, k));
  const memory = innovations.map(() => 0);
  const provinces = profiles.map((_, a) => ({
    maintenance: 0,
    jobs: 0,
    growth: 0,
    activity: 0,
    draw: stream(seed, "localEconomy" + a),
  }));
  function year(t: number) {
    const e = phase(eras, t);
    const [cycle, weather, invention, unrest, trade, disorder] =
      innovations.map(
        (draw, i) => (memory[i] = 0.73 * memory[i] + (draw() - 0.5) * 0.72),
      );
    const confidence = e("boom") + 0.6 * e("recovery") - e("slump") + cycle;
    const ageing = bias.populationAgeing + e("age") + 0.012 * t;
    const urban = bias.urbanisation + e("migration") - e("return");
    const tech = bias.technologyAdoption + invention + 0.018 * t + e("digital");
    const vulnerability = 0.5 * bias.climateExposure + weather;
    const wet = e("wet") - 0.65 * e("dry") + vulnerability;
    const ice = e("freeze");
    const outside = bias.internationalDependence + trade;
    const holidays =
      bias.tourismCulture +
      e("tourism") +
      0.5 * e("travel") -
      1.6 * e("health");
    const reporting =
      bias.insuranceMaturity + e("litigation") - e("distrust") + 0.4 * tech;
    const deterrence =
      bias.institutionalQuality + e("security") + 0.45 * e("enforcement");
    return profiles.map(({ sectors: base }, a) => {
      const p = provinces[a];
      const sectors = shares(
        Object.values(base).map(
          (w, i) =>
            w *
            Math.exp(
              [
                0.14 * confidence - 0.007 * t,
                -0.13 * urban - 0.005 * t,
                0.19 * holidays,
                0.12 * confidence,
                0.17 * tech + 0.013 * t,
                0.09 * outside,
                -0.07 * confidence,
              ][i],
            ),
        ),
      );
      const industrial = sectors.Manufacturing + sectors["Retail/logistics"];
      const visitors = sectors.Tourism;
      p.activity = 0.82 * p.activity + (p.draw() - 0.5) * 0.75;
      const jobs =
        p.activity +
        confidence * (0.66 + industrial) +
        visitors * holidays +
        industrial * 0.25 * outside;
      // The labour market responds gradually. Last year's unemployment feeds
      // this year's maintenance backlog even when the economy is recovering.
      p.maintenance =
        0.83 * p.maintenance + 0.17 * (-p.jobs + e("decay") - e("renewal"));
      p.jobs = 0.55 * p.jobs + 0.45 * jobs;
      p.growth =
        0.8 * p.growth + 0.2 * (p.jobs + sectors.Technology - ageing * 0.4);
      const unemployment = bound(
        6 - 1.7 * bias.economicStability - 3 * p.jobs,
        2,
        18,
      );
      const stress = (unemployment - 6) / 3;
      const neglect =
        p.maintenance - 0.65 * bias.infrastructure + 0.6 * e("defects");
      const crime =
        0.57 * stress +
        0.6 * bias.inequality -
        0.45 * bias.socialCohesion +
        0.35 * urban +
        unrest +
        e("rings") -
        0.66 * deterrence;
      const traffic =
        0.7 * jobs +
        industrial -
        0.3 +
        e("cars") +
        0.4 * e("return") -
        0.45 * ageing -
        0.6 * e("health");
      const travel =
        0.4 * jobs + holidays * (0.8 + 1.5 * visitors) + 0.3 * outside;
      const trips = bound(1.4 * Math.exp(0.23 * travel), 0.35, 3.5);
      const injury =
        0.15 * ageing + 0.12 * ice + 0.08 * reporting - 0.12 * e("safety");
      const rates: Record<Family, number> = {
        theft: 0.24 * crime + 0.16 * e("cycling") - 0.07 * tech,
        burglary: 0.23 * crime + 0.1 * neglect - 0.11 * tech,
        collision:
          0.14 * traffic +
          0.15 * ice -
          0.18 * e("safety") -
          0.07 * bias.infrastructure,
        fire:
          0.27 * neglect +
          0.24 * e("dry") +
          0.1 * ice +
          0.32 * (industrial - 0.3),
        crime: 0.19 * crime + 0.05 * reporting,
        fraud:
          0.16 * stress +
          0.13 * crime -
          0.14 * deterrence +
          0.1 * e("litigation"),
        flood: 0.38 * wet + 0.13 * neglect,
        storm: 0.29 * wet + 0.09 * neglect,
        waterDamage: 0.21 * neglect + 0.14 * wet + 0.22 * ice,
        hail: 0.28 * wet + 0.13 * ice,
        vandalism: 0.19 * crime + 0.27 * disorder - 0.09 * bias.socialCohesion,
        personalAccident: injury + 0.1 * e("cycling") + 0.04 * traffic,
        propertyDamage:
          0.13 * reporting +
          0.12 * e("renewal") +
          0.08 * urban +
          0.08 * neglect,
        travelIncident:
          0.13 * outside +
          0.11 * ageing +
          0.27 * e("health") +
          0.08 * e("tourism"),
        travelDisruption:
          0.17 * outside +
          0.13 * wet +
          0.42 * e("health") +
          0.08 * travel -
          0.12 * e("travel"),
      };
      const demand = [
        0.09 * traffic + 0.4 * (industrial - 0.3),
        0.07 * traffic -
          0.05 * ageing +
          0.35 * (sectors["Retail/logistics"] - 0.17),
        0.16 * e("cycling") + 0.07 * urban + 0.5 * (sectors.Technology - 0.12),
        0.21 * travel + 0.6 * (visitors - 0.14),
        0.1 * holidays + 0.06 * ageing + 0.45 * (sectors.Agriculture - 0.12),
        0.1 * neglect + 0.06 * wet + 0.4 * (sectors.Finance - 0.12),
        0.09 * crime + 0.06 * urban + 0.4 * (sectors.Technology - 0.12),
        0.1 * reporting +
          0.04 * ageing +
          0.5 * (sectors["Public services"] - 0.15),
      ].map((x) =>
        bound(Math.exp(x + 0.07 * jobs + 0.06 * reporting), 0.6, 1.55),
      );
      return {
        sectors,
        demand,
        rates,
        unemployment,
        neglect,
        ageing,
        traffic,
        trips,
        wet,
        growth: 0.003 * p.growth,
        migration: 0.004 * urban,
        detection: Math.exp(
          0.18 * e("enforcement") +
            0.12 * tech +
            0.08 * reporting +
            0.12 * bias.institutionalQuality,
        ),
        epidemic: Math.exp(0.75 * e("health") + 0.17 * outside),
        drought: e("dry"),
      };
    });
  }
  for (let t = -warmup; t < 0; t++) year(t);
  const economy = Array.from({ length: years }, (_, t) => year(t));
  return { traits, eras, profiles, economy };
}
