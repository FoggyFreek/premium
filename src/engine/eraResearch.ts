import type { Game } from "./model";
import {
  families,
  familyIndex,
  nationalRate,
  provinceRate,
  published,
  type Family,
  type Republic,
} from "./republic";
import { hasFeature } from "./systems";
import { lineWeights } from "./localRisk";
import { world } from "./core";
import { skill } from "./state";
import { dataDown } from "./systemStatus";

type Statistic = Family | "population";

// Reports arrive on the first day of a year. Rates for that year arrive only
// after its close. Project onto plain public records so the UI cannot reveal a
// scheduled ending, unpublished lead time or the simulation's effect weights.
export function publicEras(rep: Republic, g: Game) {
  const pub = published(g.period);
  const now = pub - 1 + Number(g.day > g.period * 365);
  return rep.eras
    .filter((e) => e.publicAt <= now && e.end > 0)
    .map((e) => ({
      name: e.name,
      description: e.description,
      start: Math.max(0, e.publicAt),
      end: e.end <= now ? e.end : null,
      families: e.families.filter((f) => f !== "fraud" || g.teams[3].count > 0),
    }))
    .sort((a, b) => b.start - a.start);
}

export type PublicEra = ReturnType<typeof publicEras>[number];

export function historySeries(rep: Republic, stat: Statistic, area: number, pub: number, from = 0) {
  return Array.from({ length: pub - from }, (_, i) => {
    const t = from + i;
    if (stat === "population")
      return rep.sites.reduce((n, s) => n + (area < 0 || s.area === area ? rep.popAt(s.id, t) : 0), 0);
    const f = familyIndex[stat];
    return area < 0 ? nationalRate(rep, f, t) : provinceRate(rep, f, area, t);
  });
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const changes = (a: number[]) => a.slice(1).map((v, i) => v - a[i]);

export function comparison(values: number[]) {
  const prior = mean(values.slice(-6, -3));
  const recent = mean(values.slice(-3));
  return {
    prior,
    recent,
    change: prior > 0 ? (recent / prior - 1) * 100 : null,
    withoutLast: mean(values.slice(-3, -1)),
    latest: values[values.length - 1],
  };
}

// This is the current book, even when the player is reviewing a historical year.
// Count each policy once, including lines with multiple matching perils.
export function portfolioExposure(g: Game, stat: Statistic, area: number) {
  const lines = lineWeights.map((weights, line) => ({
    line,
    count: 0,
    direct: 0,
    annual: 0,
    relevant: stat === "population" || stat === "fraud" || (weights[stat] ?? 0) > 0,
  }));
  const regions = world.cities.map(() => 0);
  let total = 0,
    count = 0,
    annual = 0;
  for (const id of g.book) {
    const a = g.agents[id];
    const row = lines[a.line];
    if (row.relevant) regions[a.area] += a.count;
    if (area >= 0 && a.area !== area) continue;
    total += a.count;
    if (!row.relevant) continue;
    row.count += a.count;
    if (g.contracts[id]?.partner === undefined) row.direct += a.count;
    row.annual += a.count * a.premium;
    count += a.count;
    annual += a.count * a.premium;
  }
  return {
    total,
    count,
    annual,
    regions,
    lines: lines.filter((l) => l.relevant).sort((a, b) => b.count - a.count),
  };
}

// Compare annual changes rather than levels, which often trend together even
// for unrelated series. Drop links that vanish without a single extreme year.
function correlation(x: number[], y: number[]) {
  const mx = mean(x),
    my = mean(y);
  let xx = 0,
    yy = 0,
    xy = 0;
  for (let i = 0; i < x.length; i++) {
    const a = x[i] - mx,
      b = y[i] - my;
    xx += a * a;
    yy += b * b;
    xy += a * b;
  }
  return xx && yy ? xy / Math.sqrt(xx * yy) : 0;
}

function strongestLink(rep: Republic, stat: Statistic, area: number, values: number[]) {
  const x = changes(values.slice(-21));
  let best: { family: Family; r: number; years: number } | null = null;
  if (x.length < 10) return null;
  for (const family of families) {
    if (family === stat) continue;
    const y = changes(historySeries(rep, family, area, values.length).slice(-21));
    const r = correlation(x, y);
    if (Math.abs(r) < 0.5 || Math.abs(r) <= Math.abs(best?.r ?? 0)) continue;
    if (
      x.every(
        (_, i) =>
          Math.sign(r) *
            correlation(
              x.filter((_, j) => i !== j),
              y.filter((_, j) => i !== j),
            ) >=
          0.35,
      )
    )
      best = { family, r, years: x.length };
  }
  return best;
}

// A damped one-year extrapolation. Each historical error uses only the
// observations available at that point. Avoid a falsely precise range for
// sparse hazards when most years have zero losses.
export function forecast(values: number[]) {
  const project = (v: number[]) => {
    const recent = mean(v.slice(-3)),
      prior = mean(v.slice(-6, -3));
    return Math.max(0, recent + (recent - prior) / 3);
  };
  if (values.length < 16 || values.filter((v) => v > 0).length < 8) return null;
  const errors = values.slice(6).map((v, i) => Math.abs(v - project(values.slice(0, i + 6))));
  errors.sort((a, b) => a - b);
  const estimate = project(values);
  const radius = errors[Math.ceil(0.8 * errors.length) - 1];
  if (!radius) return null;
  return { estimate, low: Math.max(0, estimate - radius), high: estimate + radius, trials: errors.length };
}

export function investigateEra(rep: Republic, g: Game, stat: Statistic, area: number, through: number) {
  const talent = skill(g, 3);
  const pub = Math.min(through + 1, published(g.period));
  if (talent <= 0 || dataDown(g) || pub < 6) return null;
  const values = historySeries(rep, stat, area, pub);
  const summary = comparison(values);
  const { recent, prior } = summary;
  const compare = (region: number, family: Statistic) =>
    comparison(historySeries(rep, family, region, pub, pub - 6));
  const regions = world.cities
    .map((city, i) => ({
      area: i,
      label: city.label,
      ...compare(i, stat),
    }))
    .sort((a, b) => b.recent - a.recent);
  const experienced = talent >= 3,
    senior = talent >= 4;
  const models = senior && hasFeature(g, "radar");
  // A single disaster can raise the three-year average. Require elevated
  // readings in at least two years before flagging a persistent risk.
  const baseline = mean(values.slice(0, -3));
  const elevated =
    senior &&
    stat !== "population" &&
    pub >= 12 &&
    recent > prior &&
    recent > baseline * 1.15 &&
    values.slice(-3).filter((v) => v > baseline * 1.1).length >= 2;
  const lead =
    senior && stat !== "population"
      ? publicEras(rep, g).find(
          (e) =>
            e.families.includes(stat) && e.start >= 3 && e.start < pub && (e.end === null || e.end > pub - 3),
        )
      : null;
  return {
    pub,
    ...summary,
    regions,
    national: compare(-1, stat),
    experienced,
    senior,
    models,
    elevated,
    baseline,
    link: experienced ? strongestLink(rep, stat, area, values) : null,
    lead: lead
      ? {
          name: lead.name,
          start: lead.start,
          years: Math.min(lead.end ?? pub, pub) - lead.start,
          before: mean(values.slice(lead.start - 3, lead.start)),
          during: mean(values.slice(lead.start, Math.min(lead.end ?? pub, pub))),
        }
      : null,
    forecast: models ? forecast(values) : null,
  };
}
