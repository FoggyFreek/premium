import { hazardLines, hazardPeril } from "./localRisk";
import { hazardDay, type Hazard, type Republic } from "./republic";
import { perils, segments, PERILS } from "./risk";
import {
  temperaturesOn,
  temperatureRisk,
  temperaturePerils,
} from "./temperature";

// Relative frequency weights for Valdoria, January through December. Day 1
// is January 1. Normalise after holiday adjustments, using actual day counts.
export const monthStarts = [
  0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334,
];
function curve(months: number[], christmas = 1, newYear = 1) {
  const days = Array.from({ length: 365 }, (_, d) => {
    const holiday =
      d === 364 || d === 0 ? newYear : d >= 357 && d <= 359 ? christmas : 1;
    return months[monthStarts.findLastIndex((start) => start <= d)] * holiday;
  });
  const mean = days.reduce((sum, v) => sum + v, 0) / 365;
  return days.map((v) => v / mean);
}

const flat = Array<number>(365).fill(1);
// prettier-ignore
const patterns = {
  collision: curve([1.2, 1.14, 1.04, 1, .97, .97, .86, .85, .98, 1.03, 1.07, 1.15], .55, .8),
  commuter:  curve([.85, .88, .97, 1, 1.06, 1.12, 1.1, 1.11, 1.1, 1, .94, .87]),
  riding:    curve([.3, .35, .7, 1.12, 1.48, 1.85, 1.73, 1.65, 1.35, .83, .4, .3]),
  cycling:   curve([.65, .71, .91, 1.06, 1.2, 1.35, 1.27, 1.3, 1.2, .99, .78, .68]),
  bikeTheft: curve([.8, .83, .93, 1, 1.08, 1.15, 1.19, 1.18, 1.13, 1, .9, .81]),
  medical:   curve([.84, 1.54, .74, .74, .94, .92, 1.95, 1.9, .76, .77, .5, 1.04]),
  cancel:    curve([.91, .94, .76, .87, 1.15, 1.69, 1.49, .88, .7, .8, .81, 1]),
  baggage:   curve([.72, 1.1, .62, .8, 1, 1.06, 2.34, 2.28, .9, .78, .45, .95]),
  touring:   curve([.15, .16, .43, .95, 1.4, 1.75, 2.5, 2.45, 1.25, .6, .21, .15]),
  pipes:     curve([1.25, 1.21, 1.04, .94, .88, .86, .85, .85, .9, .96, 1.06, 1.2]),
  houseFire: curve([1.1, 1.05, 1, .97, .94, .9, .9, .9, .95, 1, 1.05, 1.15], 1.5, 4),
  burglary:  curve([1.2, 1.05, .96, .85, .82, .8, 1.08, 1.1, .9, .96, 1.12, 1.32], 1.6),
  liability: curve([1, 1, 1, 1, 1, 1, .86, .86, 1, 1, 1, 1.1], 2, 4),
};

// Unlisted perils (especially storm damage) have no additional season.
// Business trips and daily commutes are less seasonal than leisure travel.
const lines: Record<string, number[] | ((segment: string) => number[])>[] = [
  { Collision: patterns.collision },
  {
    Accident: (s) =>
      ["Moped", "Scooter"].includes(s) ? patterns.commuter : patterns.riding,
  },
  { Theft: patterns.bikeTheft, "Accident damage": patterns.cycling },
  {
    Medical: (s) => (s === "Business" ? flat : patterns.medical),
    Cancellation: (s) => (s === "Business" ? flat : patterns.cancel),
    Baggage: (s) => (s === "Business" ? flat : patterns.baggage),
  },
  { Collision: patterns.touring },
  { Water: patterns.pipes, Fire: patterns.houseFire },
  { Burglary: patterns.burglary, Fire: patterns.houseFire },
  { "Property damage": patterns.liability, Injury: patterns.liability },
];

// Flattened segment × peril order matches the Data Room's expected-loss rows.
const curves = segments.map((names, l) =>
  names.flatMap((name) =>
    perils[l].map((peril) => {
      const entry = lines[l][peril];
      return typeof entry === "function" ? entry(name) : (entry ?? flat);
    }),
  ),
);
const calendar = flat.map((_, d) => curves.map((row) => row.map((c) => c[d])));
export const seasonOn = (day: number) => calendar[Math.max(0, day - 1) % 365];

type Settings = Record<string, number>;
export const hazardDuration = (p: Settings, h: Hazard) =>
  Math.round(h.kind === "theft" ? h.days : p[h.kind + "Days"]);

// A flood replaces the ordinary water rate for the affected days. Keep that
// entire event at its original frequency and severity, and redistribute only
// the remaining ordinary days. Overlaps count once, even across New Year.
function ordinaryYear(rep: Republic, p: Settings, start: number) {
  const blocked = new Map<number, Set<number>>();
  const weather = Array.from({ length: 365 }, () => [] as number[][]);
  const exposed = new Set<number>();
  if (!rep.steady) {
    const affected = rep.economy[0].map(() => new Set<number>());
    weather.forEach((areas, d) => {
      temperaturesOn(rep, start + d).forEach((reading, area) => {
        const risk = temperatureRisk(reading);
        if (!risk) return;
        for (const [line, k] of temperaturePerils[risk.kind]) {
          const index = line * PERILS + k;
          (areas[area] ??= [])[index] = risk.lift;
          affected[area].add(index);
        }
      });
    });
    for (const s of rep.sites)
      for (const i of affected[s.area])
        exposed.add(s.id * lines.length * PERILS + i);
  }
  for (const h of rep.hazards) {
    const first = hazardDay(h);
    if (first < 1 || first >= start + 365) continue;
    const end = Math.min(365, first + hazardDuration(p, h) - start);
    if (end <= 0) continue;
    for (const line of hazardLines(h.kind)) {
      const k = hazardPeril(h.kind, line);
      const uniform = curves[line].every(
        (c, i) => i % PERILS !== k || c === flat,
      );
      for (const site of h.sites) {
        const key = (site * lines.length + line) * PERILS + k;
        if (uniform && !exposed.has(key)) continue;
        const days = blocked.get(key) ?? new Set<number>();
        for (let d = Math.max(0, first - start); d < end; d++) days.add(d);
        blocked.set(key, days);
      }
    }
  }
  const scales: number[][][] = [];
  let peak = 1;
  for (const key of new Set([...blocked.keys(), ...exposed])) {
    const days = blocked.get(key) ?? new Set<number>();
    const k = key % PERILS,
      line = Math.floor(key / PERILS) % lines.length;
    const site = Math.floor(key / PERILS / lines.length);
    const row = ((scales[site] ??= [])[line] ??= []);
    curves[line].forEach((curve, i) => {
      if (i % PERILS !== k || days.size === 365) return;
      let sum = 365;
      for (const d of days) sum -= curve[d];
      if (exposed.has(key))
        for (let d = 0; d < 365; d++) {
          const lift = weather[d][rep.sites[site].area]?.[line * PERILS + k];
          if (lift && !days.has(d)) sum += curve[d] * (lift - 1);
        }
      row[i] = (365 - days.size) / sum;
      peak = Math.max(peak, row[i]);
    });
  }
  return {
    start,
    flood: p.floodDays,
    fire: p.fireDays,
    storm: p.stormDays,
    scales,
    weather,
    peak,
  };
}

const years = new WeakMap<Republic, ReturnType<typeof ordinaryYear>>();
export function claimSeason(rep: Republic, p: Settings, day: number) {
  const start = day - ((day - 1) % 365);
  let year = years.get(rep);
  if (
    !year ||
    year.start !== start ||
    year.flood !== p.floodDays ||
    year.fire !== p.fireDays ||
    year.storm !== p.stormDays
  ) {
    year = ordinaryYear(rep, p, start);
    years.set(rep, year);
  }
  const rates = seasonOn(day);
  const weather = year.weather[day - start] ?? [];
  let peak = Math.max(...rates.map((row) => Math.max(...row)));
  for (const row of weather)
    if (row)
      row.forEach((lift, index) => {
        const line = Math.floor(index / PERILS);
        for (let i = index % PERILS; i < rates[line].length; i += PERILS)
          peak = Math.max(peak, rates[line][i] * lift);
      });
  return { rates, scales: year.scales, weather, peak: peak * year.peak };
}
