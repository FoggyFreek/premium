// The Republic of Valdoria as data: settlements, roads and 30 years of seeded
// history (1995–2024), continued for the years the game plays. Every statistic
// comes from one latent process per settlement. The history the player can study
// prices the tariffs; the same process, run forward, sets the claims in play.
import {
  localModel,
  localFrequency,
  lineWeights,
  hazardLines,
} from "./localRisk";
import { perilShares } from "./risk";
import { historySeed, nationalHistory } from "./eras";
import { regionalCalendar } from "./regionalEvents";
import world from "../config/world.json";
import {
  type Point,
  province,
  elevation,
  forestCover,
  floodPlain,
  nearestRiver,
  coastDistance,
  rivers,
} from "./geo";

export const START_YEAR = 1995,
  HISTORY = 30,
  HORIZON = 56;
// Annual simulation rates per 1,000 exposed units, before local variation.
const additionalRates = {
  waterDamage: 26,
  hail: 6,
  vandalism: 12,
  personalAccident: 24,
  propertyDamage: 18,
  travelIncident: 21,
  travelDisruption: 32,
};
type AdditionalFamily = keyof typeof additionalRates;
const additional = Object.keys(additionalRates) as AdditionalFamily[];
export const families = [
  "theft",
  "burglary",
  "collision",
  "fire",
  "crime",
  "fraud",
  "flood",
  "storm",
  ...additional,
] as const;
export type Family = (typeof families)[number];
export const familyInfo: Record<
  Family,
  { label: string; unit: string; per: number; short: string }
> = {
  theft: { label: "Bike & vehicle theft", short: "Theft", unit: "per 1,000 households", per: 1000 },
  burglary: { label: "Burglary", short: "Burglary", unit: "per 1,000 households", per: 1000 },
  collision: { label: "Road collisions", short: "Collisions", unit: "per 1,000 vehicles", per: 1000 },
  fire: { label: "House fires", short: "Fires", unit: "per 1,000 homes", per: 1000 },
  crime: { label: "Recorded crime", short: "Crime", unit: "per 1,000 residents", per: 1000 },
  fraud: { label: "Insurance fraud cases", short: "Fraud", unit: "per 1,000 insured homes", per: 1000 },
  flood: { label: "Homes flooded", short: "Floods", unit: "per 1,000 homes", per: 1000 },
  storm: { label: "Storm damage", short: "Storms", unit: "homes per 1,000", per: 1000 },
  waterDamage: { label: "Water damage", short: "Water", unit: "per 1,000 homes", per: 1000 },
  hail: { label: "Hail damage", short: "Hail", unit: "per 1,000 properties", per: 1000 },
  vandalism: { label: "Vandalism", short: "Vandalism", unit: "per 1,000 residents", per: 1000 },
  personalAccident: { label: "Personal accidents", short: "Accidents", unit: "per 1,000 residents", per: 1000 },
  propertyDamage: { label: "Accidental property damage", short: "Property damage", unit: "per 1,000 households", per: 1000 },
  travelIncident: { label: "Travel incidents", short: "Travel incidents", unit: "per 1,000 trips", per: 1000 },
  travelDisruption: { label: "Travel disruptions", short: "Travel disruptions", unit: "per 1,000 trips", per: 1000 },
};
const F = Object.fromEntries(families.map((f, i) => [f, i])) as Record<Family, number>;
const LATENT = 6; // theft … fraud follow a latent rate; flood and storm come from events.
// Base rates per 1,000 units a year, and the units each statistic counts.
const base = [14, 7, 22, 1.1, 48, 2.2];
const HOUSEHOLD = 2.3;
function unitsOf(f: number, pop: number, trips: number) {
  if (f === F.crime || f === F.vandalism || f === F.personalAccident) return pop;
  if (f === F.travelIncident || f === F.travelDisruption) return pop * trips;
  const homes = pop / HOUSEHOLD;
  if (f === F.collision) return homes * 1.15;
  if (f === F.fraud) return homes * 0.6;
  return homes;
}

export { lineWeights };
// Which statistics a line's book is most exposed to, for the atlas.
export const lineFamilies = lineWeights.map((w) =>
  (Object.entries(w) as [Family | "one", number][])
    .filter(([k]) => k !== "one")
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k as Family),
);

export type Site = {
  id: number;
  name: string;
  kind: "city" | "town" | "village";
  area: number;
  x: number;
  y: number;
  pop: number;
  growth: number;
  urban: boolean;
  river: number;
  riverDistance: number;
  coast: number;
  elevation: number;
  forest: number;
  plain: number;
  road: number;
};
export type Story = {
  site: number;
  kind: string;
  t: number;
  end: number;
  text: string;
  endText: string;
  effects: Partial<Record<Family, number>>;
  permanent: boolean;
};
export type Hazard = {
  id: number;
  kind: "flood" | "storm" | "theft" | "fire";
  name: string;
  t: number;
  doy: number;
  days: number;
  area: number;
  sites: number[];
  homes: number[];
  severity: number;
  track?: [Point, Point];
  width?: number;
  river?: number;
};
export type Road = { a: number; b: number; trunk: boolean; path: Point[] };

const capitals: Point[] = [
  [630, 437],
  [842, 235],
  [429, 205],
  [350, 540],
];
const towns: [string, number, number][] = [
  ["Eldwick", 324, 259],
  ["Durn", 513, 222],
  ["Kessel", 317, 335],
  ["Wick", 675, 231],
  ["Halden", 754, 147],
  ["Lorn", 932, 273],
  ["Pell", 741, 344],
  ["Venn", 551, 356],
  ["Bellford", 763, 489],
  ["Merrow", 577, 566],
  ["Haven", 409, 621],
  ["Easton", 812, 467],
  ["Port Vale", 221, 555],
  ["Linden", 273, 488],
  ["Corwick", 417, 483],
];
// Towns across the border, drawn and joined by road but outside the statistics.
export const foreign: [string, number, number][] = [
  ["Fenn", 157, 303],
  ["Oskarn", 60, 250],
];
const prefixes = [
  "Ash", "Bram", "Cal", "Dun", "Elm", "Gar", "Hol", "Kel", "Lark", "Mar", "Nor", "Oak",
  "Pen", "Ros", "Sel", "Thorn", "Ulm", "Wil", "Yar", "Brack", "Cress", "Dray", "Hart",
  "Mill", "Stan", "Wend", "Har", "Tull", "Fal", "Grey", "Brin", "Hob", "Lyn", "Ore",
];
const suffixes = [
  "by", "ford", "ham", "ley", "mere", "stead", "ton", "well", "wick", "worth", "combe",
  "gate", "holm", "bury", "field", "dale", "brook", "thorpe",
];
const employers = [
  "Harl Steel", "Vantor Paper", "Orrin Textiles", "Kestrel Motors", "Dunmore Glass",
  "Calder Mills", "Argent Shipyards", "Tessel Chemicals",
];
const stormNames = [
  "Agnes", "Bram", "Cora", "Dorian", "Elsa", "Fenna", "Greta", "Hal", "Ines", "Joran",
  "Kaja", "Lio", "Mara", "Nils", "Oona", "Piet", "Rhea", "Sten", "Tilde", "Ulf", "Vera", "Wim",
];
// Provincial character before the seed reshuffles it (log offsets per latent statistic).
const priors = [
  [0.35, 0.2, 0, -0.2, 0.2, 0],
  [0.1, 0, 0.3, 0, 0.25, 0.35],
  [-0.3, -0.2, 0.05, 0.45, -0.3, -0.2],
  [-0.1, 0.1, -0.1, -0.2, 0, 0],
];
const villageShare = [0.07, 0.12, 0.42, 0.36],
  capitalShare = [0.62, 0.55, 0.5, 0.45],
  villageCount = [7, 9, 12, 10];

type Rng = { rng: number };
function draw(g: Rng) {
  let x = g.rng | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  g.rng = x >>> 0;
  return g.rng / 4294967296;
}
function gauss(g: Rng) {
  return Math.sqrt(-2 * Math.log(draw(g) || 1e-12)) * Math.cos(2 * Math.PI * draw(g));
}
function poisson(g: Rng, mean: number) {
  if (mean <= 0) return 0;
  if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * gauss(g)));
  const l = Math.exp(-mean);
  let k = 0,
    p = draw(g);
  while (p > l) {
    k++;
    p *= draw(g);
  }
  return k;
}
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export type Republic = ReturnType<typeof build>;
const cache = new Map<number, Republic>();
export function republic(seed: number): Republic {
  let r = cache.get(seed);
  if (!r) {
    r = build(seed);
    cache.set(seed, r);
    if (cache.size > 6) cache.delete(cache.keys().next().value!);
  }
  return r;
}

const settlementTraits = {
  city: { plain: 0.4, growth: 0.007, noise: 0.06 },
  town: { plain: 0.7, growth: 0.003, noise: 0.09 },
  village: { plain: 1, growth: -0.003, noise: 0.13 },
};

function buildSites(g: Rng) {
  const r = () => draw(g);
  const used = new Set<string>(towns.map((t) => t[0]));

  // Settlements.
  const sites: Site[] = [];
  const add = (name: string, kind: Site["kind"], x: number, y: number, area: number) => {
    const p: Point = [x, y],
      river = nearestRiver(p);
    sites.push({
      id: sites.length,
      name,
      kind,
      area,
      x,
      y,
      pop: 0,
      growth: 0,
      urban: kind !== "village",
      river: river.river,
      riverDistance: river.distance,
      coast: coastDistance(p),
      elevation: elevation(p),
      forest: forestCover(p),
      // A city spreads beyond its river banks; a village sits on them.
      plain: clamp(floodPlain(p) * settlementTraits[kind].plain * (0.7 + 0.6 * r()), 0, 0.95),
      road: 0,
    });
  };
  world.cities.forEach((c, i) => add(c.name, "city", ...capitals[i], i));
  for (const [name, x, y] of towns) {
    const area = province([x, y]);
    if (area >= 0) add(name, "town", x, y, area);
  }
  function villageName(p: Point) {
    let name = "";
    for (let k = 0; k < 20 && (!name || used.has(name)); k++)
      name =
        prefixes[Math.floor(r() * prefixes.length)] +
        suffixes[Math.floor(r() * suffixes.length)];
    if (coastDistance(p) < 18 && r() < 0.4)
      name = "Port " + prefixes[Math.floor(r() * prefixes.length)];
    return name;
  }

  function placeVillages(area: number) {
    const want = villageCount[area] + Math.floor(r() * 3);
    let placed = 0;
    for (let tries = 0; placed < want && tries < 600; tries++) {
      const p: Point = [100 + r() * 950, 40 + r() * 640];
      if (province(p) !== area) continue;
      if (sites.some((s) => Math.hypot(s.x - p[0], s.y - p[1]) < 34)) continue;
      const e = elevation(p);
      if (e > 0.72 || (e > 0.45 && r() < 0.6)) continue;
      // Villages grow along rivers and the coast.
      const near = Math.min(nearestRiver(p).distance, coastDistance(p));
      if (near > 40 && r() < 0.45) continue;
      const name = villageName(p);
      if (used.has(name)) continue;
      used.add(name);
      add(name, "village", p[0], p[1], area);
      placed++;
    }
  }
  for (let area = 0; area < 4; area++) placeVillages(area);
  return sites;
}

function populate(sites: Site[], g: Rng) {
  const r = () => draw(g);
  // Population at the start of play, split within each province.
  const population = 4.2e6;
  for (let area = 0; area < 4; area++) {
    const total = world.cities[area].share * population,
      villages = sites.filter((s) => s.area === area && s.kind === "village"),
      townList = sites.filter((s) => s.area === area && s.kind === "town"),
      capital = sites.find((s) => s.area === area && s.kind === "city")!;
    const vShare = clamp(villageShare[area] * (0.8 + 0.4 * r()), 0.04, 0.55),
      cShare = (1 - vShare) * (townList.length ? capitalShare[area] * (0.85 + 0.3 * r()) : 1);
    capital.pop = total * cShare;
    const tw = townList.map(() => 0.5 + r()),
      vw = villages.map(() => 0.35 + 1.3 * r());
    const tSum = tw.reduce((a, b) => a + b, 0) || 1,
      vSum = vw.reduce((a, b) => a + b, 0) || 1;
    townList.forEach((s, i) => (s.pop = (total * (1 - vShare - cShare) * tw[i]) / tSum));
    villages.forEach((s, i) => (s.pop = (total * vShare * vw[i]) / vSum));
  }
  for (const s of sites) {
    s.pop = Math.round(s.pop);
    s.growth = settlementTraits[s.kind].growth + 0.008 * gauss(g);
  }
}

function buildRoads(sites: Site[], g: Rng) {
  const r = () => draw(g);
  // Roads: a trunk network between towns, lanes out to the villages.
  const roads: Road[] = [];
  const nodes: Point[] = [...sites.map((s) => [s.x, s.y] as Point), ...foreign.map((f) => [f[1], f[2]] as Point)];
  const hubs = [...sites.filter((s) => s.kind !== "village").map((s) => s.id), ...foreign.map((_, i) => sites.length + i)];
  const len = (a: number, b: number) => Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
  const linked = new Set<string>();
  const link = (a: number, b: number, trunk: boolean) => {
    const key = Math.min(a, b) + ":" + Math.max(a, b);
    if (a === b || linked.has(key)) return;
    linked.add(key);
    roads.push({ a, b, trunk, path: wiggle(nodes[a], nodes[b], g) });
    if (trunk) for (const n of [a, b]) if (n < sites.length) sites[n].road++;
  };
  const tree = [hubs[0]];
  function closestLink() {
    let best = [Infinity, 0, 0];
    for (const a of tree)
      for (const b of hubs)
        if (!tree.includes(b) && len(a, b) < best[0]) best = [len(a, b), a, b];
    return best;
  }
  while (tree.length < hubs.length) {
    const best = closestLink();
    link(best[1], best[2], true);
    tree.push(best[2]);
  }
  for (const a of hubs) {
    const near = hubs.filter((b) => b !== a).sort((x, y) => len(a, x) - len(a, y));
    if (near[1] !== undefined && len(a, near[1]) < 190 && r() < 0.55) link(a, near[1], true);
  }
  for (const s of sites)
    if (s.kind === "village") {
      const near = sites
        .filter((o) => o.id !== s.id && (o.kind !== "village" || o.id < s.id))
        .sort((x, y) => len(s.id, x.id) - len(s.id, y.id))[0];
      if (near) link(s.id, near.id, false);
    }
  return roads;
}

function buildStories(sites: Site[], r: () => number) {
  const T = HORIZON;
  // Local storylines: gangs, closures, bypasses, flood barriers and the like.
  const stories: Story[] = [];
  const story = (
    s: Site,
    kind: string,
    text: string,
    endText: string,
    effects: Story["effects"],
    permanent: boolean,
    years = 0,
  ) => {
    const t = 1 + Math.floor(r() * (T - 2));
    stories.push({ site: s.id, kind, t, end: permanent ? T : Math.min(T, t + years), text, endText, effects, permanent });
  };
  function addStory(s: Site) {
    const pick = r();
    if (pick < 0.18 && s.urban)
      story(s, "gang", "A theft ring is operating out of " + s.name, "Police break up the " + s.name + " theft ring",
        { theft: 0.4 + 0.45 * r(), burglary: 0.15 + 0.25 * r(), vandalism: 0.18 }, false, 3 + Math.floor(r() * 6));
    else if (pick < 0.3 && s.road)
      story(s, "bypass", "The " + s.name + " bypass opens to traffic", "", { collision: -0.25 - 0.2 * r(), personalAccident: -0.1 }, true);
    else if (pick < 0.42 && s.urban)
      story(s, "closure", employers[Math.floor(r() * employers.length)] + " closes its " + s.name + " works",
        "Employment recovers in " + s.name, { crime: 0.3, theft: 0.2, fraud: 0.35 }, false, 8 + Math.floor(r() * 8));
    else if (pick < 0.58 && s.plain > 0.15)
      story(s, "defence", "Flood barrier completed at " + s.name, "", { flood: -(0.5 + 0.3 * r()) }, true);
    else if (pick < 0.7)
      story(s, "patrol", "Neighbourhood watch scheme starts in " + s.name, "The " + s.name + " watch scheme winds down",
        { theft: -0.3, burglary: -0.35, vandalism: -0.22 }, false, 4 + Math.floor(r() * 5));
    else if (pick < 0.8 && s.urban)
      story(s, "cameras", "Traffic cameras installed across " + s.name, "", { collision: -0.2, theft: -0.12 }, true);
    else if (pick < 0.9 && s.forest > 0.15)
      story(s, "firebreak", "Firebreaks cut in the woods around " + s.name, "", { fire: -0.4 }, true);
    else
      story(s, "estate", "A new housing estate opens in " + s.name, "", { burglary: 0.15, waterDamage: -0.12 }, true);
  }
  for (const s of sites) {
    const n = (s.kind === "village" ? 0.8 : 1.6) * (0.5 + r());
    for (let k = 0; k < Math.round(n); k++) addStory(s);
  }
  stories.sort((a, b) => a.t - b.t);
  // Effect of a storyline in year t: a one-year ramp, then full, then a two-year fade.
  function shape(st: Story, t: number) {
    if (t < st.t) return 0;
    if (t < st.end) return Math.min(1, (t - st.t + 1) / 1.5);
    return Math.max(0, 1 - (t - st.end + 1) / 2.5);
  }
  const storyLog = sites.map(() => Array.from({ length: families.length }, () => new Float64Array(T)));
  for (const st of stories)
    for (const [f, v] of Object.entries(st.effects))
      for (let t = st.t; t < T; t++) storyLog[st.site][F[f as Family]][t] += v! * shape(st, t);
  return { stories, storyLog };
}

function stormOrigin(r: () => number): Point {
  const side = r();
  if (side < 0.45) return [1090, 180 + r() * 380];
  if (side < 0.8) return [220 + r() * 500, 730];
  return [640 + r() * 320, 10];
}

function build(seed: number) {
  const g: Rng = { rng: (seed ^ 0x2545f491) >>> 0 || 1 };
  draw(g);
  const r = () => draw(g);
  const sites = buildSites(g);
  populate(sites, g);
  const roads = buildRoads(sites, g);
  const history = nationalHistory(seed, HORIZON);
  const { economy } = history;
  // Anchor the census at launch so the seeded household sample and atlas agree.
  const populations = sites.map(s => {
    const series = new Float64Array(HORIZON);
    const growth = (t: number) => {
      const row = economy[t][s.area];
      return Math.exp(s.growth + row.growth + (s.urban ? 0.6 : -1) * row.migration);
    };
    series[HISTORY] = s.pop;
    for (let t = HISTORY - 1; t >= 0; t--) series[t] = series[t + 1] / growth(t);
    for (let t = HISTORY + 1; t < HORIZON; t++) series[t] = series[t - 1] * growth(t - 1);
    return series;
  });
  const popAt = (s: Site, t: number) => populations[s.id][t];
  // Provincial character, reshuffled by the seed.
  const provOff = priors.map((row) => row.map((v) => v + 0.32 * gauss(g)));
  const T = HORIZON;
  // Long-run national drift, regional regimes and local noise, in log space.
  const drift = Array.from({ length: LATENT }, () => {
    const slope = 0.01 * gauss(g),
      out: number[] = [];
    let ar = 0;
    for (let t = 0; t < T; t++) {
      ar = 0.7 * ar + 0.03 * gauss(g);
      out.push(slope * (t - HISTORY) + ar);
    }
    return out;
  });
  const regional = world.cities.map(() =>
    Array.from({ length: LATENT }, () => {
      const out: number[] = [];
      let level = 0,
        slope = 0.02 * gauss(g),
        next = 4 + Math.floor(r() * 10),
        ar = 0;
      for (let t = 0; t < T; t++) {
        if (t === next) {
          slope = 0.022 * gauss(g);
          next += 6 + Math.floor(r() * 9);
        }
        level += slope;
        if (Math.abs(level) > 0.7) {
          slope = -slope;
          level = Math.sign(level) * 0.7;
        }
        ar = 0.6 * ar + 0.05 * gauss(g);
        out.push(level + ar);
      }
      // History-average zero, so provOff stays the 30-year character.
      const mean = out.slice(0, HISTORY).reduce((a, b) => a + b, 0) / HISTORY;
      return out.map((v) => v - mean);
    }),
  );
  const structural = sites.map((s) => {
    const lp = Math.log(s.pop / 40000);
    return [
      0.42 * lp + (s.urban ? 0.25 : 0),
      0.2 * lp + 0.25 * Math.exp(-s.coast / 30),
      0.16 * Math.min(4, s.road) + 0.35 * s.elevation + 0.05 * lp,
      1.1 * s.forest + 0.6 * s.elevation - 0.08 * lp,
      0.35 * lp,
      0.25 * lp,
    ].map((v, f) => v + provOff[s.area][f] + 0.22 * gauss(g));
  });
  const noise = sites.map((s) =>
    Array.from({ length: LATENT }, () => {
      const sd = settlementTraits[s.kind].noise,
        out: number[] = [];
      let ar = 0;
      for (let t = 0; t < T; t++) out.push((ar = 0.65 * ar + sd * gauss(g)));
      return out;
    }),
  );

  const { stories, storyLog } = buildStories(sites, r);
  function expectedRates() {
    // Expected rates per 1,000 units (the latent truth) for every site, statistic and year.
    const climateTrend = 0.05 + 0.4 * r(),
      climate = Array.from({ length: T }, (_, t) => Math.exp((climateTrend * (t - HISTORY)) / HISTORY));
    const storminess = 0.75 + 0.6 * r(),
      basin = rivers.map((rv) => (rv.foreign ? 0 : 0.05 + 0.11 * r()));
    const plainAt = (s: Site, t: number) => s.plain * Math.exp(storyLog[s.id][F.flood][t]);
    const stormExposure = (s: Site) => 0.35 + 0.65 * Math.exp(-s.coast / 45) + 0.25 * s.elevation;
    const expected = families.map(() => sites.map(() => new Float64Array(T)));
    for (const s of sites)
      for (let t = 0; t < T; t++) {
        for (let f = 0; f < LATENT; f++)
          expected[f][s.id][t] =
            base[f] *
            Math.exp(structural[s.id][f] + regional[s.area][f][t] + drift[f][t] + noise[s.id][f][t] + storyLog[s.id][f][t]) *
            (f === F.fire ? 0.7 + 0.3 * climate[t] : 1);
        // Same scale as the hazards below: chance of a flood × share of homes it reaches.
        const river = s.river >= 0 && s.riverDistance < 40 ? basin[s.river] : 0,
          surge = 0.002 * storminess * Math.exp(-s.coast / 22);
        expected[F.flood][s.id][t] =
          1000 * climate[t] * (plainAt(s, t) * (river * 0.035 + surge) + 0.0008);
        expected[F.storm][s.id][t] = 1000 * climate[t] * storminess * 0.0018 * stormExposure(s);
      }
    return { climate, storminess, basin, plainAt, stormExposure, expected };
  }
  const { climate, storminess, basin, plainAt, stormExposure, expected } = expectedRates();

  // Independent stream keeps the weather calendar and original records comparable.
  // Shared local traits correlate related series without making them identical.
  const statisticsRng = { rng: (seed ^ 0x78a42319) >>> 0 || 1 };
  const eventRng = { rng: (seed ^ 0x536bd12f) >>> 0 || 1 };
  const regionalEvents = regionalCalendar(economy, () => draw(eventRng));
  const normal = () => gauss(statisticsRng);
  const traits = sites.map(s => {
    const density = Math.log(s.pop / 40000);
    const housingAge = normal() - 10 * s.growth;
    const household = normal(), destinations = normal();
    return {
      waterDamage: 0.19 * housingAge + 0.22 * s.elevation,
      hail: 0.32 * s.elevation,
      vandalism: 0.12 * density + (s.urban ? 0.14 : 0),
      personalAccident: 0.13 * household + 0.04 * s.road,
      propertyDamage: 0.16 * household + 0.05 * density,
      travelIncident: 0.17 * destinations + 0.07 * household,
      travelDisruption: 0.17 * destinations + (s.urban ? 0.1 : 0),
    };
  });
  for (const key of additional) {
    const f = F[key];
    const slope = 0.007 * normal();
    const provinces = world.cities.map(() => {
      const offset = 0.21 * normal();
      let trend = 0;
      return Array.from({ length: T }, (_, t) => {
        trend = 0.86 * trend + 0.09 * normal();
        return offset + trend + slope * (t - HISTORY);
      });
    });
    for (const s of sites) {
      const local = traits[s.id][key] + 0.16 * normal();
      let noise = 0;
      for (let t = 0; t < T; t++) {
        noise = 0.65 * noise + settlementTraits[s.kind].noise * normal();
        let related = 1;
        if (key === "hail") related = climate[t] * storminess * Math.exp(0.35 * normal());
        if (key === "vandalism") related = (expected[F.crime][s.id][t] / base[F.crime]) ** 0.32;
        expected[f][s.id][t] = additionalRates[key] * related *
          Math.exp(local + provinces[s.area][t] + noise + storyLog[s.id][f][t]);
      }
    }
  }

  // Place each national series on a common scale across seeds. Retain the
  // geography, local stories and a smaller share of the old stochastic drift.
  // Apply the shared drivers and regional events AFTER centring so their
  // national effects survive. These anchors are design rates per 1,000.
  const anchors: Record<Family, number> = {
    theft: 26, burglary: 8, collision: 43, fire: 1.55, crime: 65, fraud: 1.85,
    flood: 1.25, storm: 10, waterDamage: 25, hail: 5, vandalism: 16,
    personalAccident: 23, propertyDamage: 12, travelIncident: 18, travelDisruption: 25,
  };
  const annual = families.map((key, f) => {
    let origin = 0;
    return economy.map((rows, t) => {
      let raw = 0, units = 0;
      for (const s of sites) {
        const n = unitsOf(f, popAt(s,t), rows[s.area].trips);
        raw += n * expected[f][s.id][t];
        units += n;
      }
      const mean = raw / units;
      if (!t) origin = mean;
      const event = regionalEvents.find(e => e.t === t);
      const baseline = anchors[key] * (mean / origin) ** 0.2;
      let total = 0;
      for (const s of sites) {
        const row = rows[s.area];
        const local = (expected[f][s.id][t] / mean) ** 0.8;
        const shock = event?.area === s.area ? event.factors[key] ?? 1 : 1;
        const rate = baseline * local * Math.exp(0.85 * Math.tanh(row.rates[key] / 0.85)) * shock;
        expected[f][s.id][t] = rate;
        total += unitsOf(f, popAt(s,t), row.trips) * rate;
      }
      return total / units;
    });
  });
  const national = economy.map((_, t) => lineWeights.map(weights => {
    const change = families.reduce((sum,key,f) =>
      sum + (weights[key] ?? 0) * (annual[f][t] / anchors[key] - 1), 0);
    return clamp(1 + 0.7 * change, 0.75, 1.4);
  }));

  // Hazards: storms, river floods, theft waves and wildfires, year by year.
  const hazards: Hazard[] = [];
  const homes = (s: Site, t: number) => popAt(s, t) / HOUSEHOLD;
  const extra = families.map(() => sites.map(() => new Float64Array(T)));
  let named = 0;
  function stormsForYear(t: number) {
    // Storms come in from the sea and cut a track across the country.
    const storms = poisson(g, 0.55 * storminess * climate[t] * Math.exp(0.35 * economy[t][0].wet));
    for (let k = 0; k < storms; k++) {
      const start = stormOrigin(r);
      const aim = sites[Math.floor(r() * sites.length)];
      const dx = aim.x + (r() - 0.5) * 120 - start[0],
        dy = aim.y + (r() - 0.5) * 120 - start[1],
        d = Math.hypot(dx, dy),
        reach = (d + 150 + r() * 250) / d;
      const end: Point = [start[0] + dx * reach, start[1] + dy * reach];
      const width = 45 + 70 * r(),
        severity = clamp(Math.exp(0.45 * gauss(g)), 0.4, 2.6);
      const hit: number[] = [],
        damage: number[] = [];
      for (const s of sites) {
        const dist = segmentDistance([s.x, s.y], start, end);
        if (dist >= width) continue;
        const frac = 0.03 * severity * (1 - dist / width) * stormExposure(s);
        let n = Math.round(homes(s, t) * frac * (0.6 + 0.8 * r()));
        // A strong storm drives the sea into low coastal towns.
        if (severity > 1.3 && s.coast < 25) {
          const surge = Math.round(homes(s, t) * plainAt(s, t) * 0.04 * severity);
          extra[F.flood][s.id][t] += surge;
        }
        if (n <= 0) n = 1;
        hit.push(s.id);
        damage.push(n);
        extra[F.storm][s.id][t] += n;
      }
      if (!hit.length) continue;
      const worst = hit[damage.indexOf(Math.max(...damage))];
      hazards.push({
        id: hazards.length,
        kind: "storm",
        name: "Storm " + stormNames[named++ % stormNames.length],
        t,
        doy: (243 + Math.floor(r() * 210)) % 365,
        days: 3,
        area: sites[worst].area,
        sites: hit,
        homes: damage,
        severity,
        track: [start, end],
        width,
      });
    }
  }

  function floodsForYear(t: number) {
    // River floods, mostly in winter and spring.
    rivers.forEach((rv, b) => {
      if (rv.foreign || r() > basin[b] * climate[t] * Math.exp(0.5 * economy[t][0].wet)) return;
      const severity = clamp(Math.exp(0.5 * gauss(g)), 0.35, 3);
      const hit: number[] = [],
        damage: number[] = [];
      for (const s of sites) {
        const plain = plainAt(s, t);
        if (s.river !== b || s.riverDistance > 40 || plain < 0.06) continue;
        if (r() > Math.min(1, 0.35 + 0.35 * severity)) continue;
        const n = Math.round(homes(s, t) * plain * Math.min(0.6, 0.05 * severity * (0.5 + r())));
        if (n <= 0) continue;
        hit.push(s.id);
        damage.push(n);
        extra[F.flood][s.id][t] += n;
      }
      if (!hit.length) return;
      const worst = hit[damage.indexOf(Math.max(...damage))];
      hazards.push({
        id: hazards.length,
        kind: "flood",
        name: "The " + rv.name + " floods",
        t,
        doy: (305 + Math.floor(r() * 170)) % 365,
        days: 10,
        area: sites[worst].area,
        sites: hit,
        homes: damage,
        severity,
        river: b,
      });
    });
  }

  function theftWavesForYear(t: number) {
    // Theft waves sweep the towns of one province.
    const waves = poisson(g, 0.3 * (annual[F.theft][t] / anchors.theft) ** 1.6);
    for (let k = 0; k < waves; k++) {
      const weights = world.cities.map((_, a) => Math.exp(1.5 * (provOff[a][F.theft] + regional[a][F.theft][t] + economy[t][a].rates.theft)));
      let u = r() * weights.reduce((a, b) => a + b, 0),
        area = 0;
      while (area < 3 && u >= weights[area]) u -= weights[area++];
      const hit = sites.filter((s) => s.area === area && s.urban).map((s) => s.id);
      const damage = hit.map((id) => {
        const n = Math.round(expected[F.theft][id][t] * homes(sites[id], t) / 1000 * (0.2 + 0.25 * r()));
        extra[F.theft][id][t] += n;
        return n;
      });
      hazards.push({
        id: hazards.length,
        kind: "theft",
        name: "Theft wave",
        t,
        doy: Math.floor(r() * 365),
        days: 30 + Math.floor(r() * 60),
        area,
        sites: hit,
        homes: damage,
        severity: 1,
      });
    }
  }

  function wildfiresForYear(t: number) {
    // Summer wildfires around wooded and upland villages.
    for (const s of sites) {
      const risk = 0.014 * (s.forest + 0.4 * s.elevation) * (expected[F.fire][s.id][t] / base[F.fire]) * climate[t] * (1 + economy[t][s.area].drought);
      if (r() > risk) continue;
      const severity = clamp(Math.exp(0.5 * gauss(g)), 0.4, 3),
        n = Math.max(1, Math.round(homes(s, t) * 0.004 * severity));
      extra[F.fire][s.id][t] += n;
      hazards.push({
        id: hazards.length,
        kind: "fire",
        name: "Wildfire near " + s.name,
        t,
        doy: 152 + Math.floor(r() * 92),
        days: 7,
        area: s.area,
        sites: [s.id],
        homes: [n],
        severity,
      });
    }
  }

  for (let t = 0; t < T; t++) {
    g.rng = historySeed(seed, "storms", t);
    stormsForYear(t);
    g.rng = historySeed(seed, "floods", t);
    floodsForYear(t);
    g.rng = historySeed(seed, "theftWaves", t);
    theftWavesForYear(t);
    g.rng = historySeed(seed, "wildfires", t);
    wildfiresForYear(t);
  }
  hazards.sort((a, b) => a.t - b.t || a.doy - b.doy);
  hazards.forEach((h, i) => (h.id = i));

  function publishedStatistics() {
    // Published statistics: counts drawn around the expected rates, plus the hazards.
    const counts = families.map(() => sites.map(() => new Float64Array(T))),
      rates = families.map(() => sites.map(() => new Float64Array(T)));
    for (let t = 0; t < T; t++)
      families.forEach((family, f) => {
        const reporting = { rng: historySeed(seed, "reports-" + family, t) };
        for (const s of sites) {
          const row = economy[t][s.area];
          const units = unitsOf(f, popAt(s, t), row.trips);
          // Ordinary wind damage also occurs in years without a named storm.
          // Fraud investigations change detection independently of attempts.
          const background = f === F.flood ? 0.0007 * climate[t] * Math.exp(row.rates.flood) :
            expected[f][s.id][t] / 1000 * (f === F.fraud ? row.detection : f === F.storm ? 0.9 : 1);
          const n = poisson(reporting, units * background) + extra[f][s.id][t];
          counts[f][s.id][t] = n;
          rates[f][s.id][t] = (1000 * n) / units;
        }
      });
    return { counts, rates };
  }
  const { counts, rates } = publishedStatistics();

  // Relative risk: the latent truth against the national history average, and the
  // tariff basis from the published history (credibility-weighted towards the truth).
  const weight = sites.map((s) => s.pop);
  const wsum = weight.reduce((a, b) => a + b, 0);
  const histMean = (a: Float64Array) => a.slice(0, HISTORY).reduce((x, y) => x + y, 0) / HISTORY;
  // Tariffs weight recent years: a six-year half-life over the published history.
  const recency = Array.from({ length: HISTORY }, (_, t) => Math.pow(0.5, (HISTORY - 1 - t) / 6));
  const recencySum = recency.reduce((a, b) => a + b, 0);
  const recent = (a: Float64Array) => recency.reduce((n, w, t) => n + w * a[t], 0) / recencySum;
  const natExpected = families.map((_, f) => sites.reduce((n, s) => n + weight[s.id] * histMean(expected[f][s.id]), 0) / wsum);
  const natObserved = families.map((_, f) => sites.reduce((n, s) => n + weight[s.id] * histMean(rates[f][s.id]), 0) / wsum);
  const basisRel = families.map((_, f) =>
    sites.map((s) => {
      const n = unitsOf(f, s.pop, economy[HISTORY-1][s.area].trips) * HISTORY * (natObserved[f] / 1000),
        // Floods and storms are rare and lumpy: tariffs lean on hazard models for them.
        z = n / (n + (f === F.flood || f === F.storm ? 4000 : 60)),
        observed = recent(rates[f][s.id]) / natObserved[f],
        truth = recent(expected[f][s.id]) / natExpected[f];
      return Math.min(8, z * observed + (1 - z) * truth);
    }),
  );
  // Strip national variation from the current local mix. localModel divides
  // by the historical scale. Fraud is sampled separately, outside that mix.
  const rel = families.map((key, f) => {
    const scale = sites.reduce((n,s) => n + s.pop * basisRel[f][s.id], 0) / wsum;
    return sites.map(s => Array.from(expected[f][s.id], (v,t) =>
      Math.min(8, key === "fraud" ? v / anchors.fraud : scale * v / annual[f][t])));
  });
  const costRng = { rng: (seed ^ 0x4b58a78f) >>> 0 || 1 };
  const supplementalCosts = { rng: (seed ^ 0x51c4ad93) >>> 0 || 1 };
  const { local, current, costs, scale } = localModel(
    sites, families, basisRel, rel, counts, recency,
    (family) => gauss(family && additional.includes(family as AdditionalFamily) ? supplementalCosts : costRng),
  );
  // Normalise each statistic before mixing so national risk stays at one.
  const basis = local.map(lines => lines.map(({ history }, l) =>
    history.reduce((n, v, k) => n + perilShares[l][k] * v, 0)));
  const factor = current.map(rows => rows.map((lines, i) => lines.map((values, l) =>
    values.reduce((n, v, k) => n + perilShares[l][k] * localFrequency(local[i][l].history[k], v), 0))));
  const peak = factor.map((rows) => Math.max(1, ...rows.flat()));

  return {
    seed,
    ...history,
    national,
    steady: false,
    sites,
    roads,
    stories,
    regionalEvents,
    hazards,
    counts,
    rates,
    expected,
    natObserved,
    scale,
    climate,
    basis,
    local,
    current,
    costs,
    factor,
    peak,
    rel,
    popAt: (s: number, t: number) => popAt(sites[s], t),
  };
}

function wiggle(a: Point, b: Point, g: Rng): Point[] {
  const out: Point[] = [a];
  const part = (p: Point, q: Point, depth: number) => {
    if (depth === 0) {
      out.push(q);
      return;
    }
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      d = (draw(g) - 0.5) * 0.16;
    const m: Point = [(p[0] + q[0]) / 2 + dy * d, (p[1] + q[1]) / 2 - dx * d];
    part(p, m, depth - 1);
    part(m, q, depth - 1);
  };
  part(a, b, 3);
  return out;
}
function segmentDistance([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax,
    dy = by - ay,
    len = dx * dx + dy * dy;
  const t = len ? clamp(((x - ax) * dx + (y - ay) * dy) / len, 0, 1) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

// Year index of a game day: the history fills 0–29, the first game year is 30.
export const yearOf = (day: number) =>
  Math.min(HORIZON - 1, HISTORY + Math.floor(Math.max(0, day - 1) / 365));
export const yearLabel = (t: number) => START_YEAR + t;
// Game day on which a hazard strikes (hazards before play return a negative day).
export const hazardDay = (h: Hazard) => (h.t - HISTORY) * 365 + h.doy + 1;
// Years whose statistics are published: the history plus each completed game year.
export const published = (period: number) => Math.min(HORIZON, HISTORY + period);
// How far the true location risk has moved from the tariff basis.
export const drift = (rep: Republic, site: number, line: number, day: number) =>
  rep.factor[yearOf(day)][site][line] / rep.basis[site][line];
export const fraudFactor = (rep: Republic, site: number, day: number) =>
  0.5 + 0.5 * rep.rel[F.fraud][site][yearOf(day)];
// Province view of the same ratio, weighted by population.
export function provinceDrift(rep: Republic, area: number, line: number, t: number) {
  let truth = 0,
    priced = 0;
  for (const s of rep.sites)
    if (s.area === area) {
      truth += s.pop * rep.factor[t][s.id][line];
      priced += s.pop * rep.basis[s.id][line];
    }
  return priced ? truth / priced : 1;
}
export { hazardLines } from "./localRisk";
// Statistic for a province: totals over its settlements, as a rate.
export function provinceRate(rep: Republic, f: number, area: number, t: number) {
  let n = 0,
    units = 0;
  rep.sites.forEach((s) => {
    if (s.area !== area) return;
    n += rep.counts[f][s.id][t];
    units += unitsFor(rep, f, s.id, t);
  });
  return units ? (1000 * n) / units : 0;
}
export function unitsFor(rep: Republic, f: number, s: number, t: number) {
  const pop = rep.popAt(s, t);
  return unitsOf(f, pop, rep.economy[t][rep.sites[s].area].trips);
}
export function nationalRate(rep: Republic, f: number, t: number) {
  let n = 0,
    units = 0;
  rep.sites.forEach((s) => {
    n += rep.counts[f][s.id][t];
    units += unitsFor(rep, f, s.id, t);
  });
  return units ? (1000 * n) / units : 0;
}
export const familyIndex = F;
// A household's settlement: an independent stream, weighted by population.
export function siteOf(rep: Republic, seed: number, id: number, area: number) {
  const g: Rng = { rng: (seed ^ Math.imul(id + 1, 0x632be5ab) ^ 0x3c6ef372) >>> 0 || 1 };
  draw(g);
  const list = rep.sites.filter((s) => s.area === area),
    total = list.reduce((n, s) => n + s.pop, 0);
  let u = draw(g) * total;
  for (const s of list) if ((u -= s.pop) < 0) return s.id;
  return list[list.length - 1].id;
}
// A controlled world in which each peril follows its starting history with no new hazards.
export function steady(seed: number) {
  const rep = republic(seed);
  const baseline = rep.local.map(lines => lines.map(({ history }, l) =>
    history.reduce((n, v, k) => n + v * perilShares[l][k], 0)));
  const calm: Republic = {
    ...rep,
    steady: true,
    eras: [],
    economy: rep.economy.map(rows => rows.map(row => ({ ...row, demand: row.demand.map(() => 1) }))),
    national: rep.national.map(row => row.map(() => 1)),
    regionalEvents: rep.regionalEvents.filter(e => e.t < HISTORY),
    current: rep.current.map((rows, t) => t < HISTORY ? rows : rep.local.map(lines => lines.map(r => r.history))),
    factor: rep.factor.map((rows, t) => t < HISTORY ? rows : baseline),
    peak: rep.peak.map((v, t) => (t < HISTORY ? v : Math.max(1, ...baseline.flat()))),
    rel: rep.rel.map((rows, f) =>
      f === familyIndex.fraud ? rows.map((row) => row.map((v, t) => (t < HISTORY ? v : 1))) : rows,
    ),
    hazards: rep.hazards.filter((h) => h.t < HISTORY),
  };
  cache.set(seed, calm);
  return calm;
}
// What the published figures say about a line's location factor over a span of
// years, on the tariff's scale: compare with basis to see where tariffs lag.
export function observedFactor(rep: Republic, sites: number[], line: number, from: number, to: number) {
  const w = lineWeights[line];
  let total = 0,
    pop = 0;
  for (const s of sites) {
    let v = 0;
    for (const [k, weight] of Object.entries(w)) {
      if (k === "one") {
        v += weight!;
        continue;
      }
      const f = F[k as Family];
      let mean = 0;
      for (let t = from; t <= to; t++) mean += rep.rates[f][s][t] / (to - from + 1);
      v += (weight! * mean) / (rep.natObserved[f] * rep.scale[f]);
    }
    total += rep.sites[s].pop * v;
    pop += rep.sites[s].pop;
  }
  return pop ? total / pop : 1;
}
export function basisOf(rep: Republic, sites: number[], line: number) {
  let total = 0,
    pop = 0;
  for (const s of sites) {
    total += rep.sites[s].pop * rep.basis[s][line];
    pop += rep.sites[s].pop;
  }
  return pop ? total / pop : 1;
}
