import { brokerCostFactor, supportCapacity, workPerPolicy } from "./hr";
import { bikeTheft, stolenValue } from "./bikes";
import {
  applicationFlags,
  applicationRisk,
  claimFrequencyFactor,
  claimValueFactor,
  staffCheckFee,
  fraudMultiplier,
  unpaidRate,
} from "./applicationRisk";
import { expectedLoss, protectionShare, selectTerms } from "./coverage";
import { documentCost, intakeCost, serviceCost } from "./processing";
import { customerEffect, shoppingChance } from "./prevention";
import { customerReason } from "./renewalReviews";
import { rivalOptions } from "./rivals";
import { caseModifier } from "./interviewImpact";
import { awarenessForecast } from "./awareness";
import { catalogueSize, specialist } from "./growth";
import { economicYear, costPressure } from "./economy";
import type { Game, Person, Product } from "./model";
import { administration, legalReach } from "./legal";
import { deviceCost, excluded, objectRisk, perils, demandFactor } from "./risk";
import { type Params, random, world, clamp } from "./core";
import {
  employeeCapacity,
  bonus as research,
  fraudFactors,
} from "./systemStatus";
import {
  extraPrice,
  protection,
  householdFactor,
  marketDemand,
  comparePrice,
  baseDemand,
  marketFrequency,
  baseFrequency,
  quote,
  collectionFee,
} from "./formulas";
import { skill, claimDetection } from "./state";
import { active as activePartner, directReach } from "./partnerReach";

export type Request = {
  id: number;
  agent: number;
  day: number;
  count: number;
  premium: number;
  terms: Product;
  claims: number;
  verified: boolean;
  condition?: boolean;
  automated?: boolean;
  reviewDay?: number;
  reason: string;
  renewal: boolean;
  decision: "Pending" | "Accepted" | "Declined" | "Expired";
};
export const desk = () => ({
  serial: 0,
  checks: undefined as { week: number; used: number } | undefined,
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
// Additional customers per winning sample, scaled from a reference reach of seven.
// Niche channels can be concentrated more than mass-market distribution.
// These are balance parameters in world.lines order, independent of price,
// current losses and seed. Never exceed the population represented by a row.
const focusedReach = [7, 42, 49, 42, 56, 11, 13, 32];

// Analysts can target more prospects as they discover new risks. Four lines
// balance the variety of customers against the team's attention per line.
// Each active distributor takes half a line's share of that attention.
function researchFocus(g: Game, size: number) {
  if (
    size <= 2 ||
    size >= world.lines.length ||
    !g.teams[3].count ||
    !g.insights
  )
    return 0;
  const strength = 0.4 + 0.2 * Math.min(3, g.insights);
  const breadth = Math.min(size, world.lines.length - size);
  let partners = 0;
  for (let i = 0; i < g.offers.length; i++) if (activePartner(g, i)) partners++;
  return (strength * breadth) / (4 + partners / 2);
}

export function newBusinessSize(g: Game, line: number) {
  const p = g.p,
    base = batchSize(p);
  const size = catalogueSize(g, line);
  const focus = size === 1 ? 1 : size === 2 ? 0.5 : size === 3 ? 0.2 : 0;
  // Use the stronger channel. Research never stacks with specialisation.
  const distribution = Math.max(focus, researchFocus(g, size));
  const extra = Math.round(
    ((base * focusedReach[line]) / 7) * distribution * (p.specialistReach ?? 0),
  );
  const group = base + extra;
  const advice = line === 7 ? Math.round(group * legalReach(g)) : 0;
  return Math.min(
    Math.max(1, Math.floor(p.population / p.samples)),
    group + advice,
  );
}

export const reviewDays = 7;
export const manualThreshold = 5000;
export const reviewStart = (q: Request) => q.reviewDay ?? q.day;
export const canReview = (g: Game, q: Request) =>
  (q.reviewDay === undefined || !autoConditions(g)) && reviewStart(q) <= g.day;
export const readyRequests = (g: Game) =>
  g.desk.pending.filter((q) => canReview(g, q));
export const reviewBatch = (day: number) =>
  Math.ceil(day / reviewDays) * reviewDays;
export const autoConditions = (g: Game) =>
  g.teams[0].count > 0 && !g.rules.skipConditions;
export const weeklyChecks = (g: Game) =>
  Math.round(40 * g.teams[0].count * employeeCapacity(g, 0));
export function checksLeft(g: Game) {
  const checks = g.desk.checks;
  return Math.max(
    0,
    weeklyChecks(g) - (checks?.week === reviewBatch(g.day) ? checks.used : 0),
  );
}
export const filters = [
  ["fraudRecord", "Confirmed fraud"],
  ["arrears", "Missed payments"],
  ["repeated", "Repeat claims"],
  ["valuable", "High object value"],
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
export const flags = applicationFlags;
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
    if (!closed && g.day - reviewStart(q) < reviewDays) return true;
    q.reason = closed ? "Product retired" : "Offer timed out";
    record(g, q, "Expired");
    return false;
  });
}

// Gameplay assumptions in world.lines order. Elasticity scales the global price
// response, and switch scales the premium gap tolerated before switching.
const buying = [
  { propensity: 0.405, elasticity: 0.9, switch: 1.05 }, // car
  { propensity: 0.39, elasticity: 0.96, switch: 0.95 }, // motorbike
  { propensity: 0.39, elasticity: 0.94, switch: 0.9 }, // bike
  { propensity: 0.37, elasticity: 1.24, switch: 0.8 }, // travel
  { propensity: 0.395, elasticity: 0.96, switch: 1.1 }, // caravan
  { propensity: 0.41, elasticity: 0.92, switch: 1.2 }, // buildings
  { propensity: 0.405, elasticity: 0.98, switch: 1.0 }, // contents
  { propensity: 0.415, elasticity: 0.84, switch: 1.3 }, // liability
];

export function competition(g: Game, line: number) {
  const v = g.rivals[0][line],
    h = g.rivals[1][line];
  return {
    average: (v + h) / 2,
    sensitivity: economicYear(g.seed, g.period).sensitivity,
    tolerance: 1 + g.p.switch * buying[line].switch,
  };
}

// Renewals precede the daily workforce update. Use today's staff and systems
// so hiring and dismissals affect both the preview and the next renewal.
function servicePenalty(g: Game) {
  const demand = administration(g).service * workPerPolicy;
  if (demand <= 0) return 0;
  const capacity = g.teams[4].count * employeeCapacity(g, 4);
  // Small gaps cost few renewals, with at most four points lost at an empty desk.
  const shortfall = clamp(1 - capacity / demand);
  return 0.04 * clamp(g.policies / supportCapacity) * shortfall ** 2;
}

// Prepare the price-independent terms once per customer for the whole curve.
export function buyer(
  g: Game,
  a: Person,
  x: Product,
  market: ReturnType<typeof competition>,
  rep = g.rep,
  service = a.service,
) {
  const { p, rules: r } = g,
    l = a.line,
    ours = a.owner === 0;
  x = selectTerms(p, x, a);
  const extras = extraPrice(x);
  const adjust =
    (r.loyal && a.years >= 2 ? 1 + p.surcharge : 1) *
    (r.bias && a.age > 55 ? p.biasPrice : 1);
  const value =
    (x.modules
      ? protectionShare(p, x, a)
      : protection(p, x.cover, x.excess, p["sev" + l] * a.value)) *
    demandFactor(x, l, a.segment);
  const bonus =
    value *
    (service +
      (a.area === g.office ? p.officeBoost : 0) +
      research(g, "leads") +
      specialist(g, l) +
      (r.mislead ? p.misleading : 0));
  const selection =
    !autoConditions(g) && (a.history > 0 || a.care < 0.9)
      ? 1 - p.riskSelection * skill(g, 0)
      : 1;
  const loyalty =
    value * (p.retention + Math.min(p.loyaltyCap, p.loyalty * a.years));
  const renewal = ours ? caseModifier(g, "renewal", l) : 0;
  const options = rivalOptions(g, a);
  const current = options.incumbent;
  const incumbent =
    options.best * market.tolerance < current ? options.best : current;
  // Fewer alternatives help only if we still offer suitable terms. Keep
  // willingness tied to the published index even when no rival quotes.
  const appeal = ours
    ? 1
    : 1 + 0.1 * options.closed + (x.proof ? 0 : 0.06 * options.proof);
  const factor = householdFactor(x, a) * adjust;
  // Keep the baseline take-up of an established insurer.
  const propensity = buying[l].propensity + 0.07;
  // Current buying conditions affect new business in both the editor and
  // live quoting. Existing customers already have cover to renew.
  const demand = ours ? 1 : a.local.demand * marketDemand(g, a);
  function probability(price: number, renewalChange = 0) {
    const offered = (price + extras) * factor;
    // Apply the price penalty to the final probability so loyalty and service
    // can't keep an uncompetitive quote alive.
    const { perceived, willing } = comparePrice(
      p,
      offered,
      market.average,
      rep,
    );
    if (!willing) return 0;
    const relative = Math.pow(
      perceived / market.average,
      a.sensitivity * buying[l].elasticity * market.sensitivity,
    );
    const base =
      (baseDemand(p, relative, 1, value, propensity) + bonus) * appeal;
    if (ours)
      return (
        willing *
        clamp(
          clamp(
            base * selection +
              loyalty -
              (perceived > options.best * market.tolerance ? p.renewalLoss : 0),
          ) +
            renewal +
            renewalChange,
        )
      );
    const switching =
      perceived * market.tolerance > incumbent && incumbent > 0 ? 0.67 : 1;
    return willing * clamp(clamp(base * demand) * selection * switching);
  }
  const serviceLoss = ours ? servicePenalty(g) : 0;
  const lift = customerEffect(
    g,
    a,
    g.contracts[a.id]?.partner ?? -1,
    ours ? "retention" : "acquisition",
  );
  // Only extra shoppers respond to the sponsor's reputation. Previews weight
  // them by their share of uninsured people seeking a quote. Live sales know
  // which group the existing shopping draw selected.
  const shopping = a.owner < 0 && rep !== 50 ? shoppingChance(g, a) : 0;
  const campaignShare =
    shopping > p.populationGrowth ? 1 - p.populationGrowth / shopping : 0;
  const reputation = clamp((rep - 50) / 50, -1, 1);
  const renewalTrust = ours ? 0.06 * reputation : 0;
  return {
    options,
    adjust,
    terms: x,
    review(roll: number, chance: number) {
      const offered = (x.base + extras) * factor;
      const { perceived, willing } = comparePrice(
        p,
        offered,
        market.average,
        rep,
      );
      if (!willing) return "expensive";
      const penalty =
        perceived > options.best * market.tolerance ? p.renewalLoss : 0;
      return customerReason(
        roll,
        chance,
        service * value - serviceLoss,
        (offered - perceived) / market.average + renewal + renewalTrust,
        {
          value,
          loyalty,
          propensity,
          priceEdge:
            (1 - offered / market.average) * a.sensitivity -
            penalty -
            (1 - willing),
        },
      );
    },
    probability(price: number, change = 0, campaignShopper?: boolean) {
      const chance = clamp(probability(price, change) * (1 + lift));
      // Trust matters most for undecided customers. A price that rules out
      // renewal stays impossible even at maximum reputation.
      if (ours)
        return Math.max(
          0,
          chance + 4 * renewalTrust * chance * (1 - chance) - serviceLoss,
        );
      if (!campaignShare || campaignShopper === false) return chance;
      const share = campaignShopper ? 1 : campaignShare;
      return chance + share * (0.6 * reputation) * chance * (1 - chance);
    },
  };
}

// Match opportunity's direct renewal estimate, repricing only current
// customers. Apply each case adjustment before price and probability limits.
export function renewalPreview(g: Game, line: number, changes: number[]) {
  const x = g.products[line];
  if (!x) return null;
  const market = competition(g, line);
  const totals = changes.map(() => 0);
  let policies = 0;
  for (const a of g.agents) {
    if (a.line !== line || a.owner !== 0 || !a.count || !a.owns[line]) continue;
    if (screen(a, g.rules, true).mode === 2 || excluded(x, a)) continue;
    const weight = directReach(g, a) * a.count;
    if (!weight) continue;
    const { probability } = buyer(g, a, x, market);
    policies += weight;
    changes.forEach((change, i) => {
      totals[i] += weight * probability(x.base, change);
    });
  }
  return policies ? totals.map((total) => total / policies) : null;
}

// Quote the next 90 days of anniversaries at today's rates. Change one
// factor at a time so the differences add up without double counting.
export function salesOutlook(g: Game) {
  const forecast = {
    policies: 0,
    reputation: 0,
    service: 0,
    measures: 0,
    claimRep: 0,
  };
  const withoutClaims = clamp(
    g.rep - g.impact.current.claimRep,
    g.p.reputationMin,
    g.p.reputationMax,
  );
  const markets = g.products.map((_, l) => competition(g, l));
  const plain = g.products.map((x) => x && { ...x, measures: [] });
  const start = Math.max(1, g.day);
  for (let d = start; d < start + 90; d++) {
    if (g.suspended > d) continue;
    for (let i = (d - 1) % 365; i < g.agents.length; i += 365) {
      const a = g.agents[i],
        l = a.line,
        x = g.products[l];
      if (!x || !a.owns[l] || screen(a, g.rules, a.owner === 0).mode === 2)
        continue;
      const reach =
        (a.count || newBusinessSize(g, l)) *
        directReach(g, a) *
        shoppingChance(g, a);
      if (!reach) continue;
      const take = (product: Product, rep: number, service: number) =>
        reach *
        buyer(g, a, product, markets[l], rep, service).probability(x.base);
      const baseline = take(plain[l]!, 50, 0);
      if (excluded(x, a)) {
        forecast.measures -= baseline;
        continue;
      }
      const terms = x.measures?.length ? take(x, 50, 0) : baseline;
      const brand = take(x, g.rep, 0);
      const actual = a.service ? take(x, g.rep, a.service) : brand;
      forecast.policies += actual;
      forecast.measures += terms - baseline;
      forecast.reputation += brand - terms;
      forecast.claimRep += brand - take(x, withoutClaims, 0);
      forecast.service += actual - brand;
    }
  }
  return forecast;
}
export function opportunity(
  g: Game,
  line: number,
  x: Product,
  newInArea?: number,
) {
  const ads = awarenessForecast(g, line);
  const p = g.p,
    regions = world.cities.map(() => 0),
    book = regions.slice();
  const market = competition(g, line);
  const national = marketFrequency(g.seed, line, g.period);
  const detected = claimDetection(g, line),
    { deter } = fraudFactors(g);
  const draftPrice = x.base;
  const newSize = newBusinessSize(g, line);
  const documents = documentCost(g, line);
  const uptake: Record<string, number> = {};
  const perilForecast = perils[line].map((name) => ({
    name,
    claims: 0,
    cost: 0,
  }));
  const audience: { reach: number; probability: (price: number) => number }[] =
    [];
  let quotes = 0,
    renewing = 0,
    retained = 0,
    expected = 0;
  let owners = 0,
    eligible = 0,
    loss = 0,
    premium = 0,
    directCosts = 0,
    blocked = 0,
    active = 0,
    events = 0;
  for (const a of g.agents) {
    if (newInArea !== undefined && (a.area !== newInArea || a.owner === 0))
      continue;
    if (!a.owns[line]) continue;
    owners++;
    if (a.line !== line) continue;
    book[a.area] += a.count;
    active += a.count;
    const count = (a.count || newSize) * directReach(g, a);
    regions[a.area] += count;
    eligible += count;
    if (screen(a, g.rules, !!a.count).mode === 2 || excluded(x, a)) {
      blocked += count;
      continue;
    }
    // Only a fraction of uninsured households seek quotes. Assume manual
    // referrals are accepted and keep separately priced partner books out.
    const reach = count * shoppingChance(g, a);
    if (!reach) continue;
    const { probability, adjust, terms } = buyer(g, a, x, market);
    audience.push({ reach, probability });
    quotes += reach;
    const take = reach * probability(x.base);
    if (a.owner === 0) {
      renewing += reach;
      retained += take;
    }
    if (!take) continue;
    expected += take;
    for (const m of terms.modules ?? [])
      uptake[m.id] = (uptake[m.id] ?? 0) + take;
    // Object type and risk measures; emerging trends stay hidden from the estimate.
    const risk = objectRisk(x, a);
    const waiting = x.wait
      ? Math.max(0, p.waiting - (a.owner === 0 ? g.day - a.joined : 0))
      : 0;
    // Assume capacity for eligible automatic checks across the quoting cycle.
    const screening = applicationRisk(
      a,
      a.count
        ? !!g.contracts[a.id]?.screening?.condition
        : autoConditions(g) && screen(a, g.rules, false).mode === 0,
      autoConditions(g),
    );
    const base =
      claimFrequencyFactor(screening) *
      take *
      baseFrequency(p, a, x) *
      national *
      Math.max(0, 1 - waiting / 365);
    const fraud = Math.min(
      1,
      p.fraud *
        deter *
        (g.easy >= p.easyMonths ? p.easy : 1) *
        fraudMultiplier(a, screening) *
        (x.proof ? p.proofFraud : 1) *
        (x.frame && line === 2 ? p.frameFraud : 1),
    );
    // Apply the deductible separately to each peril's loss distribution.
    risk.weights.forEach((weight, k) => {
      const effect = ads?.(a, k, waiting);
      const rate =
        base * weight * a.local.history[k] * (effect?.frequency ?? 1);
      const theft = bikeTheft(line, k);
      const severity = theft
        ? stolenValue(a, risk.sev[k] * (effect?.severity ?? 1)) * x.cover
        : claimValueFactor(screening) *
          p["sev" + line] *
          (1 + costPressure(g, line) / 100) *
          x.cover *
          a.value *
          risk.sev[k] *
          a.local.severity[k] *
          (effect?.severity ?? 1);
      events += rate;
      // Count only claims with a payout, under the same terms and fraud
      // detection assumptions as the expected cost.
      const forecast = (count: boolean) =>
        rate *
        ((1 - fraud) * expectedLoss(terms, line, k, severity, p.sigma, count) +
          fraud *
            (1 - detected) *
            expectedLoss(
              terms,
              line,
              k,
              theft ? severity : severity * p.severityFraud,
              p.sigma,
              count,
            ));
      const cost = forecast(false);
      loss += cost;
      perilForecast[k].cost += cost;
      perilForecast[k].claims += forecast(true);
    });
    const billed = take * quote(p, terms, a) * adjust;
    premium += billed;
    if (!a.count)
      directCosts +=
        take *
        (documents +
          (screening?.condition ? staffCheckFee : collectionFee(a, 1)));
    directCosts +=
      billed * unpaidRate(screening) +
      (a.channel ? billed * p.commission * brokerCostFactor(g) : 0) +
      take * deviceCost(terms, line, a.segment);
  }
  directCosts += expected * serviceCost(g, line) + events * intakeCost(g, line);
  const shares = active ? book : regions;
  const peak = Math.max(...shares);
  return {
    total: Math.round((owners * p.population) / g.agents.length),
    newSize,
    reachable: Math.round(eligible),
    excluded: Math.round(blocked),
    active,
    region: shares.indexOf(peak),
    share: peak / (active || eligible || 1),
    shares: shares.map((n) => n / (active || eligible || 1)),
    lossRatio: premium > 0 ? (100 * loss) / premium : null,
    awareness: !!ads,
    expectedQuotes: quotes,
    expectedPolicies: expected,
    expectedPremium: premium,
    expectedLoss: loss,
    perilForecast,
    expectedDirectCosts: directCosts,
    contribution: premium - loss - directCosts,
    uptake: Object.fromEntries(
      Object.entries(uptake).map(([id, n]) => [id, n / expected]),
    ),
    renewalRate: renewing ? retained / renewing : null,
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
