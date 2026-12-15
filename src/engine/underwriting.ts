import {
  type Game,
  type Person,
  type Product,
  type Params,
  baseFrequency,
  clamp,
  skill,
  demand,
  protection,
  regionFactor,
  claimDetection,
  expectedPayout,
  quote,
  world,
  random,
} from "./model";
import { directReach } from "./partners";
import { excluded, perilProfile, demandFactor } from "./risk";

export type Request = {
  id: number;
  agent: number;
  day: number;
  count: number;
  premium: number;
  terms: Product;
  claims: number;
  verified: boolean;
  reason: string;
  renewal: boolean;
  decision: "Pending" | "Accepted" | "Declined" | "Expired";
};
export const desk = () => ({
  serial: 0,
  pending: [] as Request[],
  recent: [] as Request[],
  accepted: 0,
  declined: 0,
  expired: 0,
  biased: 0,
  discrimination: false,
});
export const batchSize = (p: Params) =>
  Math.max(
    1,
    Math.min(Math.floor(p.population / p.samples), Math.round(p.reach)),
  );
export const filters = [
  [
    "fraudRecord",
    "Confirmed fraud",
    "A verified finding here or with a previous insurer.",
  ],
  ["arrears", "Missed payments", "Two or more missed premiums on file."],
  [
    "repeated",
    "Repeat claims",
    "Two or more previous claims, including other insurers.",
  ],
  ["valuable", "High object value", "Over 120% of the typical insured value."],
] as const;

// Independent generation preserves the original market and event sequences.
export function background(seed: number, id: number, care: number) {
  const rng = { rng: (seed ^ Math.imul(id + 1, 0x9e3779b1)) >>> 0 || 1 };
  const missed = random(rng) < 0.12 ? 2 + Math.floor(random(rng) * 3) : 0;
  const prior =
    random(rng) < (care < 0.9 ? 0.48 : 0.21)
      ? 1 + Math.floor(random(rng) * 3)
      : 0;
  const verified = prior > 0 && random(rng) < 0.1;
  return { missed, prior, verified };
}
export function flags(a: Person) {
  return [
    a.verified || a.caught > 0,
    a.missed >= 2,
    a.prior + a.history >= 2,
    a.value > 1.2,
  ];
}
export function biased(r: Params) {
  return (
    r.min > 18 || r.max < 90 || world.cities.some((_, i) => r["block" + i])
  );
}
export function screen(a: Person, r: Params, renewal: boolean) {
  const bias = r["block" + a.area]
    ? "Province ban"
    : a.age < r.min || a.age > r.max
      ? "Age ban"
      : "";
  if (bias) return { mode: 2, reason: bias, bias: true };
  if (r.cancel && a.history)
    return { mode: 2, reason: "Prior claim", bias: false };
  const matches = flags(a);
  for (const mode of [2, 1]) {
    if (renewal && mode === 1) continue;
    const reasons = filters
      .filter(([key], i) => matches[i] && r[key] === mode)
      .map((x) => x[1]);
    if (reasons.length)
      return { mode, reason: reasons.join(" · "), bias: false };
  }
  return {
    mode: !renewal && r.reviewAll ? 1 : 0,
    reason: renewal ? "Renewal" : "Standard",
    bias: false,
  };
}
export function record(g: Game, q: Request, decision: Request["decision"]) {
  q.decision = decision;
  if (decision === "Accepted") g.desk.accepted += q.count;
  if (decision === "Declined") g.desk.declined += q.count;
  if (decision === "Expired") g.desk.expired += q.count;
  g.desk.recent.unshift(q);
  if (g.desk.recent.length > 40) g.desk.recent.pop();
}
export function expire(g: Game, retired?: number) {
  if (!g.desk.pending.length) return;
  g.desk.pending = g.desk.pending.filter((q) => {
    const closed =
      g.agents[q.agent].line === retired && q.terms.partner === undefined;
    if (!closed && g.day - q.day < 7) return true;
    q.reason = closed ? "Product retired" : "Offer timed out";
    record(g, q, "Expired");
    return false;
  });
}

// Gameplay assumptions in world.lines order. Elasticity scales the global price
// response, and switch scales the premium gap tolerated before switching.
const buying = [
  { propensity: 0.405, elasticity: 0.95, switch: 1.05 }, // car
  { propensity: 0.39, elasticity: 1.08, switch: 0.95 }, // motorbike
  { propensity: 0.39, elasticity: 1.16, switch: 0.9 }, // bike
  { propensity: 0.37, elasticity: 1.24, switch: 0.8 }, // travel
  { propensity: 0.395, elasticity: 1.03, switch: 1.1 }, // caravan
  { propensity: 0.41, elasticity: 0.92, switch: 1.2 }, // buildings
  { propensity: 0.405, elasticity: 1.02, switch: 1.0 }, // contents
  { propensity: 0.415, elasticity: 0.84, switch: 1.3 }, // liability
];

export function competition(g: Game, line: number) {
  const v = g.rivals[0][line],
    h = g.rivals[1][line];
  const competitor = v * 0.99 < h ? 1 : 2;
  const rival = g.rivals[competitor - 1][line];
  return {
    competitor,
    rival,
    average: (v + h) / 2,
    tolerance: 1 + g.p.switch * buying[line].switch,
  };
}

// Prepare the price-independent terms once per customer for the whole curve.
export function buyer(
  g: Game,
  a: Person,
  x: Product,
  market: ReturnType<typeof competition>,
) {
  const { p, rules: r } = g,
    l = a.line,
    ours = a.owner === 0;
  const adjust =
    (r.loyal && a.years >= 2 ? 1 + p.surcharge : 1) *
    (r.bias && a.age > 55 ? p.biasPrice : 1);
  const value =
    protection(p, x.cover, x.excess, p["sev" + l] * a.value) *
    demandFactor(x, l, a.segment);
  const bonus =
    value *
    (a.service +
      (a.area === g.office ? p.officeBoost : 0) +
      (r.mislead ? p.misleading : 0));
  const selection =
    a.history > 0 || a.care < 0.9 ? 1 - p.riskSelection * skill(g, 0) : 1;
  const loyalty =
    value * (p.retention + Math.min(p.loyaltyCap, p.loyalty * a.years));
  const current = a.owner > 0 ? g.rivals[a.owner - 1][l] : 0;
  const incumbent =
    market.rival * market.tolerance < current ? market.rival : current;
  const factor = regionFactor(x, a.area) * adjust;
  const reputation = g.rep;
  function probability(price: number) {
    const offered = price * factor;
    const relative = Math.pow(
      offered / market.average,
      a.sensitivity * buying[l].elasticity,
    );
    const base =
      demand(p, relative, 1, reputation, value, buying[l].propensity) + bonus;
    if (ours)
      return clamp(
        base * selection +
          loyalty -
          (offered > market.rival * market.tolerance ? p.renewalLoss : 0),
      );
    const switching =
      offered * market.tolerance > incumbent && incumbent > 0 ? 0.67 : 1;
    return clamp(clamp(base * a.local.demand) * selection * switching);
  }
  return { adjust, probability };
}

export function opportunity(g: Game, line: number, x: Product) {
  const p = g.p,
    regions = world.cities.map(() => 0),
    book = regions.slice();
  const market = competition(g, line);
  const detected = claimDetection(g);
  const draftPrice = x.base;
  const audience: { reach: number; probability: (price: number) => number }[] =
    [];
  let quotes = 0,
    expected = 0;
  let owners = 0,
    eligible = 0,
    loss = 0,
    premium = 0,
    blocked = 0,
    active = 0,
    events = 0;
  for (const a of g.agents) {
    if (!a.owns[line]) continue;
    owners++;
    if (a.line !== line) continue;
    book[a.area] += a.count;
    active += a.count;
    regions[a.area]++;
    eligible++;
    if (
      screen(a, g.rules, !!a.count).mode === 2 ||
      excluded(x, line, a.segment)
    ) {
      blocked++;
      continue;
    }
    // Only a fraction of uninsured households seek quotes. Assume manual
    // referrals are accepted and keep separately priced partner books out.
    const reach = directReach(g, a) * (a.owner < 0 ? p.populationGrowth : 1);
    if (!reach) continue;
    const { probability, adjust } = buyer(g, a, x, market);
    audience.push({ reach, probability });
    quotes += reach;
    const take = reach * probability(x.base);
    if (!take) continue;
    expected += take;
    // Object type and risk measures; emerging trends stay hidden from the estimate.
    const risk = perilProfile(x, line, a.segment);
    const waiting = x.wait
      ? Math.max(0, p.waiting - (a.owner === 0 ? g.day - a.joined : 0))
      : 0;
    const base = take * baseFrequency(p, a, x) * Math.max(0, 1 - waiting / 365);
    const fraud = Math.min(
      1,
      p.fraud *
        (g.easy >= p.easyMonths ? p.easy : 1) *
        (a.verified || a.caught ? 2 : 1) *
        (x.proof ? p.proofFraud : 1) *
        (x.frame && line === 2 ? p.frameFraud : 1),
    );
    // Apply the deductible separately to each peril's loss distribution.
    risk.weights.forEach((weight, k) => {
      const rate = base * weight * a.local.history[k];
      const severity =
        p["sev" + line] * x.cover * a.value * risk.sev[k] * a.local.severity[k];
      events += rate;
      loss +=
        rate *
        ((1 - fraud) * expectedPayout(severity, x.excess, p.sigma) +
          fraud *
            (1 - detected) *
            expectedPayout(severity * p.severityFraud, x.excess, p.sigma));
    });
    premium += take * quote(p, x, a) * adjust;
  }
  const shares = active ? book : regions;
  const peak = Math.max(...shares);
  return {
    total: Math.round((owners * p.population) / g.agents.length),
    reachable: eligible * batchSize(p),
    excluded: blocked * batchSize(p),
    active,
    region: shares.indexOf(peak),
    share: peak / (active || eligible || 1),
    shares: shares.map((n) => n / (active || eligible || 1)),
    lossRatio: premium > 0 ? (100 * loss) / premium : null,
    expectedQuotes: quotes * batchSize(p),
    expectedPolicies: expected * batchSize(p),
    frequency: expected ? events / expected : 0,
    demandAt(price: number) {
      if (!quotes || price <= 0) return 0;
      if (price === draftPrice) return expected / quotes;
      return (
        audience.reduce((sum, b) => sum + b.reach * b.probability(price), 0) /
        quotes
      );
    },
  };
}
