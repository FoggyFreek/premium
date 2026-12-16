import type { Family, Site } from "./republic";
import { perilShares, perils } from "./risk";

// Peril names are scoped to a product. For example, vehicle theft cannot
// generate a collision or a broken windscreen. The remainder is national risk.
type Exposure = Partial<Record<Family, number>>;
export const exposures: Record<string, Exposure>[] = [
  {
    Collision: { collision: 1 },
    Glass: { hail: 0.35, collision: 0.3, vandalism: 0.2, storm: 0.15 },
    Theft: { theft: 1 },
  },
  {
    Accident: { collision: 1 },
    Theft: { theft: 1 },
    Vandalism: { vandalism: 0.8, crime: 0.2 },
  },
  {
    Theft: { theft: 1 },
    "Accident damage": { collision: 0.65, personalAccident: 0.35 },
    Vandalism: { vandalism: 0.8, crime: 0.2 },
  },
  {
    Medical: { travelIncident: 0.7 },
    Cancellation: { travelDisruption: 0.75 },
    Baggage: { travelIncident: 0.65, travelDisruption: 0.15 },
  },
  {
    Storm: { storm: 0.45, hail: 0.35, flood: 0.2 },
    Collision: { collision: 1 },
    Theft: { theft: 1 },
  },
  {
    Water: { waterDamage: 0.7, flood: 0.2, storm: 0.1 },
    Storm: { storm: 0.75, hail: 0.25 },
    Fire: { fire: 1 },
  },
  {
    Burglary: { burglary: 0.9, crime: 0.1 },
    Water: { waterDamage: 0.6, flood: 0.3, storm: 0.1 },
    Fire: { fire: 1 },
  },
  {
    "Property damage": { propertyDamage: 0.85 },
    Injury: { personalAccident: 0.8 },
    "Pet damage": { propertyDamage: 0.4, personalAccident: 0.25 },
  },
];

// Price the same mix of claims that the atlas and simulation describe.
export const lineWeights = perils.map((names, l) => {
  const weights: Partial<Record<Family | "one", number>> = {};
  names.forEach((name, k) => {
    const mix = exposures[l][name];
    const share = perilShares[l][k];
    let remaining = 1;
    for (const key of Object.keys(mix) as Family[]) {
      const weight = mix[key]!;
      weights[key] = (weights[key] ?? 0) + share * weight;
      remaining -= weight;
    }
    if (remaining > 1e-10) weights.one = (weights.one ?? 0) + share * remaining;
  });
  return weights;
});

const shocks: Record<string, Record<number, string>> = {
  theft: { 0: "Theft", 1: "Theft", 2: "Theft", 4: "Theft", 6: "Burglary" },
  pileup: { 0: "Collision", 1: "Accident", 4: "Collision" },
  epidemic: { 3: "Cancellation" },
  fire: { 5: "Fire", 6: "Fire" },
  flood: { 4: "Storm", 5: "Water", 6: "Water" },
  storm: { 4: "Storm", 5: "Storm" },
};
shocks.spree = shocks.theft;
export const hazardLines = (kind: string) =>
  Object.keys(shocks[kind] ?? {}).map(Number);
export const hazardPeril = (kind: string, line: number) =>
  perils[line].indexOf(shocks[kind]?.[line]);

export type LocalRisk = {
  history: number[];
  severity: number[];
  demand: number;
};

// Historical claims are imperfect evidence. Retain current seeded conditions
// as the larger component so that local trends can reverse.
export const localFrequency = (historical: number, current: number) =>
  0.35 * historical + 0.65 * current;

export function localModel(
  sites: Site[],
  families: readonly Family[],
  basisRel: number[][],
  rel: number[][][],
  counts: Float64Array[][],
  recency: number[],
  normal: (family?: Family) => number,
) {
  const total = sites.reduce((n, s) => n + s.pop, 0);
  const mean = (fn: (i: number) => number) =>
    sites.reduce((n, s) => n + s.pop * fn(s.id), 0) / total;
  const scale = families.map((_, f) => mean((i) => basisRel[f][i]) || 1);
  const mix = perils.map((names, l) =>
    names.map((name) => {
      const weights = exposures[l][name];
      if (!weights) throw Error("Missing exposure for " + l + " " + name);
      return Object.entries(weights).map(([key, weight]) => ({
        f: families.indexOf(key as Family),
        weight,
      }));
    }),
  );
  // Model annual mean damage relative to national replacement/repair costs.
  // This independent random stream never changes the map or event calendar.
  const markets = Array.from({ length: 4 }, () => ({
    repair: 0.09 * normal(),
    property: 0.12 * normal(),
  }));
  const costs = sites.map((s) => {
    const market = markets[s.area];
    const repair = market.repair + 0.05 * normal() + (s.urban ? 0.04 : 0);
    const property = market.property + 0.06 * normal() + (s.urban ? 0.08 : 0);
    return families.map((family, f) => {
      const index =
        family === "collision"
          ? repair
          : family === "theft"
            ? (repair + property) / 2
            : property;
      // Sparse histories shrink towards national costs. Only pre-game cases enter.
      let amount = 30,
        cases = 30;
      for (let t = 0; t < recency.length; t++) {
        const n = recency[t] * counts[f][s.id][t];
        amount += n * Math.exp(index + 0.1 * normal(family) - 0.005);
        cases += n;
      }
      return Math.max(0.7, Math.min(1.4, amount / cases));
    });
  });
  const historical = sites.map((s) =>
    mix.map((line) =>
      line.map((parts) =>
        parts.reduce(
          (v, { f, weight }) => v + weight * (basisRel[f][s.id] / scale[f] - 1),
          1,
        ),
      ),
    ),
  );
  const severity = sites.map((s) =>
    mix.map((line) =>
      line.map((parts) =>
        parts.reduce(
          (v, { f, weight }) => v + weight * (costs[s.id][f] - 1),
          1,
        ),
      ),
    ),
  );
  // Normalise by expected claim count, not the number of settlements.
  const norm = mix.map((line, l) =>
    line.map(
      (_, k) => mean((i) => historical[i][l][k] * severity[i][l][k]) || 1,
    ),
  );
  const local = sites.map(({ id }) =>
    mix.map((_, l): LocalRisk => {
      const history = historical[id][l];
      const incidence = history.reduce(
        (n, v, k) => n + v * perilShares[l][k],
        0,
      );
      return {
        history,
        severity: severity[id][l].map((v, k) => v / norm[l][k]),
        demand: Math.max(0.7, Math.min(1.45, 1 + 0.4 * (incidence - 1))),
      };
    }),
  );
  const current = Array.from({ length: rel[0][0].length }, (_, t) =>
    sites.map((s) =>
      mix.map((line) =>
        line.map((parts) =>
          parts.reduce(
            (v, { f, weight }) => v + weight * (rel[f][s.id][t] / scale[f] - 1),
            1,
          ),
        ),
      ),
    ),
  );
  return { local, current, costs, scale };
}
