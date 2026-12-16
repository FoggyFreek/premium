import type { Game, Person } from "./model";
import { initiative } from "./initiatives";
import {
  currentRuns,
  forecastStrength,
  publicReach,
  reducedRisk,
} from "./prevention";
import world from "../config/world.json";
import { incidentShares, lossShares, perilShares, SEGMENTS } from "./risk";
import {
  familyIndex,
  HISTORY,
  republic,
  unitsFor,
  yearOf,
  type Family,
  type Republic,
} from "./republic";

// Sums of daily relative reductions. Retain the delivered effect, including
// early stops and tails across New Year, independently of live campaign slots.
type Impact = {
  area: number;
  line: number;
  peril: number;
  frequency: number;
  severity: number;
  targeted?: Partial<Record<Family, number>>;
  general?: number;
};
type Year = Record<string, Impact>;
export type Awareness = {
  years: Record<number, Year>;
  review: Record<number, number>;
};
const cell = (area: number, line: number, segment: number) =>
  (area * world.lines.length + line) * SEGMENTS + segment;
const impactKey = (area: number, line: number, peril: number) =>
  [area, line, peril].join("/");

// Estimate the first policy year of a product offered today. Cache only for
// this quote, since the wait, campaign status and audience can all change.
export function awarenessForecast(g: Game, line: number) {
  const runs = currentRuns(g).filter(
    (r) =>
      initiative[r.key].type === 0 &&
      (r.line < 0 || r.line === line) &&
      initiative[r.key].targets[line],
  );
  if (!runs.length) return;
  const cache = new Map<string, { frequency: number; severity: number }>();
  return (a: Person, peril: number, waiting: number) => {
    const key = [a.area, a.segment, peril, waiting].join("/");
    const hit = cache.get(key);
    if (hit) return hit;
    const ads = runs
      .map((r) => ({ r, scale: publicReach(r, a, peril) / 100 }))
      .filter((ad) => ad.scale > 0);
    let events = 0,
      losses = 0;
    if (ads.length)
      for (let d = waiting + 1; d <= 365; d++) {
        let f = 1,
          s = 1;
        for (const { r, scale } of ads) {
          const strength = forecastStrength(r, g.day, g.day + d) * scale;
          ({ freq: f, sev: s } = reducedRisk(
            f,
            s,
            initiative[r.key],
            strength,
          ));
        }
        events += f;
        losses += f * s;
      }
    const result = events
      ? { frequency: events / (365 - waiting), severity: losses / events }
      : { frequency: 1, severity: 1 };
    cache.set(key, result);
    return result;
  };
}

export function recordAwareness(g: Game) {
  if (!g.prevention.length) return;
  const runs = currentRuns(g).filter(
    (r) => initiative[r.key].type === 0 && r.strength,
  );
  if (!runs.length) return;
  const state: Awareness = (g.awareness ??= { years: {}, review: {} });
  const year: Year = (state.years[yearOf(g.day)] ??= {});
  const seen = new Set<string>();
  for (const run of runs) {
    for (const [l, perils] of Object.entries(initiative[run.key].targets)) {
      const line = +l;
      if (run.line >= 0 && line !== run.line) continue;
      for (let area = 0; area < world.cities.length; area++) {
        if (run.area >= 0 && run.area !== area) continue;
        for (const peril of perils) {
          const key = impactKey(area, line, peril);
          if (seen.has(key)) continue;
          seen.add(key);
          const row = (year[key] ??= {
            area,
            line,
            peril,
            frequency: 0,
            severity: 0,
          });
          for (let segment = 0; segment < SEGMENTS; segment++) {
            const resident = { area, line, segment };
            let f = 1,
              s = 1;
            for (const r of runs) {
              const strength =
                (publicReach(r, resident, peril) * r.strength) / 100;
              if (!strength) continue;
              const before = f;
              const statistic = initiative[r.key].statistic;
              ({ freq: f, sev: s } = reducedRisk(
                f,
                s,
                initiative[r.key],
                strength,
              ));
              // Glass and baggage each have multiple causes. Credit only the
              // intended series, even when two ads cover the same claim type.
              const delta = incidentShares[line][segment] * (before - f);
              if (statistic) {
                const targeted = (row.targeted ??= {});
                targeted[statistic] = (targeted[statistic] ?? 0) + delta;
              } else row.general = (row.general ?? 0) + delta;
            }
            if (f === 1 && s === 1) continue;
            const weight = incidentShares[line][segment];
            row.frequency += weight * (1 - f);
            row.severity += weight * (1 - s);
            const id = cell(area, line, segment);
            state.review[id] =
              (state.review[id] ?? 0) + lossShares[line][peril] * (1 - f * s);
          }
        }
      }
    }
  }
}

// Rivals use expected losses rather than individual claims. Weight the
// interval's savings by each carrier's own mix at its price review.
export function rivalSavings(g: Game) {
  const state = g.awareness;
  if (!state || !Object.keys(state.review).length) return;
  const savings = g.rivals.map((prices) => prices.map(() => 0));
  const counts = g.rivals.map((prices) => prices.map(() => 0));
  for (const a of g.agents) {
    if (a.owner <= 0) continue;
    const j = a.owner - 1;
    savings[j][a.line] += state.review[cell(a.area, a.line, a.segment)] ?? 0;
    counts[j][a.line]++;
  }
  state.review = {};
  return savings.map((lines, j) =>
    lines.map(
      (v, l) => v / (Math.max(1, counts[j][l]) * Math.round(g.p.reprice)),
    ),
  );
}

// Only incident series with the same definition as the peril can change.
// The atlas counts homes damaged by storms, for example, not damaged caravans.
// Shared series are apportioned by the exposed population and baseline risk.
const series: Partial<Record<Family, [number, number][]>> = {
  collision: [
    [0, 0],
    [1, 0],
    [4, 1],
  ],
  theft: [
    [0, 2],
    [1, 1],
    [2, 0],
    [4, 2],
  ],
  burglary: [[6, 0]],
  waterDamage: [
    [5, 0],
    [6, 1],
  ],
  hail: [
    [0, 1],
    [4, 0],
    [5, 1],
  ],
  vandalism: [
    [0, 1],
    [1, 2],
    [2, 2],
  ],
  personalAccident: [
    [2, 1],
    [7, 1],
  ],
  propertyDamage: [[7, 0]],
  travelIncident: [
    [3, 0],
    [3, 2],
  ],
  travelDisruption: [
    [3, 1],
    [3, 2],
  ],
  fire: [
    [5, 2],
    [6, 2],
  ],
};

function prevented(row: Impact | undefined, family: Family) {
  if (!row) return 0;
  const specific = row.targeted?.[family] ?? 0;
  // Count general baggage advice under travel incidents only.
  if (
    family === "hail" ||
    (family === "vandalism" && row.line === 0) ||
    (family === "travelDisruption" && row.peril === 2)
  )
    return specific;
  return specific + (row.general ?? 0);
}

// Never write into the shared seeded world. Only completed years are published.
export function countryStatistics(g: Game): Republic {
  const base = republic(g.seed);
  if (!g.awareness || !g.period) return base;
  const counts = base.counts.slice(),
    rates = base.rates.slice();
  const exposed = perilShares.map(() => 0);
  for (const a of g.agents) if (a.owns[a.line]) exposed[a.line]++;
  for (const [name, mix] of Object.entries(series)) {
    const f = familyIndex[name as Family];
    const weights = mix.map(
      ([l, k]) => exposed[l] * g.initial["freq" + l] * perilShares[l][k],
    );
    const total = weights.reduce((n, v) => n + v, 0);
    if (!total) continue;
    for (const [index, year] of Object.entries(g.awareness.years)) {
      const t = +index;
      if (t < HISTORY || t >= HISTORY + g.period) continue;
      for (let area = 0; area < world.cities.length; area++) {
        const reduction =
          mix.reduce(
            (n, [l, k], i) =>
              n +
              weights[i] *
                prevented(year[impactKey(area, l, k)], name as Family),
            0,
          ) /
          (365 * total);
        if (!reduction) continue;
        if (counts[f] === base.counts[f]) {
          counts[f] = base.counts[f].map((row) => row.slice());
          rates[f] = base.rates[f].map((row) => row.slice());
        }
        // Carry fractional cases within each province so small settlements
        // contribute, while local counts still sum to the national total.
        let carry = 0.5;
        for (const site of base.sites) {
          if (site.area !== area) continue;
          const id = site.id,
            n = base.counts[f][id][t];
          // Keep the separately reported wildfire and theft wave totals intact.
          let ordinary = n;
          for (const h of base.hazards) {
            if (h.t === t && h.kind === name)
              ordinary -= h.homes[h.sites.indexOf(id)] ?? 0;
          }
          carry += Math.max(0, ordinary) * reduction;
          const prevented = Math.floor(carry);
          carry -= prevented;
          counts[f][id][t] = n - prevented;
          rates[f][id][t] = (1000 * (n - prevented)) / unitsFor(base, f, id, t);
        }
      }
    }
  }
  return { ...base, counts, rates };
}

export function awarenessReport(g: Game, t: number, area = -1) {
  const year = g.awareness?.years[t];
  if (!year) return [];
  const days = Math.min(365, g.day - (t - HISTORY) * 365);
  if (days <= 0) return [];
  const rep = republic(g.seed);
  const pop = world.cities.map(() => 0);
  for (const s of rep.sites) pop[s.area] += rep.popAt(s.id, t);
  const total = pop.reduce((n, v) => n + v, 0);
  const rows: Year = {};
  for (const r of Object.values(year)) {
    if (area >= 0 && area !== r.area) continue;
    const scale = (area < 0 ? pop[r.area] / total : 1) / days;
    const key = [r.line, r.peril].join("/");
    const out = (rows[key] ??= { ...r, area, frequency: 0, severity: 0 });
    out.frequency += r.frequency * scale;
    out.severity += r.severity * scale;
  }
  return Object.values(rows);
}
