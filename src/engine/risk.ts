import risks from "../config/risks.json";
import { bikeGroup, bikeTheft, theftFactor } from "./bikes";
import type { Person } from "./model";

// Object types, perils, risk measures and emerging claim trends per product line.
// Multipliers are normalised so each line keeps its calibrated average frequency and severity.
export type Measure = {
  id: string;
  line: number;
  kind: string;
  name: string;
  info: string;
  segments: string[];
  peril: string;
  freq: number;
  sev: number;
  demand: number;
  cost: number;
  // Services negotiated by a delivered ICT project, never a study reward.
  project?: string;
  exclude?: boolean;
  subset?: string;
  // Product switches the engine applies directly: proof, wait or frame.
  flag?: "proof" | "wait" | "frame";
  effects?: string[];
};
export type Terms = { measures?: string[] };
export type Trend = {
  template: number;
  line: number;
  segment: number;
  peril: number;
  factor: number;
  sev: number;
  start: number;
  ramp: number;
  announced: boolean;
};

export const segments = risks.lines.map((l) => l.segments.map((s) => s.name));
export const perils = risks.lines.map((l) => l.perils.map((p) => p.name));
// Line-wide measures exist for every product; the rest come from the catalogue.
export const measures: Measure[] = [
  ...risks.lines.flatMap((_, line) =>
    risks.generic.map((m) => ({
      ...m,
      id: m.key + "-" + line,
      line,
      segments: [],
      peril: "",
      flag: m.key as Measure["flag"],
    })),
  ),
  ...(risks.measures as Measure[]),
];
export const flagMeasure = (line: number, flag: "proof" | "wait" | "frame") =>
  measures.find((m) => m.line === line && m.flag === flag);
export const trendTemplates = risks.trends;
export const SEGMENTS = 4,
  PERILS = 3;

const profile = risks.lines.map((l) => {
  const f = l.segments.reduce((s, x) => s + x.share * x.freq, 0);
  const segF = l.segments.map((x) => x.freq / f);
  const s = l.segments.reduce((n, x, i) => n + x.share * segF[i] * x.sev, 0);
  const segS = l.segments.map((x) => x.sev / s);
  const total = l.perils.reduce((n, x) => n + x.share, 0);
  const share = l.perils.map((x) => x.share / total);
  const k = l.perils.reduce((n, x, i) => n + share[i] * x.sev, 0);
  let cumulative = 0;
  return {
    segF,
    segS,
    share,
    sev: l.perils.map((x) => x.sev / k),
    cumulative: l.segments.map((x) => (cumulative += x.share)),
  };
});
export const perilShares = profile.map(p => p.share);
export const segmentShares = risks.lines.map(l => l.segments.map(s => s.share));
export const incidentShares = profile.map((p, l) =>
  p.segF.map((f, i) => f * segmentShares[l][i]));
export const lossShares = profile.map(p => p.share.map((w, k) => w * p.sev[k]));
const maxSegment = Math.max(...profile.flatMap((p) => p.segF));

function draw(g: { rng: number }) {
  let x = g.rng | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  g.rng = x >>> 0;
  return g.rng / 4294967296;
}

// Independent stream: object types never shift the population or event sequences.
export function segmentOf(seed: number, id: number, line: number) {
  const rng = { rng: (seed ^ Math.imul(id + 1, 0x2c1b3c6d) ^ 0x51ed27) >>> 0 };
  if (!rng.rng) rng.rng = 1;
  draw(rng);
  const u = draw(rng),
    c = profile[line].cumulative;
  const i = c.findIndex((v) => u < v / c[c.length - 1]);
  return i < 0 ? c.length - 1 : i;
}

// Company-wide discoveries are never contract terms or partner requirements.
export const REGIONAL_PRICING = "regional-pricing";
export const LOCAL_PRICING = "local-pricing";
export const pricingMeasures: Measure[] = [
  {
    id: REGIONAL_PRICING,
    name: "Regional prices",
    info: "Set a different premium for each province. Changes apply to new quotes and renewals. A follow-up study unlocks separate city and outskirts prices.",
  },
  {
    id: LOCAL_PRICING,
    name: "City and outskirts prices",
    info: "Set separate premiums for the capital and the surrounding towns and villages. The province slider moves both rates together.",
  },
].map((m) => ({
  ...m,
  kind: "Pricing",
  line: -1,
  segments: [],
  peril: "",
  freq: 1,
  sev: 1,
  demand: 1,
  cost: 0,
}));
export const measureById = new Map(
  [...measures, ...pricingMeasures].map((m) => [m.id, m]),
);
export const lineMeasures = (line: number) =>
  measures.filter((m) => m.line === line);
export const covers = (m: Measure, line: number, segment: number) =>
  m.line === line &&
  (!m.segments.length || m.segments.includes(segments[line][segment]));
export function activeMeasures(x: Terms | null | undefined, line: number, segment: number) {
  const out: Measure[] = [];
  for (const id of x?.measures ?? []) {
    const m = measureById.get(id);
    if (m && covers(m, line, segment)) out.push(m);
  }
  return out;
}
export const appliesTo = (m: Measure, a: Person) =>
  covers(m, a.line, a.segment) && (!m.subset || m.id === bikeGroup(a));
export const excluded = (x: Terms | null | undefined, a: Person) =>
  x?.measures?.some((id) => {
    const m = measureById.get(id);
    return m?.exclude && appliesTo(m, a);
  }) ?? false;
export const demandFactor = (x: Terms | null | undefined, line: number, segment: number) =>
  activeMeasures(x, line, segment).reduce((f, m) => f * m.demand, 1);
export const deviceCost = (x: Terms | null | undefined, line: number, segment: number) =>
  activeMeasures(x, line, segment).reduce((c, m) => c + m.cost, 0);
const trendProgress = (t: Trend, day: number) =>
  Math.max(0, Math.min(1, (day - t.start) / t.ramp));
const trendFactor = (t: Trend, day: number) =>
  1 + (t.factor - 1) * trendProgress(t, day);

// Frequency weights and severity multipliers per peril for one insured object.
export function perilProfile(
  x: Terms | null | undefined,
  line: number,
  segment: number,
  trends: Trend[] = [],
  day = 0,
) {
  const p = profile[line],
    active = activeMeasures(x, line, segment);
  const weights: number[] = [],
    sev: number[] = [];
  for (let k = 0; k < p.share.length; k++) {
    let w = p.segF[segment] * p.share[k],
      s = bikeTheft(line, k) ? 1 : p.segS[segment] * p.sev[k];
    for (const m of active)
      if (!m.flag && m.peril === perils[line][k]) {
        w *= m.freq;
        s *= m.sev;
      }
    for (const t of trends)
      if (
        t.line === line &&
        t.peril === k &&
        (t.segment < 0 || t.segment === segment)
      ) {
        w *= trendFactor(t, day);
        s *= 1 + (t.sev - 1) * trendProgress(t, day);
      }
    weights.push(w);
    sev.push(s);
  }
  return { weights, sev };
}

// Only issued terms have a frozen bike value. Previews price the next term.
export function objectRisk(
  x: (Terms & { insuredValue?: number }) | undefined,
  a: Person,
  trends: Trend[] = [],
  day = 0,
) {
  const risk = perilProfile(x, a.line, a.segment, trends, day);
  if (a.line === 2) {
    risk.weights[0] *= theftFactor(a, x?.insuredValue);
    if (bikeGroup(a) === "bike-fatbike") risk.weights[1] *= 1.5;
  }
  return risk;
}
// Upper bound on the combined frequency multiplier, for Poisson thinning.
export function riskCeiling(trends: Trend[], day: number) {
  return maxSegment * Math.max(1, ...trends.map((t) => trendFactor(t, day)));
}

// Press reports from the last two years before launch. The first trend rises
// twice in a row. The others jump once and then settle, so a single headline
// proves nothing. No game state or random stream is involved.
export function earlySignals(g: { seed: number; trends: Trend[] }) {
  if (!g.trends.length) return [];
  const rng = { rng: (g.seed ^ 0x3c6ef372) >>> 0 || 1 };
  draw(rng);
  const between = (low: number, high: number) =>
    Math.round(low + draw(rng) * (high - low));
  const coming = new Set(g.trends.map((t) => t.template));
  const quiet = trendTemplates.map((_, i) => i).filter((i) => !coming.has(i));
  const reported = [g.trends[0].template];
  while (reported.length < 3 && quiet.length)
    reported.push(quiet.splice(Math.floor(draw(rng) * quiet.length), 1)[0]);
  return reported
    .map((template, i) => ({
      template,
      title: trendTemplates[template].signal,
      // Percentage change on the year before, oldest first.
      changes: i
        ? [between(14, 34), between(-22, -4)]
        : [between(9, 19), between(22, 38)],
    }))
    .sort((a, b) => a.template - b.template);
}

/** What a trend affects. Timing and strength differ per game. */
export function describeTrend(template: number) {
  const t = trendTemplates[template];
  return {
    template,
    line: t.line,
    segment: t.segment ? segments[t.line].indexOf(t.segment) : -1,
    peril: perils[t.line].indexOf(t.peril),
    sev: t.sev,
  };
}

export function createTrends(
  seed: number,
  p: Record<string, number>,
) {
  const rng = { rng: (seed ^ 0x6a09e667) >>> 0 || 1 };
  draw(rng);
  const count = Math.round(
    p.trendsMin + draw(rng) * (p.trendsMax - p.trendsMin),
  );
  const pool = trendTemplates.map((_, i) => i),
    picked: number[] = [];
  while (picked.length < count && pool.length)
    picked.push(pool.splice(Math.floor(draw(rng) * pool.length), 1)[0]);
  return picked.map((template, i): Trend => {
    const t = trendTemplates[template];
    const start = Math.round(
      i === 0
        ? p.trendFirst + draw(rng) * 180
        : 365 + draw(rng) * 365 * Math.max(1, p.years - 4),
    );
    return {
      ...describeTrend(template),
      factor: 1 + (t.factor - 1) * p.trendStrength * (0.8 + 0.4 * draw(rng)),
      start,
      ramp: Math.round(p.trendRamp * (0.7 + 0.6 * draw(rng))),
      announced: false,
    };
  });
}
