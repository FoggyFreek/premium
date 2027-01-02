import { recordActivity } from "./activity";
import { bikeGroup, bikeTheft, stolenValue } from "./bikes";
import type { ClaimSizes } from "./claimSizes";
import { claimValueFactor } from "./applicationRisk";
import { partnerCostFactor } from "./hr";
import type { Contract } from "./insuredValue";
import { moduleSnapshot } from "./moduleBook";
import {expectedLoss} from "./coverage";
import { filterDims, groupKey, matches, packGroups, unpackKey, visitGroups, type Filters, type Groups } from "./cohorts";
import type { Claim, Game, Person } from "./model";
import world from "../config/world.json";
import { hazardLines } from "./localRisk";
import { seasonOn } from "./seasonality";
import { basisOf, observedFactor, published, republic, yearOf, HISTORY } from "./republic";
import {
  segments,
  perils,
  SEGMENTS,
  PERILS,
  lineMeasures,
  covers,
  objectRisk,
  type Measure,
} from "./risk";
import type { Params } from "./core";
import { baseFrequency, marketFrequency } from "./formulas";

// Monthly data cube for the data room.
// Per line and month: metrics × cells for 4 provinces, 3 channels, 4 age groups, 4 object
// types and the source book (own book, then one cell per partner portfolio).
// Each dimension partitions the line, so any one of them sums to the line total.
// Object type × peril claims are kept separately (k rows) with their own benchmark.
const LINES = world.lines.length;
export const OWN = 15;
const CELLS = OWN + 1 + world.partners.length;
// The scope immediately after the last product selects all partner books.
export const PORTFOLIOS = LINES;
export const ALL = -1;
export const M = {
  earned: 0,
  exposure: 1,
  active: 2,
  added: 3,
  lapsed: 4,
  claims: 5,
  claimed: 6,
  expClaims: 7,
  expCost: 8,
  insured: 9,
  valued: 10,
} as const;
const METRICS = Object.keys(M).length,
  KROWS = 4;
const stocks = [M.active, M.insured, M.valued] as const;
export type Vec = number[];

// Subsets overlap the existing object groups. Keep them out of totals and
// the packed cohort keys, and use them only to price the two exclusions.
type BikeTotals = Record<
  string,
  { active: number; premium: number; claims: number }
>;
function bikeTotals(rows: BikeTotals, id: string) {
  return (rows[id] ??= { active: 0, premium: 0, claims: 0 });
}
export type Month = {
  bikes?: BikeTotals;
  sizes?: ClaimSizes;
  modules?: ReturnType<typeof moduleSnapshot>;
  m: number;
  l: (number[][] | null)[];
  k: (number[][] | null)[];
  // Commission accrued per partner agreement.
  f: number[];
  direct?: Record<number, number>;
  c: number;
  live?: boolean;
  groups?: Groups | string;
  // Settlements booked this month by product, peril and months since the report.
  // Missing in companies saved before the claim triangle.
  settled?: Record<number, [paid: number, released: number]>;
};
export const ageIndex = (age: number) =>
  age < 25 ? 0 : age < 40 ? 1 : age < 60 ? 2 : 3;
const ageLabels = ["18–24", "25–39", "40–59", "60+"];
type Profile = Pick<Person, "area" | "channel" | "age" | "segment" | "line">;
// Partner policies sell through the partner channel, except books bought from a carrier.
export const cellsOf = (a: Profile, partner = -1) => [
  a.area,
  4 +
    (partner >= 0 && !world.partners[partner].migration ? 2 : a.channel),
  7 + ageIndex(a.age),
  11 + a.segment,
  partner >= 0 ? OWN + 1 + partner : OWN,
];
const grid = (rows: number, cols: number) =>
  Array.from({ length: rows }, () => Array<number>(cols).fill(0));
export function newMonth(m: number): Month {
  return {
    m,
    groups: {},
    settled: {},
    sizes: {},
    l: world.lines.map(() => grid(METRICS, CELLS)),
    k: world.lines.map(() => grid(KROWS, SEGMENTS * PERILS)),
    f: world.partners.map(() => 0),
    c: 0,
  };
}
export const newCube = () => ({
  bikes: undefined as BikeTotals | undefined,
  localPerils: true,
  groups: {} as Groups,
  // Annual expected count and cost by segment × peril within each filter group.
  groupRisks: {} as Record<number, number[]>,
  annual: grid(LINES, CELLS),
  active: grid(LINES, CELLS),
  insured: grid(LINES, CELLS),
  valued: grid(LINES, CELLS),
  expClaims: grid(LINES, CELLS),
  expCost: grid(LINES, CELLS),
  kClaims: grid(LINES, SEGMENTS * PERILS),
  kCost: grid(LINES, SEGMENTS * PERILS),
});
export const monthOf = (day: number) =>
  day < 1
    ? 0
    : Math.floor((day - 1) / 365) * 12 +
      Math.floor((((day - 1) % 365) * 12) / 365);
export const monthLabel = (m: number, long = false) =>
  ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
    m % 12
  ] +
  " " +
  (long ? 2025 + Math.floor(m / 12) : String(25 + Math.floor(m / 12)).padStart(2, "0"));

// Policies in force in a partner's book.
export const partnerPolicies = (g: Game, i: number) =>
  g.cube.active.reduce((s, row) => s + (row[OWN + 1 + i] ?? 0), 0);

// Pricing basis: expected claims and cost per policy-year for each peril, before
// emerging trends, catastrophe events, fraud rings and claim reviews.
export function expectation(p: Params, a: Person, x: Contract, national = 1) {
  const base =
      baseFrequency(p, a, x) *
      national *
      (x.wait ? (365 - p.waiting) / 365 : 1),
    risk = objectRisk(x, a);
  const fraud = Math.min(
    1,
    p.fraud *
      (x.screening?.fraud && !x.screening.condition ? 2 : 1) *
      (x.proof ? p.proofFraud : 1) *
      (x.frame && a.line === 2 ? p.frameFraud : 1),
  );
  const claims: number[] = [],
    cost: number[] = [];
  risk.weights.forEach((w, k) => {
    const rate = base * w * a.local.history[k],
      theft = bikeTheft(a.line, k),
      mean = theft
        ? stolenValue(a, risk.sev[k], x.insuredValue) * x.cover
        : claimValueFactor(x.screening) *
          p["sev" + a.line] *
          risk.sev[k] *
          a.local.severity[k] *
          x.cover *
          a.value,
      inflated = theft ? mean : mean * p.severityFraud;
    claims.push(
      rate *
        ((1 - fraud) * expectedLoss(x, a.line, k, mean, p.sigma, true) +
          fraud * expectedLoss(x, a.line, k, inflated, p.sigma, true)),
    );
    cost.push(
      rate *
        ((1 - fraud) * expectedLoss(x, a.line, k, mean, p.sigma) +
          fraud * expectedLoss(x, a.line, k, inflated, p.sigma)),
    );
  });
  return { claims, cost };
}

function add(g: Game, a: Profile, metric: number, value: number, partner: number) {
  const row = g.month.l[a.line]![metric];
  const cells = cellsOf(a, partner);
  const groups = g.month.groups;
  if (groups && typeof groups !== "string")
    (groups[groupKey(a.line, cells)] ??= zero())[metric] += value;
  for (const c of cells) row[c] = (row[c] ?? 0) + value;
}
// The contract names the partner, so adding and removing a policy always hit the same cells.
export function trackBook(g: Game, a: Person, n: number, terms?: Contract) {
  const cube = g.cube,
    l = a.line;
  // Reverse a departing policy at its original underwriting estimate, even
  // when another year of national statistics has since been published.
  const e = terms
    ? expectation(
        g.p,
        a,
        terms,
        marketFrequency(g.seed, l, yearOf(a.renewed) - HISTORY),
      )
    : null;
  const claims = e ? e.claims.reduce((s, v) => s + v, 0) : 0,
    cost = e ? e.cost.reduce((s, v) => s + v, 0) : 0;
  const cells = cellsOf(a, terms?.partner ?? -1);
  const key = groupKey(l, cells);
  const group = cube.groups[key] ??= zero();
  const valued = terms?.insuredValue === undefined ? 0 : n;
  const insured = n * (terms?.insuredValue ?? 0);
  const subset = bikeGroup(a);
  if (subset) {
    const book = bikeTotals(cube.bikes ??= {}, subset);
    book.active += n;
    book.premium = book.active ? book.premium + n * a.premium : 0;
  }
  group[M.insured] += insured;
  group[M.valued] += valued;
  group[M.active] += n;
  group[M.earned] += n * a.premium;
  group[M.expClaims] += n * claims;
  group[M.expCost] += n * cost;
  if (!group[M.active]) {
    delete cube.groups[key];
    delete cube.groupRisks[key];
  }
  for (const c of cells) {
    cube.active[l][c] += n;
    cube.insured[l][c] += insured;
    cube.valued[l][c] += valued;
    const open = cube.active[l][c] !== 0;
    cube.annual[l][c] = open ? cube.annual[l][c] + n * a.premium : 0;
    cube.expClaims[l][c] = open ? cube.expClaims[l][c] + n * claims : 0;
    cube.expCost[l][c] = open ? cube.expCost[l][c] + n * cost : 0;
  }
  if (!e) return;
  const risks = group[M.active]
    ? (cube.groupRisks[key] ??= Array(2 * SEGMENTS * PERILS).fill(0))
    : undefined;
  e.claims.forEach((v, k) => {
    const i = a.segment * PERILS + k;
    if (risks) {
      risks[2 * i] += n * v;
      risks[2 * i + 1] += n * e.cost[k];
    }
    cube.kClaims[l][i] += n * v;
    cube.kCost[l][i] += n * e.cost[k];
    if (!cube.active[l][11 + a.segment]) cube.kClaims[l][i] = cube.kCost[l][i] = 0;
  });
}
export function trackNew(g: Game, a: Person) {
  add(g, a, M.added, a.count, g.contracts[a.id]?.partner ?? -1);
  recordActivity(g, a, "new", a.count);
}
export function trackLapse(
  g: Game,
  a: Person,
  count: number,
  partner = a.agency - 1,
) {
  if (count <= 0) return false;
  add(g, a, M.lapsed, count, partner);
  recordActivity(g, a, "lapse", count);
}
export function trackClaim(
  g: Game,
  a: Person,
  peril: number,
  amount: number,
  partner = -1,
) {
  add(g, a, M.claims, 1, partner);
  add(g, a, M.claimed, amount, partner);
  const subset = bikeGroup(a);
  if (subset) bikeTotals(g.month.bikes ??= {}, subset).claims += amount;
  recordActivity(g, a, "claim", 1);
  if (
    partner >= 0 &&
    g.offers[partner].state === "signed" &&
    !world.partners[partner].migration
  )
    g.offers[partner].deal.year.claimed += amount;
  const k = g.month.k[a.line]!,
    i = a.segment * PERILS + peril;
  k[0][i]++;
  k[1][i] += amount;
  const line = g.lines[a.line];
  line.claims = (line.claims ?? 0) + 1;
  line.claimed = (line.claimed ?? 0) + amount;
}
export const settledKey = (line: number, peril: number, lag: number) =>
  line + LINES * (peril + PERILS * lag);
export const unpackSettled = (key: number) => {
  const rest = Math.floor(key / LINES);
  return {
    line: key % LINES,
    peril: rest % PERILS,
    lag: Math.floor(rest / PERILS),
  };
};
// Money paid and reserve released on a claim, filed under the month it was reported.
export function trackSettlement(
  g: Game,
  q: Pick<Claim, "line" | "peril" | "day">,
  paid: number,
  released: number,
) {
  const rows = g.month.settled;
  if (!rows || (!paid && !released)) return;
  const lag = Math.max(0, g.month.m - monthOf(q.day));
  const row = (rows[settledKey(q.line, q.peril ?? 0, lag)] ??= [0, 0]);
  row[0] += paid;
  row[1] += released;
}
export function accrue(g: Game) {
  const cube = g.cube;
  for (const id in cube.bikes) {
    const book = cube.bikes[id];
    if (book.active)
      bikeTotals(g.month.bikes ??= {}, id).premium += book.premium / 365;
  }
  // Benchmark predictable exposure only. The analyst should still detect
  // actual catastrophes and emerging risks above this seasonal baseline.
  const rates = seasonOn(g.day);
  for (let l = 0; l < LINES; l++) {
    const rows = g.month.l[l]!,
      k = g.month.k[l]!;
    for (let c = 0; c < CELLS; c++) {
      if (!cube.active[l][c]) continue;
      rows[M.earned][c] += cube.annual[l][c] / 365;
      rows[M.exposure][c] += cube.active[l][c] / 365;
    }
    for (let i = 0; i < SEGMENTS * PERILS; i++) {
      const factor = rates[l][i] / 365;
      const object = 11 + Math.floor(i / PERILS);
      const claims = cube.kClaims[l][i] * factor, cost = cube.kCost[l][i] * factor;
      k[2][i] += claims;
      k[3][i] += cost;
      rows[M.expClaims][object] += claims;
      rows[M.expCost][object] += cost;
    }
  }
  const groups = g.month.groups;
  for (const key in cube.groups) {
    const { product, province, channel, age, partner } = unpackKey(+key);
    const rows = g.month.l[product]!, risks = cube.groupRisks[key];
    let claims = 0, cost = 0;
    for (let i = 0; i < SEGMENTS * PERILS; i++) {
      const factor = rates[product][i] / 365;
      claims += risks[2 * i] * factor;
      cost += risks[2 * i + 1] * factor;
    }
    for (const cell of [province, 4 + channel, 7 + age, OWN + partner]) {
      rows[M.expClaims][cell] += claims;
      rows[M.expCost][cell] += cost;
    }
    if (groups && typeof groups !== "string") {
      const row = groups[key] ??= zero(), book = cube.groups[key];
      row[M.earned] += book[M.earned] / 365;
      row[M.exposure] += book[M.active] / 365;
      row[M.expClaims] += claims;
      row[M.expCost] += cost;
    }
  }
  g.partnerFees.forEach((gross, i) => {
    const fee = gross * partnerCostFactor(g);
    g.month.f[i] += fee / 365;
    // Keep unrounded agreement-year flows across calendar and month ends.
    const o = g.offers[i];
    if (o.state !== "signed" || world.partners[i].migration) return;
    o.deal.year.earned += cube.annual[o.line][OWN + 1 + i] / 365;
    o.deal.year.commission += fee / 365;
  });
}
const round = (n: number, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
const digits = (row: number) =>
  row === M.exposure || row === M.expClaims ? 2 : 0;
function snapshot(g: Game, month: Month, live: boolean): Month {
  const l = month.l.map((rows, line) => {
    if (!rows) return null;
    const out = rows.map((r, i) => {
      if (i === M.active) return g.cube.active[line].slice();
      if (i === M.insured) return g.cube.insured[line].slice();
      if (i === M.valued) return g.cube.valued[line].slice();
      return live ? r : r.map((v) => round(v, digits(i)));
    });
    return out.some((r) => r.some(Boolean)) ? out : null;
  });
  const k = month.k.map((rows) =>
    rows && rows.some((r) => r.some(Boolean))
      ? live
        ? rows
        : rows.map((r, i) => r.map((v) => round(v, i === 2 ? 2 : 0)))
      : null,
  );
  const f = month.f.map((v) => (live ? v : round(v, 2)));
  let groups = month.groups;
  if (groups && typeof groups !== "string") {
    const rows: Groups = {};
    for (const key in groups) rows[key] = groups[key].slice();
    for (const key in g.cube.groups) {
      const row = (rows[key] ??= zero());
      for (const i of stocks) row[i] = g.cube.groups[key][i];
    }
    groups = live ? rows : packGroups(rows);
  }
  return {
    m: month.m,
    ...(month.bikes && {
      bikes: Object.fromEntries(Object.entries(month.bikes).map(([id, row]) =>
        [id, { ...row, active: g.cube.bikes?.[id]?.active ?? 0 }]
      )),
    }),
    sizes: month.sizes,
    l,
    k,
    f,
    groups,
    ...(month.settled && {
      settled: live
        ? month.settled
        : Object.fromEntries(
            Object.entries(month.settled).map(([key, [paid, released]]) => [
              key,
              [round(paid), round(released)],
            ]),
          ),
    }),
    ...(month.direct ? { direct: { ...month.direct } } : {}),
    c: live ? month.c : round(month.c),
    live,
  };
}
export function closeMonth(g: Game, next: number) {
  const closed = snapshot(g, g.month, false);
  closed.modules = moduleSnapshot(g);
  g.months.push(closed);
  // Keep two five-year windows for the longest margin comparison.
  const expired = g.months.at(-121);
  if (expired) delete expired.modules;
  g.month = newMonth(next);
}
export const liveMonth = (g: Game) => snapshot(g, g.month, true);
export const timeline = (g: Game) => [...g.months, liveMonth(g)];

// ---- Aggregation ---------------------------------------------------------
export type Dim =
  | "product"
  | "province"
  | "channel"
  | "age"
  | "object"
  | "peril"
  | "partner";
export type Bucket = { key: string; label: string; slot: number };
const zero = (): Vec => Array(METRICS).fill(0);
const ranges: Partial<Record<Dim, [number, number]>> = {
  province: [0, 4],
  channel: [4, 7],
  age: [7, 11],
  object: [11, 15],
  partner: [OWN, CELLS],
};
function cellSum(month: Month, line: number, from: number, to: number): Vec {
  const v = zero(),
    rows = month.l[line];
  if (!rows) return v;
  for (let i = 0; i < METRICS; i++)
    for (let c = from; c < to; c++) v[i] += rows[i]?.[c] ?? 0;
  return v;
}
const plus = (a: Vec, b: Vec) => a.map((v, i) => v + b[i]);
// A partner's portfolio: its source-book cell across the product lines.
// A carrier can sell different products in successive books. At most one
// book per carrier earns premium in a month, including the migration month.
export function feeLine(month: Month, i: number) {
  const p = world.partners[i];
  return p.rival
    ? month.l.findIndex((rows) => (rows?.[M.earned][OWN + 1 + i] ?? 0) > 0)
    : p.line;
}
export const partnerVec = (month: Month, i: number, line?: number): Vec =>
  line !== undefined
    ? cellSum(month, line, OWN + 1 + i, OWN + 2 + i)
    : month.l.reduce(
        (s: Vec, _, l) => plus(s, cellSum(month, l, OWN + 1 + i, OWN + 2 + i)),
        zero(),
      );
export const lineTotal = (month: Month, line: number) =>
  cellSum(month, line, 0, 4);

export function dimsFor(scope: number): Dim[] {
  if (scope === PORTFOLIOS) return ["product"];
  if (scope === ALL) return ["product", "province", "channel", "age", "partner"];
  return ["province", "channel", "age", "object", "peril", "partner"];
}
export const sourceLabels = ["Own book", ...world.partners.map((p) => p.name)];
export function buckets(scope: number, dim: Dim): Bucket[] {
  if (scope === PORTFOLIOS)
    return world.partners.map((p, i) => ({ key: "p" + i, label: p.name, slot: i }));
  const line = Math.max(0, scope);
  const labels: Record<Dim, string[]> = {
    product: world.lines,
    province: world.cities.map((c) => c.name),
    channel: world.channels,
    age: ageLabels,
    object: segments[line],
    peril: perils[line],
    partner: sourceLabels,
  };
  if (dim === "product" && scope >= 0)
    return [{ key: "l" + scope, label: world.lines[scope], slot: scope }];
  const list = labels[dim].map((label, i) => ({ key: dim + i, label, slot: i }));
  return list;
}
function kVec(month: Month, line: number, segs: number[], ks: number[]) {
  const v = zero(),
    k = month.k[line],
    rows = month.l[line];
  if (!rows) return v;
  for (const s of segs) {
    for (const i of [M.earned, M.exposure, ...stocks, M.added, M.lapsed])
      v[i] += rows[i]?.[11 + s] ?? 0;
    for (const p of ks) {
      const i = s * PERILS + p;
      v[M.claims] += k?.[0][i] ?? 0;
      v[M.claimed] += k?.[1][i] ?? 0;
      v[M.expClaims] += k?.[2]?.[i] ?? 0;
      v[M.expCost] += k?.[3]?.[i] ?? 0;
    }
  }
  return v;
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export function vectors(month: Month, scope: number, dim: Dim): Vec[] {
  if (scope === PORTFOLIOS) return world.partners.map((_, i) => partnerVec(month, i));
  if (dim === "product")
    return scope === ALL
      ? world.lines.map((_, l) => lineTotal(month, l))
      : [lineTotal(month, scope)];
  if (dim === "peril")
    return perils[scope].map((_, p) => kVec(month, scope, range(SEGMENTS), [p]));
  const [from, to] = ranges[dim]!;
  const cells = range(to - from).map((i) =>
    scope === ALL
      ? world.lines.reduce(
          (s, _, l) => plus(s, cellSum(month, l, from + i, from + i + 1)),
          zero(),
        )
      : cellSum(month, scope, from + i, from + i + 1),
  );
  return cells;
}
export function total(month: Month, scope: number) {
  return vectors(month, scope, "product").reduce(plus, zero());
}
// Direct campaign costs follow the same cohort keys as claims, even in filtered views.
export function campaignCosts(month:Month,filters:Filters={}){
 let amount=0;
 for(const [key,value] of Object.entries(month.direct??{}))if(matches(filters,unpackKey(+key)))amount+=value;
 return amount;
}
function shares(month: Month) {
  const lines = world.lines.map((_, l) => lineTotal(month, l)),
    commission = month.f.reduce((s, v) => s + v, 0),
    exposure = lines.reduce((s, v) => s + v[M.exposure], 0);
  // Cost of one policy-year.
  return {
    lines,
    perDay: exposure
      ? (month.c - commission - campaignCosts(month)) / exposure
      : 0,
  };
}
// Reuse existing chart and scorecard logic by projecting the chosen population
// back into monthly totals. No object/peril breakdown exists for intersections.
export const needsGroups = (filters: Filters) =>
  filterDims.some(d => d !== "product" && filters[d]?.length);

export function filteredMonth(month: Month, filters: Filters): Month | null {
  const detailed = needsGroups(filters);
  if (!detailed && !filters.product?.length) return month;
  let { perDay } = shares(month);
  const bookExposure = month.f.map(() => 0);
  const out = newMonth(month.m);
  out.live = month.live;
  delete out.groups;
  if (detailed) {
    if (month.groups === undefined) return null;
    let exposure = 0;
    visitGroups(month.groups, (key, v) => {
      const slots = unpackKey(key);
      exposure += v[M.exposure];
      if (slots.partner) bookExposure[slots.partner - 1] += v[M.exposure];
      if (!matches(filters, slots)) return;
      const rows = out.l[slots.product]!;
      const cells = [slots.province, 4 + slots.channel, 7 + slots.age, OWN + slots.partner];
      for (let i = 0; i < METRICS; i++)
        for (const c of cells) rows[i][c] += v[i];
    });
    // Use the same precision in both terms when apportioning rounded months.
    perDay = exposure
      ? (month.c -
          campaignCosts(month) -
          month.f.reduce((sum, fee) => sum + fee, 0)) /
        exposure
      : 0;
  } else {
    out.l = month.l.map((rows, l) => filters.product!.includes(l) ? rows : null);
    out.k = month.k.map((rows, l) => filters.product!.includes(l) ? rows : null);
    if (filters.product!.includes(2)) out.bikes = month.bikes;
  }
  out.f = month.f.map((fee, i) => {
    if (!fee) return 0;
    const line = feeLine(month, i);
    if (line < 0) return 0;
    if (!detailed) return filters.product!.includes(line) ? fee : 0;
    const exposure = bookExposure[i];
    const selected = out.l[line]![M.exposure][OWN + 1 + i];
    return exposure ? fee * Math.min(1, selected / exposure) : 0;
  });
  if (month.direct)
    out.direct = Object.fromEntries(
      Object.entries(month.direct).filter(([key]) =>
        matches(filters, unpackKey(+key)),
      ),
    );
  out.c =
    campaignCosts(out) +
    out.f.reduce((sum, fee) => sum + fee, 0) +
    perDay * total(out, ALL)[M.exposure];
  return out;
}

export function costs(month: Month, scope: number) {
  if (scope === ALL) return month.c;
  if (scope === PORTFOLIOS)
    return world.partners.reduce((s, _, i) => s + partnerCosts(month, i), 0);
  const { lines, perDay } = shares(month);
  const own = world.partners.reduce(
    (s, _, i) => s + (month.f[i] && feeLine(month, i) === scope ? month.f[i] : 0),
    0,
  );
  return (
    own +
    campaignCosts(month, { product: [scope] }) +
    perDay * lines[scope][M.exposure]
  );
}
export const partnerCosts = (month: Month, i: number, line?: number) =>
  (line === undefined || feeLine(month, i) === line ? month.f[i] : 0) +
  campaignCosts(month, {
    partner: [i + 1],
    ...(line === undefined ? {} : { product: [line] }),
  }) +
  shares(month).perDay * partnerVec(month, i, line)[M.exposure];
// Sum flows over months, but take stocks from the latest month.
export function period(months: Month[], get: (m: Month) => Vec) {
  const v = zero();
  months.forEach((m, i) => {
    const x = get(m);
    for (let j = 0; j < METRICS; j++)
      if (j !== M.active && j !== M.insured && j !== M.valued) v[j] += x[j];
      else if (i === months.length - 1) v[j] = x[j];
  });
  return v;
}

export type Metric = {
  id: string;
  label: string;
  unit: "money" | "count" | "pct" | "freq";
  stack: boolean;
  value: (v: Vec) => number | null;
  claimsOnly?: boolean;
  valuation?: boolean;
};
const ratio = (a: number, b: number, k = 1) => (b > 0 ? (k * a) / b : null);
export const metrics: Metric[] = [
  { id: "earned", label: "Earned premium", unit: "money", stack: true, value: (v) => v[M.earned] },
  { id: "active", label: "Policies in force", unit: "count", stack: true, value: (v) => v[M.active] },
  { id: "insured", label: "Total insured value", unit: "money", stack: true, valuation: true, value: (v) => v[M.insured] },
  { id: "averageInsured", label: "Average insured object value", unit: "money", stack: false, valuation: true, value: (v) => ratio(v[M.insured], v[M.valued]) },
  { id: "added", label: "New policies", unit: "count", stack: true, value: (v) => v[M.added] },
  { id: "lapsed", label: "Lapsed policies", unit: "count", stack: true, value: (v) => v[M.lapsed] },
  { id: "claims", label: "Claims reported", unit: "count", stack: true, value: (v) => v[M.claims], claimsOnly: true },
  { id: "claimed", label: "Claims cost", unit: "money", stack: true, value: (v) => v[M.claimed], claimsOnly: true },
  { id: "frequency", label: "Claim frequency", unit: "freq", stack: false, value: (v) => ratio(v[M.claims], v[M.exposure], 100), claimsOnly: true },
  { id: "severity", label: "Average claim", unit: "money", stack: false, value: (v) => ratio(v[M.claimed], v[M.claims]), claimsOnly: true },
  { id: "loss", label: "Loss ratio", unit: "pct", stack: false, value: (v) => ratio(v[M.claimed], v[M.earned], 100), claimsOnly: true },
  { id: "premium", label: "Average premium", unit: "money", stack: false, value: (v) => ratio(v[M.earned], v[M.exposure]) },
];
export const metricById = (id: string) =>
  metrics.find((m) => m.id === id) ?? metrics[0];

// ---- Scorecard -----------------------------------------------------------
type Row = {
  key: string;
  label: string;
  scope: number;
  partner: number;
  v: Vec;
  costs: number;
  change: number | null;
};
// Change in claim frequency: last three months against the twelve before.
function change(months: Month[], get: (m: Month) => Vec) {
  if (months.length < 6) return null;
  const recent = period(months.slice(-3), get),
    before = period(months.slice(-15, -3), get);
  const a = ratio(recent[M.claims], recent[M.exposure]),
    b = ratio(before[M.claims], before[M.exposure]);
  return a !== null && b && before[M.claims] >= 5 ? 100 * (a / b - 1) : null;
}
export function scorecard(all: Month[], from: number) {
  const months = all.slice(from);
  const rows: Row[] = world.lines.map((label, l) => ({
    key: "l" + l,
    label,
    scope: l,
    partner: -1,
    v: period(months, (m) => lineTotal(m, l)),
    costs: months.reduce((s, m) => s + costs(m, l), 0),
    change: change(all, (m) => lineTotal(m, l)),
  }));
  world.partners.forEach((p, i) => {
    const lines = p.rival ? world.lines.map((_, line) => line) : [p.line];
    for (const line of lines) {
      const v = period(months, (m) => partnerVec(m, i, line));
      if (!v[M.exposure] && !v[M.active]) continue;
      rows.push({
        key: p.rival ? "p" + i + "-" + line : "p" + i,
        label: p.name + " — " + (p.rival ? world.lines[line] : p.product),
        scope: line,
        partner: i,
        v,
        costs: months.reduce((s, m) => s + partnerCosts(m, i, line), 0),
        change: null,
      });
    }
  });
  const shown = rows.filter((r) => r.v[M.exposure] > 0 || r.v[M.active] > 0);
  const sum: Row = {
    key: "total",
    label: "Total portfolio",
    scope: ALL,
    partner: -1,
    v: period(months, (m) => total(m, ALL)),
    costs: months.reduce((s, m) => s + m.c, 0),
    change: change(all, (m) => total(m, ALL)),
  };
  return { rows: shown, total: sum };
}

// Object type × peril matrix for one line over a period.
export function matrix(months: Month[], line: number) {
  return segments[line].map((label, s) => {
    const all = period(months, (m) => kVec(m, line, [s], range(PERILS)));
    const cells = perils[line].map((_, p) =>
      period(months, (m) => kVec(m, line, [s], [p])),
    );
    return { label, all, cells };
  });
}

// ---- Investigations ------------------------------------------------------
// The player points at an area; analysts test it against the pricing basis.
export type Focus = {
  line: number;
  segment: number;
  peril: number;
  area: number;
  channel: number;
  age: number;
  // Source book: 0 is your own book, 1 + i is partner i.
  partner?: number;
  multi?: Filters;
};
export const blank = (line = ALL): Focus => ({
  line,
  segment: -1,
  peril: -1,
  area: -1,
  channel: -1,
  age: -1,
  partner: -1,
});
// Store a single selection directly on the study.
const focusFields = { product: "line", province: "area", channel: "channel", age: "age", partner: "partner" } as const;
export function focusFilters(f: Focus): Filters {
  const filters = { ...f.multi };
  for (const d of filterDims) {
    const value = f[focusFields[d]] ?? -1;
    if (value >= 0) filters[d] = [value];
  }
  return filters;
}
export function filteredFocus(filters: Filters): Focus {
  const f = blank();
  for (const d of filterDims) {
    const values = filters[d];
    if (values?.length === 1) f[focusFields[d]] = values[0];
    else if (values?.length) (f.multi ??= {})[d] = [...values].sort((a,b) => a-b);
  }
  return f;
}
export function jointFocus(f: Focus) {
  return !!f.multi || [f.area, f.channel, f.age, f.partner ?? -1].filter(n => n >= 0).length > 1;
}
const demographic = (f: Focus) =>
  f.area >= 0
    ? 0 + f.area
    : f.channel >= 0
      ? 4 + f.channel
      : f.age >= 0
        ? 7 + f.age
        : (f.partner ?? -1) >= 0
          ? OWN + f.partner!
          : -1;
export function focusVec(month: Month, f: Focus): Vec {
  if (jointFocus(f) || (month.groups !== undefined && demographic(f) >= 0)) {
    const filters = focusFilters(f);
    if (!needsGroups(filters)) return filters.product!.reduce((v, l) => plus(v, lineTotal(month, l)), zero());
    const v = zero();
    if (month.groups === undefined) return v;
    visitGroups(month.groups, (key, row) => {
      if (matches(filters, unpackKey(key)))
        for (let i = 0; i < METRICS; i++) v[i] += row[i];
    });
    return v;
  }
  const lines = f.line >= 0 ? [f.line] : range(LINES);
  const cell = demographic(f);
  return lines.reduce((v, l) => {
    if (f.segment >= 0 || f.peril >= 0)
      return plus(
        v,
        kVec(
          month,
          l,
          f.segment >= 0 ? [f.segment] : range(SEGMENTS),
          f.peril >= 0 ? [f.peril] : range(PERILS),
        ),
      );
    return plus(v, cell >= 0 ? cellSum(month, l, cell, cell + 1) : lineTotal(month, l));
  }, zero());
}
export function focusLabel(f: Focus) {
  if (f.multi) {
    const filters = focusFilters(f);
    return filterDims.flatMap(d => {
      const values = filters[d];
      if (!values?.length) return d === "product" ? ["All products"] : [];
      const names = buckets(ALL, d);
      return [values.map(i => names[i].label).join(" / ")];
    }).join(" › ");
  }
  const parts = [f.line >= 0 ? world.lines[f.line] : "All products"];
  if (f.area >= 0) parts.push(world.cities[f.area].name);
  if (f.channel >= 0) parts.push(world.channels[f.channel]);
  if (f.age >= 0) parts.push("Age " + ageLabels[f.age]);
  if ((f.partner ?? -1) >= 0) parts.push(sourceLabels[f.partner!]);
  if (f.line >= 0 && f.segment >= 0) parts.push(segments[f.line][f.segment]);
  if (f.line >= 0 && f.peril >= 0) parts.push(perils[f.line][f.peril]);
  return parts.join(" › ");
}
export const sameFocus = (a: Focus, b: Focus) =>
  filterDims.every(d => String(a.multi?.[d] ?? []) === String(b.multi?.[d] ?? [])) &&
  (Object.keys(blank()) as (keyof Focus)[]).every(
    (k) => (a[k] ?? -1) === (b[k] ?? -1),
  );

export type StudyMetric = "frequency" | "severity" | "loss";
export const studyMetrics: { id: StudyMetric; label: string; question: string }[] = [
  { id: "frequency", label: "Claim frequency", question: "Find out why claim frequency is so high" },
  { id: "severity", label: "Average claim", question: "Find out why the average claim is so high" },
  { id: "loss", label: "Loss ratio", question: "Find out why the loss ratio is so high" },
];
// Claim sizes are lognormal (sigma 1) with inflated fraud invoices: a coefficient of variation near 2.
const CV = 2;
export type Test = {
  metric: StudyMetric;
  value: number;
  expected: number;
  ratio: number;
  z: number;
  significant: boolean;
};
// Observed against the pricing basis; significant when material and unlikely to be chance.
export function test(v: Vec, metric: StudyMetric): Test | null {
  const n = v[M.claims],
    ne = v[M.expClaims];
  if (ne <= 0 || v[M.exposure] <= 0) return null;
  if (metric === "frequency") {
    const r = n / ne,
      z = (n - ne) / Math.sqrt(ne);
    return {
      metric,
      value: (100 * n) / v[M.exposure],
      expected: (100 * ne) / v[M.exposure],
      ratio: r,
      z,
      significant: r >= 1.25 && z >= 2 && n >= 8,
    };
  }
  if (metric === "severity") {
    if (n < 5 || v[M.expCost] <= 0) return null;
    const value = v[M.claimed] / n,
      expected = v[M.expCost] / ne,
      r = value / expected,
      z = ((r - 1) * Math.sqrt(n)) / CV;
    return { metric, value, expected, ratio: r, z, significant: r >= 1.25 && z >= 2 && n >= 8 };
  }
  if (v[M.earned] <= 0 || v[M.expCost] <= 0) return null;
  const r = v[M.claimed] / v[M.expCost],
    z = (r - 1) / Math.sqrt((1 + CV * CV) / Math.max(1, ne));
  return {
    metric,
    value: (100 * v[M.claimed]) / v[M.earned],
    expected: (100 * v[M.expCost]) / v[M.earned],
    ratio: r,
    z,
    significant: r >= 1.2 && z >= 2 && n >= 8,
  };
}
function excess(v: Vec, metric: StudyMetric) {
  if (metric === "frequency") return v[M.claims] - v[M.expClaims];
  if (metric === "severity")
    return v[M.expClaims] > 0
      ? v[M.claimed] - (v[M.claims] * v[M.expCost]) / v[M.expClaims]
      : 0;
  return v[M.claimed] - v[M.expCost];
}

export type Finding = {
  kind: "intro" | "cause" | "deeper" | "event" | "noise" | "spread" | "partner" | "selection";
  text: string;
  ratio: number | null;
  next?: Focus;
  dim?: Dim;
  measures: string[];
};
export type Study = {
  id: number;
  focus: Focus;
  metric: StudyMetric;
  from: number;
  to: number;
  day: number;
  due: number;
  done: boolean;
  intro?: boolean;
  // A specific policy question backed by a completed finding.
  topic?: string;
  result?: Finding;
  handled?: boolean;
};
export const studyLength = (p: Params, skill: number) =>
  Math.ceil((p.studyDays * 3) / Math.max(1, skill));
export const runningStudies = (g: Game) => g.studies.filter((s) => !s.done);

const pctText = (n: number) => Math.round(100 * n) + "%";
const metricWord = (m: StudyMetric) =>
  m === "frequency" ? "claim frequency" : m === "severity" ? "average claim" : "loss ratio";

export function causeMeasures(line: number, segment: number, peril: number, metric: StudyMetric, rank = true) {
  const fits = (f: number, s: number) =>
    metric === "frequency" ? f < 1 : metric === "severity" ? s < 1 : f < 1 || s < 1;
  const options = lineMeasures(line).filter((m) => {
    if (m.project) return false;
    if (m.exclude) return segment >= 0 && metric !== "severity" && covers(m, line, segment);
    // Line-wide terms (proof of purchase, waiting period) answer a broad excess only.
    if (!m.peril) return segment < 0 && peril < 0 && fits(m.freq, m.sev);
    if (peril < 0 || m.peril !== perils[line][peril]) return false;
    if (segment >= 0 && !covers(m, line, segment)) return false;
    return fits(m.freq, m.sev);
  });
  if (!rank) return options;
  return options.sort((a, b) => {
    // Prefer prevention to declining a whole group. When the signal is
    // specific, investigate the strongest lever for that metric first.
    const priority = (m: Measure) => m.exclude ? 2 :
      metric === "frequency" ? m.freq : metric === "severity" ? m.sev : 0;
    return priority(a) - priority(b);
  });
}

export const needsMart = (m: Measure) => !!m.segments.length || m.kind === "Device";
export const sameStudy = (a: Pick<Study, "focus" | "metric" | "from" | "to">, b: Study) =>
  a.metric === b.metric && a.from === b.from && a.to === b.to && sameFocus(a.focus, b.focus);

// Use the same published comparison as the regional pricing table.
function regionalCause(g: Game, area: number, line: number) {
  const rep = republic(g.seed),
    t = yearOf(g.day),
    ids = rep.sites.filter(s => s.area === area).map(s => s.id),
    pub = published(g.period),
    shift = observedFactor(rep, ids, line, pub - 3, pub - 1) / basisOf(rep, ids, line);
  if (shift >= 1.12) {
    return (
      "Over the last three published years, " + world.lines[line].toLowerCase() +
      " risk in this province was " + Math.round((shift - 1) * 100) +
      "% above its historical average. Review your regional prices."
    );
  }
  const incident = g.active.find(e => e.incident &&
    (e.kind === "epidemic" || e.area === area) && hazardLines(e.kind).includes(line));
  if (incident) return incident.incident + ". Review the affected claims before changing rates.";
  const recent = g.active.some((e) => !e.incident && e.area === area && e.kind !== "conflict") ||
    rep.hazards.some((h) => h.area === area && h.t >= HISTORY && h.t <= t && h.t >= t - 1);
  return recent
    ? "A storm, flood or theft wave struck the province. It passes; no policy change needed."
    : "A regional event such as a storm or theft wave. It passes; no policy change needed.";
}
// Search only inside the chosen population. A large book can account for
// most excess simply through its size, so also compare its expected share.
function diagnoseSelection(months: Month[], s: Pick<Study, "focus" | "metric">, head: Test, segmentsReady: boolean): Finding {
  const filters = focusFilters(s.focus);
  const view = months.map(m => filteredMonth(m, filters)).filter((m): m is Month => !!m);
  let best: Finding | undefined, strongest = 0;
  for (const dim of filterDims) {
    if (!segmentsReady && dim !== "product" && dim !== "province") continue;
    if (dim !== "product" && months.some(m => m.groups === undefined)) continue;
    if (filters[dim]?.length === 1) continue;
    const series = view.map(m => vectors(m, ALL, dim));
    const parts = buckets(ALL, dim).map((_, i) =>
      series.reduce((sum, row) => plus(sum, row[i]), zero()));
    const weights = parts.map(v => s.metric === "frequency" ? v[M.expClaims]
      : s.metric === "severity" ? v[M.claims] : v[M.expCost]);
    const totalWeight = weights.reduce((sum, n) => sum + n, 0);
    const amounts = parts.map(v => Math.max(0, excess(v, s.metric)));
    const totalAmount = amounts.reduce((sum, n) => sum + n, 0);
    if (!totalAmount || !totalWeight) continue;
    parts.forEach((v, i) => {
      const share = amounts[i] / totalAmount, weight = weights[i] / totalWeight;
      if (share < 0.4 || share < 1.4 * weight || share - weight <= strongest ||
          !test(v, s.metric)?.significant) return;
      strongest = share - weight;
      const next = filteredFocus({ ...filters, [dim]: [i] });
      best = {
        kind: "deeper", ratio: head.ratio, measures: [], next, dim,
        text: buckets(ALL, dim)[i].label + " accounts for " + pctText(share) +
          " of the positive excess in this selection against " + pctText(weight) +
          " of " + (s.metric === "frequency" ? "expected claims." :
            s.metric === "severity" ? "reported claims." : "expected cost."),
      };
    });
  }
  if (!best && (s.focus.partner ?? -1) > 0) {
    const own = period(months, m => focusVec(m, { ...s.focus, partner: 0 }));
    const baseline = test(own, s.metric);
    if (own[M.claims] >= 8 && baseline && !baseline.significant)
      return {
        kind: "partner", ratio: head.ratio, measures: [],
        text: sourceLabels[s.focus.partner!] + " runs at " + head.ratio.toFixed(2) +
          "× the pricing basis. The same selection in your own book runs at " +
          baseline.ratio.toFixed(2) + "×. Review the partner’s selection and claims handling.",
      };
  }
  return best ?? {
    kind: "selection", ratio: head.ratio, measures: [],
    text: "Within this selection, " + metricWord(s.metric) + " is " + head.ratio.toFixed(2) +
      "× the pricing basis. No narrower group stands out. Review individual products separately for object and peril evidence.",
  };
}

export function diagnose(g: Game, s: Study, segmentsReady: boolean, martReady: boolean): Finding {
  const months = timeline(g).filter((m) => m.m >= s.from && m.m <= s.to);
  return diagnoseMonths(g, months, s, segmentsReady, martReady);
}

// Scan can check the same evidence with the months already on screen.
export function diagnoseMonths(
  g: Game,
  months: Month[],
  s: Pick<Study, "focus" | "metric" | "from" | "to">,
  segmentsReady: boolean,
  martReady: boolean,
): Finding {
  const F = s.focus,
    metric = s.metric,
    word = metricWord(metric);
  const head = test(period(months, (m) => focusVec(m, F)), metric);
  if (!head?.significant)
    return {
      kind: "noise",
      ratio: head?.ratio ?? null,
      measures: [],
      text:
        "With the full data in, " + word + " for " + focusLabel(F) +
        " is within normal variation of the pricing basis. Nothing structural to fix.",
    };
  if (jointFocus(F) || ((F.line < 0 || F.area < 0) && demographic(F) >= 0 && months.every(m => m.groups !== undefined)))
    return diagnoseSelection(months, s, head, segmentsReady);
  const vec = (f: Focus) => period(months, (m) => focusVec(m, f));
  const share = (parts: Vec[]) => {
    const ex = parts.map((v) => Math.max(0, excess(v, metric)));
    const sum = ex.reduce((a, b) => a + b, 0),
      top = ex.indexOf(Math.max(...ex));
    return { top, share: sum > 0 ? ex[top] / sum : 0 };
  };
  function contribution(subject: string, part: number) {
    const what = metric === "frequency" ? "claims above the expected count."
      : metric === "severity" ? "extra costs from larger claims." : "claim costs above expectations.";
    return subject + " accounts for " + pctText(part) + " of " + what;
  }
  // Whole portfolio: point at the product that carries the excess.
  if (F.line < 0) {
    const parts = range(LINES).map((l) => vec({ ...F, line: l }));
    const { top, share: part } = share(parts);
    if (part >= 0.4 && test(parts[top], metric)?.significant)
      return {
        kind: "deeper",
        ratio: head.ratio,
        measures: [],
        next: blank(top),
        dim: "object",
        text: contribution(world.lines[top], part),
      };
    return {
      kind: "spread",
      ratio: head.ratio,
      measures: [],
      text:
        "The excess " + word + " is spread over several products. Analysts cannot pin it on one line; review prices across the portfolio.",
    };
  }
  const line = F.line,
    cell = demographic(F);
  const segs = F.segment >= 0 ? [F.segment] : range(SEGMENTS),
    ks = F.peril >= 0 ? [F.peril] : range(PERILS);
  const grid = segs.flatMap((sg) => ks.map((k) => ({ sg, k, v: vec({ ...blank(line), segment: sg, peril: k }) })));
  const lead = share(grid.map((c) => c.v)),
    driver = grid[lead.top];
  const driverTest = test(driver.v, metric);
  const name = segments[line][driver.sg] + " " + perils[line][driver.k].toLowerCase();
  if (F.area >= 0 && months.every(m => m.groups !== undefined)) {
    // The cube has no province × peril intersection. Point back to a
    // separately supported product-wide lead, never attribute it to the area.
    const peril = { ...blank(line), peril: driver.k };
    if (persistentDriver() && test(vec(peril), metric)?.significant)
      return deeper(line, peril, "peril", lead.share,
        "The same product also shows a persistent excess across the country.");
    return diagnoseSelection(months, s, head, segmentsReady);
  }
  // A partner's book that runs hot while your own book does not points at the partner:
  // its selection or claims handling, which no policy term on your product fixes.
  if ((F.partner ?? -1) > 0) {
    const ownBook = test(vec({ ...blank(line), partner: 0 }), metric),
      name = sourceLabels[F.partner!];
    if (!ownBook?.significant)
      return {
        kind: "partner",
        ratio: head.ratio,
        measures: [],
        text:
          name + "'s book carries the excess: " + word + " runs at " + head.ratio.toFixed(1) +
          "× the pricing basis while your own " + world.lines[line].toLowerCase() +
          " book is within range. The cause is the partner's selection or claims handling. Review its services or end the agreement.",
      };
  }
  // A province, channel, age group or source book is never the root cause on its own.
  if (cell >= 0) {
    if (driverTest?.significant && lead.share >= 0.35)
      return {
        kind: "deeper",
        ratio: head.ratio,
        measures: [],
        next: { ...blank(line), segment: driver.sg },
        dim: "peril",
        text:
          focusLabel(F).split(" › ").slice(1).join(" ") +
          " is not the driver: the excess sits in " + name +
          " claims across the country. Look at " + segments[line][driver.sg] + ".",
      };
    if (F.area >= 0)
      return {
        kind: "event",
        ratio: head.ratio,
        measures: [],
        text:
          "Claims cluster in " + world.cities[F.area].name + " across object types. " +
          regionalCause(g, F.area, line),
      };
  }
  // A single storm can dominate a province. Only follow the underlying risk
  // when the same object/peril is significant in both halves of the study.
  // Re-running the same short study cannot manufacture independent evidence.
  function persistentDriver() {
    const closed = months.filter(m => !m.live);
    if (closed.length < 4 || lead.share < 0.3 || !driverTest?.significant) return false;
    const middle = Math.floor(closed.length / 2);
    const focus = { ...blank(line), segment: driver.sg, peril: driver.k };
    return [closed.slice(0, middle), closed.slice(middle)].every(part =>
      test(period(part, m => focusVec(m, focus)), metric)?.significant);
  }
  if (cell < 0) {
    const areas = range(4).map((a) => vec({ ...blank(line), area: a })),
      where = share(areas),
      exposure = areas.reduce((n, v) => n + v[M.exposure], 0),
      weight = exposure ? areas[where.top][M.exposure] / exposure : 1;
    if (where.share >= 0.6 && where.share >= 1.8 * weight && !persistentDriver())
      return {
        kind: "event",
        ratio: head.ratio,
        measures: [],
        text:
          pctText(where.share) + " of the excess comes from " + world.cities[where.top].name +
          ", which holds " + pctText(weight) + " of the " + world.lines[line].toLowerCase() +
          " book. " + regionalCause(g, where.top, line),
      };
  }
  const cause = (segment: number, peril: number): Finding => {
    const available = causeMeasures(line, segment, peril, metric);
    const options = available.filter(m => martReady || !needsMart(m));
    if (available.length && !options.length)
      return {
        kind: "deeper", ratio: head.ratio, measures: [],
        text: "Repeat this study after unlocking the claims data mart to investigate targeted measures.",
      };
    // Repeating the same observation cannot farm discoveries. After confirmation,
    // the player chooses a different policy question from the completed report.
    const previous = g.studies.find(old => old.done && !old.topic && old.result?.kind === "cause" && sameStudy(s, old));
    const choice = previous ? undefined : options.find(m =>
      !g.unlocked.includes(m.id) && !g.studies.some(t => !t.done && t.topic === m.id));
    return {
      kind: "cause",
      ratio: head.ratio,
      measures: choice ? [choice.id] : [],
      text: !available.length
        ? "No policy measure targets this; adjust the price instead."
        : choice
          ? "Compare the new measure’s benefits and costs before adding it to your terms."
          : "This risk is already known. Review your options before funding more research.",
    };
  };
  // Before the data mart, follow perils without revealing individual object types.
  if (!martReady && cell < 0) {
    if (F.peril >= 0) return cause(-1, F.peril);
    const parts = range(PERILS).map(peril => vec({ ...blank(line), peril }));
    const top = share(parts);
    if (top.share >= 0.3 && test(parts[top.top], metric)?.significant)
      return deeper(line, { ...blank(line), peril: top.top }, "peril", top.share);
    return cause(-1, -1);
  }
  if (!driverTest?.significant || lead.share < 0.3)
    return cause(F.segment, F.peril);
  if (F.segment === driver.sg && F.peril === driver.k) return cause(driver.sg, driver.k);
  if (F.peril === driver.k && F.segment < 0) {
    const within = share(range(SEGMENTS).map((sg) => vec({ ...blank(line), segment: sg, peril: driver.k })));
    if (within.share < 0.55) return cause(-1, driver.k);
    return deeper(line, { ...F, segment: driver.sg }, "object", within.share);
  }
  if (F.segment === driver.sg && F.peril < 0) {
    const within = share(range(PERILS).map((k) => vec({ ...blank(line), segment: driver.sg, peril: k })));
    if (within.share < 0.55 && metric !== "severity") return cause(driver.sg, -1);
    return deeper(line, { ...F, peril: driver.k }, "peril", within.share);
  }
  // Neither chosen yet: suggest the more concentrated dimension.
  const bySeg = share(range(SEGMENTS).map((sg) => vec({ ...blank(line), segment: sg }))),
    byPeril = share(range(PERILS).map((k) => vec({ ...blank(line), peril: k })));
  return bySeg.share >= byPeril.share
    ? deeper(line, { ...blank(line), segment: bySeg.top }, "object", bySeg.share)
    : deeper(line, { ...blank(line), peril: byPeril.top }, "peril", byPeril.share);

  function deeper(l: number, next: Focus, dim: Dim, part: number, explanation?: string): Finding {
    const subject = dim === "object" ? segments[l][next.segment] : perils[l][next.peril];
    // A significant peril can support one general precaution on the way to
    // a more specific diagnosis. Reserve the last option for confirmation.
    const options = next.peril < 0 || explanation ? [] :
      causeMeasures(l, next.segment, next.peril, metric, false)
        .filter(m => !m.exclude && (martReady || !needsMart(m)));
    const first = options.length > 1 ? options.find(m => !needsMart(m)) : undefined;
    return {
      kind: "deeper",
      ratio: head!.ratio,
      measures: first && !g.unlocked.includes(first.id) &&
        !g.studies.some(t => !t.done && t.topic === first.id) ? [first.id] : [],
      next,
      dim,
      text: explanation ?? contribution(subject, part),
    };
  }
}

// Line-level alerts from the last six months: a starting point, never the answer.
export function alerts(g: Game, all = timeline(g)) {
  const recent = all.slice(-6),
    out: (Test & { line: number })[] = [];
  for (let line = 0; line < LINES; line++) {
    const v = period(recent, (m) => lineTotal(m, line));
    for (const { id } of studyMetrics) {
      const t = test(v, id);
      if (t?.significant) out.push({ ...t, line });
    }
  }
  return out.sort((a, b) => b.ratio - a.ratio);
}
export const openAlerts = (g: Game, all = timeline(g)) =>
  alerts(g, all).filter(
    (a) =>
      !g.studies.some(
        (s) =>
          !s.intro && s.focus.line === a.line &&
          s.metric === a.metric &&
          g.day - s.day < 180,
      ),
  );

// Object types and perils running above the pricing basis, strongest signal first.
// Looser than a study: it points at a rise before the product figures show it.
export function radar(g: Game, all = timeline(g)) {
  const recent = all.slice(-6),
    out: (Test & { focus: Focus })[] = [];
  for (let line = 0; line < LINES; line++)
    segments[line].forEach((_, segment) =>
      perils[line].forEach((_, peril) => {
        const focus = { ...blank(line), segment, peril },
          v = period(recent, (m) => focusVec(m, focus)),
          t = test(v, "frequency");
        if (t && t.ratio >= 1.2 && t.z >= 1.3 && v[M.claims] >= 5) out.push({ ...t, focus });
      }),
    );
  return out.sort((a, b) => b.z - a.z).slice(0, 6);
}

// Standalone projection on the reported losses before adoption. Keep the
// adoption month out of both windows: its terms can change mid-month.
export function impact(all: Month[], m: Measure, since?: number, params?: Params) {
  const closed = all.filter(month => !month.live),
    start = since === undefined ? Infinity : monthOf(since),
    months = closed.filter(month => month.m < start).slice(-12),
    scale = months.length ? 12 / months.length : 0,
    line = m.line;
  const before = period(months, month => lineTotal(month, line));
  const earned = before[M.earned], losses = before[M.claimed];
  const expenses = months.reduce((n, month) => n + costs(month, line), 0);
  const later = months.length ? closed.filter(month => month.m > start).slice(-months.length) : [];
  const observed = (window: Month[]) => {
    const v = period(window, month => lineTotal(month, line));
    return v[M.earned] > 0 ? 100 * v[M.claimed] / v[M.earned] : null;
  };
  let saved = 0,
    cost = 0,
    premium = 0,
    policies = 0;
  const last = months.at(-1);
  const waiting = m.flag === "wait" && before[M.exposure] > 0
    ? Math.min(1, before[M.added] * (params?.waiting ?? 14) / (365 * before[M.exposure]))
    : 0;
  const reduction = m.flag === "wait" ? waiting
    : m.flag === "proof" ? 1 - (params?.proofFactor ?? m.freq)
    : m.flag === "frame" ? 1 - (params?.frameFactor ?? m.freq)
    : 1 - m.freq * m.sev;
  if (m.subset) {
    policies = last?.bikes?.[m.id]?.active ?? 0;
    for (const month of months) {
      premium += month.bikes?.[m.id]?.premium ?? 0;
      saved += month.bikes?.[m.id]?.claims ?? 0;
    }
  } else
    segments[line].forEach((_, s) => {
      if (m.segments.length && !m.segments.includes(segments[line][s])) return;
      policies += last?.l[line]?.[M.active][11 + s] ?? 0;
      for (const month of months) {
        const exposure = month.l[line]?.[M.exposure][11 + s] ?? 0;
        cost += m.cost * exposure;
        if (m.exclude) premium += month.l[line]?.[M.earned][11 + s] ?? 0;
        perils[line].forEach((name, p) => {
          if (!m.exclude && !m.flag && m.peril && name !== m.peril) return;
          const v = month.k[line]?.[1][s * PERILS + p] ?? 0;
          // Frame and proof affect all claims. Their additional fraud deterrence
          // is not a reduction in the severity of every reported claim.
          saved += m.exclude ? v : v * reduction;
        });
      }
    });
  return {
    saved: saved * scale,
    cost: cost * scale,
    premium: premium * scale,
    policies,
    net: (saved - cost - premium) * scale,
    combined: earned > 0 ? 100 * (losses + expenses) / earned : null,
    projected: earned > premium ? 100 * (losses - saved + expenses + cost) / (earned - premium) : null,
    months: months.length,
    comparison: later.length && months.length ? {
      months: later.length,
      before: observed(months.slice(-later.length)),
      after: observed(later),
    } : null,
  };
}
