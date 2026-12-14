import {
  type Game,
  type Person,
  type Product,
  type Params,
  frequency,
  expectedPayout,
  quote,
  world,
  random,
} from "./model";
import { excluded, perilProfile } from "./risk";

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

// Baseline exposure before demand selection, events, claims review or operating costs.
export function opportunity(g: Game, line: number, x: Product) {
  const p = g.p,
    regions = world.cities.map(() => 0),
    book = regions.slice();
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
    if (screen(a, g.rules, !!a.count).mode === 2 || excluded(x, line, a.segment)) {
      blocked++;
      continue;
    }
    // Object type and risk measures; emerging trends stay hidden from the estimate.
    const risk = perilProfile(x, line, a.segment),
      weight = risk.weights.reduce((s, w) => s + w, 0),
      mix = risk.weights.reduce((s, w, k) => s + w * risk.sev[k], 0) / weight;
    const rate =
      frequency(p, a, x) *
      weight *
      (x.wait ? Math.max(0, 365 - p.waiting) / 365 : 1);
    events += rate;
    const severity = p["sev" + line] * x.cover * a.value * mix;
    const fraud = Math.min(
      1,
      p.fraud *
        (a.verified || a.caught ? 2 : 1) *
        (x.proof ? p.proofFraud : 1) *
        (x.frame && line === 2 ? p.frameFraud : 1),
    );
    loss +=
      rate *
      ((1 - fraud) * expectedPayout(severity, x.excess, p.sigma) +
        fraud * expectedPayout(severity * p.severityFraud, x.excess, p.sigma));
    premium += quote(p, x, a);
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
    frequency: events / Math.max(1, eligible - blocked),
  };
}
