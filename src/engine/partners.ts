import { partnerCostFactor, partnerOversight } from "./hr";
import { economicYear } from "./economy";
import { marketAccess } from "./offices";
// Partner portfolios. Each offer is a real book of households on one product line.
// Signing buys the book: its policies join the company register with the partner's
// terms, and claims, renewals, fraud and analytics run through the normal engine.
// Partners can also bind policies (acceptance) and settle claims for you, which makes
// them an authorised agent or managing general agent; every service adds commission.
import {
  type Game,
  type Person,
  type Product,
  type Params,
  type Claim,
  world,
  random,
  normal,
  clamp,
  quote,
  marketFrequency,
  marketDemand,
} from "./model";
import {
  expectation,
  trackLapse,
  timeline,
  partnerVec,
  partnerCosts,
  campaignCosts,
  period,
  monthOf,
  M,
} from "./analytics";
import { underwritingRatio } from "./performance";
import { customerReason, recordReview } from "./renewalReviews";
import { flags, record, type Request } from "./underwriting";
import {
  adjustBook,
  issue,
  underwrite,
  settle,
  cost,
  news,
  complain,
} from "./actions";

import { customerEffect } from "./prevention";
import { advanceDeal, newDeal, signDeal } from "./partnerDeals";
import { tightness } from "./marketCycle";
import { demandFactor, excluded, flagMeasure } from "./risk";
import { caseModifier } from "./interviewImpact";
export type Partner = (typeof world.partners)[number];
export type Terms = "none" | "offered" | "required";
export type Services = { accept: boolean; claims: boolean };
export type Offer = ReturnType<typeof createOffers>[number];
export const partnerPlans = {
  standard: { name: "Standard", rate: 1, keep: 0, sales: 1 },
  repair: { name: "Restore margin", rate: 1.18, keep: -0.07, sales: 0.7 },
  expand: { name: "Grow the book", rate: 0.94, keep: 0.04, sales: 1.35 },
};
export type PartnerPlan = keyof typeof partnerPlans;
export type PartnerReview = {
  day: number;
  from: number;
  through: number;
  combined: number;
  loss: number;
  costs: number;
  result: number;
  grade: string;
  plan: PartnerPlan;
  decision?: PartnerPlan;
};

export const partnerInfo = (i: number) => world.partners[i];
export const serviceTerms = (info: Partner) => ({
  accept: info.accept.terms as Terms,
  claims: info.claims.terms as Terms,
});
// Required services are part of the deal; offered ones are the player's choice.
export function resolve(info: Partner, wanted?: Partial<Services>): Services {
  const t = serviceTerms(info);
  return {
    accept:
      t.accept === "required" || (t.accept === "offered" && !!wanted?.accept),
    claims:
      t.claims === "required" || (t.claims === "offered" && !!wanted?.claims),
  };
}
export const standardFees = (info: Partner) => ({
  distribution: info.commission,
  accept: info.accept.fee,
  claims: info.claims.fee,
});
export type PartnerFees = ReturnType<typeof standardFees>;
export const commissionOf = (info: Partner, s: Services, fees = standardFees(info)) =>
  fees.distribution +
  (s.accept ? fees.accept : 0) +
  (s.claims ? fees.claims : 0);
export const roleOf = (info: Partner, s: Services) =>
  info.migration
    ? "Portfolio sale"
    : s.accept && s.claims
      ? "Managing general agent"
      : s.accept || s.claims
        ? "Authorised agent"
        : "Intermediary";

export const fits = (info: Partner, a: Person) =>
  a.line === info.line &&
  a.owns[info.line] &&
  (info.area < 0 || a.area === info.area) &&
  (!info.ageMax || (a.age >= info.ageMin && a.age <= info.ageMax)) &&
  (info.segment < 0 || a.segment === info.segment);
// Careful households with a clean record score high; the partner's selection leans on it.
const quality = (a: Person) =>
  (a.care - 1) / 0.2 -
  0.6 * a.prior -
  (a.missed >= 2 ? 0.5 : 0) -
  (a.verified ? 1 : 0);

// The partner's own product, as it stands in the offer or the signed agreement.
export function partnerTerms(
  base: number,
  i: number,
  services: Services = { accept: false, claims: false },
  fees = standardFees(world.partners[i]),
): Product {
  const info = world.partners[i];
  return {
    base,
    cover: info.cover,
    excess: info.excess,
    proof: false,
    frame: false,
    wait: false,
    bundle: false,
    measures: [],
    partner: i,
    commission: commissionOf(info, services, fees),
    bind: services.accept,
    settles: services.claims,
  };
}

// Keep the calendar independent of household sampling and stable partner IDs.
function secondOffer(seed: number) {
  const rng = { rng: Math.imul(seed, 0x9e3779b1) ^ 0x534c27ab || 1 };
  return {
    day: 14 + Math.floor(random(rng) * 15),
    id: 1 + Math.floor(random(rng) * (world.partners.length - 1)),
  };
}

export function createOffers(seed: number, p: Params, agents: Person[]) {
  const rng = { rng: (seed ^ 0x2f6b1c3d) >>> 0 || 1 };
  const second = secondOffer(seed);
  const arrivals = world.partners.map((_, i) =>
    i === 0 ? 1
      : second.day + Math.round((i - 1) * p.offerDays),
  );
  [arrivals[1], arrivals[second.id]] = [arrivals[second.id], arrivals[1]];
  return world.partners.map((_, i) =>
    createOffer(
      rng,
      p,
      agents,
      i,
      arrivals[i],
      1,
      marketFrequency(seed, world.partners[i].line, 0),
    ),
  );
}

function createOffer(
  rng: { rng: number },
  p: Params,
  agents: Person[],
  i: number,
  arrives: number,
  round: number,
  national: number,
) {
  const info = world.partners[i];
  // Weighted sampling without replacement (Efraimidis–Spirakis).
  const pool = agents.filter(
    (a) => !a.agency && a.owner !== 0 && fits(info, a),
  );
  const n = Math.max(1, Math.round(info.share * pool.length));
  const members = pool
    .map((a) => ({
      a,
      k: Math.log(random(rng)) / Math.exp(1.5 * info.selection * quality(a)),
    }))
    .sort((x, y) => y.k - x.k)
    .slice(0, n)
    .map((x) => x.a);
  // Quote at a unit base first: the partner prices its book to its target loss ratio.
  const unit = partnerTerms(1, i);
  let quoted = 0,
    expCost = 0,
    expClaims = 0;
  for (const a of members) {
    a.agency = i + 1;
    a.owner = info.rival || 1 + Math.floor(random(rng) * 2);
    const e = expectation(p, a, unit, national);
    quoted += quote(p, unit, a);
    expCost += e.cost.reduce((s, v) => s + v, 0);
    expClaims += e.claims.reduce((s, v) => s + v, 0);
  }
  // Ongoing distributors leave room for commission and the insurer's expenses.
  // A wide spread makes both unusually strong and overpriced books possible.
  const loss = clamp(info.target + 0.14 * normal(rng), 0.26, 1.2),
    base = quoted && loss ? expCost / (loss * quoted) : p["rate" + info.line];
  quoted *= base;
  // Each sampled household stands for a group of the partner's customers.
  const size =
      p.partnerBook *
      info.size *
      (info.migration ? 1 : 1.75) *
      (0.85 + 0.3 * random(rng)),
    count = clamp(
      Math.round(size / Math.max(1, quoted)),
      1,
      Math.floor(p.population / p.samples),
    );
  const premium = count * quoted,
    claimsPerYear = count * expClaims;
  // A seller presents its record in a favourable light (flatter).
  const history = Array.from({ length: info.years }, (_, y) => {
    const revenue = Math.round(premium * Math.pow(0.96, info.years - 1 - y));
    const noise =
      2.2 /
      Math.sqrt(
        Math.max(4, claimsPerYear * Math.pow(0.96, info.years - 1 - y)),
      );
    return {
      year: 2025 + Math.floor((arrives - 1) / 365) - info.years + y,
      premium: revenue,
      claims: Math.round(
        revenue *
          clamp(loss * (1 - info.flatter) * (1 + noise * normal(rng)), 0.1, 2),
      ),
    };
  });
  return {
    line: info.line,
    // The partner's tariff: base premium of its product.
    base,
    count,
    members: members.length,
    policies: count * members.length,
    premium,
    loss,
    history,
    price: Math.round(premium * p.acquisition * info.purchase),
    arrives,
    round,
    previous: null as
      | {
          outcome: "declined" | "lapsed" | "signed" | "ended";
          policies: number;
          streak: number;
        }
      | null,
    reputation: null as number | null,
    plan: "standard" as PartnerPlan,
    reviews: [] as PartnerReview[],
    previousReviews: [] as PartnerReview[],
    analysis: 0,
    estimate: 0,
    state: "pending" as "pending" | "signed" | "declined" | "ended" | "lapsed",
    services: resolve(info),
    deal: newDeal(standardFees(info)),
    commission: commissionOf(info, resolve(info)),
    // Annual chance that a matching household buys through the partner.
    reach: 0,
    signed: 0,
    ended: 0,
    paid: 0,
  };
}

// Price at arrival, then hold the quote fixed for the full decision window.
// The seller's historic results remain on the old basis.
export function publishOffer(g: Game, i: number) {
  const o = g.offers[i];
  if (o.reputation != null || o.state !== "pending") return;
  o.reputation = g.rep;
  const trust = (g.rep - 50) / 50;
  const bonus = trust > 0;
  const tariff = 1 + (bonus ? 0.2 : 0.12) * trust;
  const cycle = partnerCycle(g, o.line, g.day);
  const factor = partnerIndex(g, g.day) * cycle * tariff;
  o.price = Math.round(o.price * (1 - (bonus ? 0.5 : 0.35) * trust));
  o.base *= factor;
  o.premium *= factor;
  o.loss /= tariff * cycle;
}

// Recurring tenders use the same source ID for reporting. Wait for old
// policies to run off and exclude households with an outstanding application.
export function refreshOffers(g: Game) {
  g.offers.forEach((o, i) => {
    if (o.state === "pending" || active(g, i)) return;
    const cadence = Math.max(
      365,
      Math.round(g.p.offerDays * world.partners.length),
    );
    // Only the opening pair is close together. Give LexAid the slot before
    // the second partner on subsequent rotations.
    const anchor = o.arrives === 1
      ? secondOffer(g.seed).day - Math.round(g.p.offerDays)
      : o.arrives;
    if (
      g.day < anchor + cadence ||
      (g.day - anchor) % cadence !== 0 ||
      (o.signed && g.day <= (o.ended || o.signed) + 365)
    )
      return;
    if (g.book.some((id) => g.contracts[id]?.partner === i)) return;
    const pending = new Set(g.desk.pending.map((q) => q.agent));
    const rng = {
      rng:
        (g.seed ^
          Math.imul(g.day, 0x9e3779b1) ^
          Math.imul(i + 1, 0x85ebca6b)) >>>
          0 || 1,
    };
    const next = createOffer(
      rng,
      g.p,
      g.agents.filter((a) => !pending.has(a.id)),
      i,
      g.day,
      o.round + 1,
      marketFrequency(g.seed, world.partners[i].line, g.period),
    );
    if (next.members) {
      next.previous = {
        outcome: o.state,
        policies: o.policies,
        streak: o.previous?.outcome === o.state ? o.previous.streak + 1 : 1,
      };
      next.previousReviews = [...o.previousReviews, ...o.reviews];
      g.offers[i] = next;
    }
  });
}

// Shared long-run inflation is indexed at renewal. Local shocks still matter.
function partnerIndex(g: Game, day: number) {
  return economicYear(g.seed, Math.floor((day - 1) / 365)).index;
}

// Partners sell in the same market. A book bought in a hard year earns less
// once rates soften, so its terms need another look at review time.
const partnerCycle = (g: Game, line: number, day: number) =>
  1 + (g.p.cycle ?? 0) * tightness(g.seed, line, day);

// Independent of the order in which offers are inspected or signed.
export function partnerSeverity(seed: number, i: number, day: number) {
  const year = Math.floor((day - 1) / 365);
  const rng = {
    rng:
      (Math.imul(seed, 0x27d4eb2d) ^
        Math.imul(year + 1, 0x85ebca6b) ^
        Math.imul(i + 1, 0x9e3779b1)) >>>
        0 || 1,
  };
  random(rng);
  const draw = random(rng);
  return draw < 0.2 ? 0.68 : draw > 0.8 ? 1.45 : 0.88 + 0.24 * random(rng);
}

// Live terms of a signed agreement.
export function agreementTerms(g: Game, i: number) {
  const o = g.offers[i];
  const terms = partnerTerms(
    (o.base *
      partnerPlans[o.plan].rate *
      partnerIndex(g, g.day) *
      partnerCycle(g, o.line, g.day)) /
      (partnerIndex(g, o.arrives) * partnerCycle(g, o.line, o.arrives)),
    i,
    o.services,
    o.deal.fees,
  );
  terms.measures = [...o.deal.measures];
  for (const flag of ["proof", "wait", "frame"] as const) {
    const m = flagMeasure(o.line, flag);
    terms[flag] = !!m && terms.measures.includes(m.id);
  }
  return terms;
}
export const active = (g: Game, i: number) =>
  g.offers[i].state === "signed" && !world.partners[i].migration;

export function reviewDue(o: Offer) {
  const last = o.reviews.at(-1);
  return last ? last.day + 180 : o.signed + 90;
}

export function canAdjust(g: Game, i: number) {
  const o = g.offers[i],
    last = o?.reviews.at(-1);
  return !!last && active(g, i) && !last.decision && g.day < last.day + 180;
}

export function completeReview(g: Game, i: number) {
  const o = g.offers[i];
  const through = monthOf(g.day);
  const from = Math.max(monthOf(o.signed + 1), through - 11);
  const months = timeline(g).filter((m) => m.m >= from && m.m <= through);
  const v = period(months, (m) => partnerVec(m, i));
  const costs = months.reduce((sum, m) => sum + partnerCosts(m, i), 0);
  const combined = underwritingRatio(v[M.earned], v[M.claimed], costs);
  const name = world.partners[i].name;
  if (combined === null) {
    news(g, name + " · No earned premium to review");
    return;
  }
  const grade =
    combined < 80 ? "A" : combined < 95 ? "B" : combined <= 100 ? "C" : "D";
  o.reviews.push({
    day: g.day,
    from,
    through,
    combined,
    grade,
    plan: o.plan,
    loss: (100 * v[M.claimed]) / v[M.earned],
    costs: (100 * costs) / v[M.earned],
    result: v[M.earned] - v[M.claimed] - costs,
  });
  news(
    g,
    name +
      " · Analyst grade " +
      grade +
      " · " +
      combined.toFixed(1) +
      "% combined · Terms ready to review",
  );
}

function request(
  g: Game,
  a: Person,
  terms: Product,
  count: number,
  renewal: boolean,
  reason: string,
): Request {
  return {
    id: ++g.desk.serial,
    agent: a.id,
    day: g.day,
    count,
    premium: quote(g.p, terms, a),
    terms,
    claims: a.prior + a.history,
    verified: a.verified || a.caught > 0,
    reason,
    renewal,
    decision: "Pending",
  };
}

// The partner binds on its own rules, or the request goes through your acceptance desk.
function place(
  g: Game,
  a: Person,
  terms: Product,
  count: number,
  renewal: boolean,
  condition = false,
) {
  const info = world.partners[terms.partner!];
  if (!terms.bind) {
    const q = request(g, a, terms, count, renewal, "");
    if (condition) q.condition = true;
    return underwrite(g, a, q, renewal);
  }
  if (flags(a).some(Boolean) && random(g) < info.accept.strict) return false;
  if (
    info.accept.conduct &&
    random(g) < info.accept.conduct * count * (1 - 0.5 * partnerOversight(g))
  ) {
    complain(g, "partners");
    news(g, info.name + " · Complaint about a policy it sold for you");
  }
  issue(
    g,
    request(g, a, terms, count, renewal, "Bound by " + info.name),
    g.day,
    false,
  );
  return true;
}

export function sign(g: Game, i: number, wanted?: Partial<Services>) {
  const o = g.offers[i],
    info = world.partners[i];
  if (
    o.state !== "pending" ||
    o.arrives > g.day ||
    g.day >= o.arrives + Math.round(g.p.offerValid) ||
    g.cash < o.price
  )
    return false;
  if (!info.migration && g.suspended > g.day) return false;
  if (o.price) cost(g, o.price, "acquisition");
  o.paid = o.price;
  o.state = "signed";
  if (o.deal.response !== "accepted") o.services = resolve(info, wanted);
  o.commission = commissionOf(info, o.services, o.deal.fees);
  o.signed = g.day;
  signDeal(o);
  o.analysis = 0;
  transfer(g, i);
  news(g, info.name + " · Portfolio signed · " + roleOf(info, o.services));
  return true;
}
// The book moves over on the partner's terms; renewal dates stay as they were.
export function transfer(g: Game, i: number) {
  const o = g.offers[i],
    info = world.partners[i],
    // Honour the quote even if the purchase window crosses an index date.
    terms = partnerTerms(o.base, i, o.services, o.deal.fees);
  let members = 0,
    prospects = 0;
  for (const a of g.agents) {
    if (a.agency === i + 1 && a.owner !== 0) {
      members++;
      // Signed between days: cover starts with the next day, like desk acceptances.
      issue(
        g,
        request(g, a, terms, o.count, false, "Portfolio transfer"),
        g.day + 1,
        false,
      );
    } else if (!a.agency && a.owner !== 0 && fits(info, a)) prospects++;
  }
  o.reach = info.growth
    ? clamp((info.growth * Math.max(1, members)) / Math.max(1, prospects), 0, 1)
    : 0;
}
export function decline(g: Game, i: number) {
  g.offers[i].state = "declined";
  g.offers[i].analysis = 0;
  release(g, i);
}
// Households the partner no longer holds return to the open market.
function release(g: Game, i: number) {
  for (const a of g.agents)
    if (a.agency === i + 1 && a.owner !== 0) a.agency = 0;
}
// Unanswered offers lapse; the partner takes its book elsewhere.
export function lapseOffers(g: Game) {
  g.offers.forEach((o, i) => {
    if (active(g, i)) return advanceDeal(g, i);
    if (
      o.state !== "pending" ||
      g.day !== o.arrives + Math.round(g.p.offerValid)
    )
      return;
    o.state = "lapsed";
    o.analysis = 0;
    release(g, i);
    news(g, world.partners[i].name + " · Offer lapsed");
  });
}
export function terminate(g: Game, i: number) {
  const o = g.offers[i];
  if (!o || !active(g, i)) return;
  o.analysis = 0;
  g.desk.pending = g.desk.pending.filter((q) => {
    if (q.terms.partner !== i) return true;
    q.reason = "Partnership ended";
    record(g, q, "Expired");
    return false;
  });
  o.state = "ended";
  o.deal.renewal = null;
  o.ended = g.day;
  release(g, i);
  news(
    g,
    world.partners[i].name + " · Agreement ended · Policies leave at renewal",
  );
}

export function partnerRenewal(g: Game, a: Person, i: number) {
  const o = g.offers[i], info = world.partners[i];
  const keep =
    g.suspended > g.day
      ? 0
      : info.retention +
        partnerPlans[o.plan].keep +
        0.5 * a.service +
        (g.rep - 50) / 400;
  const renewal = g.suspended > g.day ? 0 : caseModifier(g, "renewal", a.line);
  const chance =
    clamp(
      keep *
        demandFactor(o.deal, a.line, a.segment) *
        (1 + customerEffect(g, a, i, "retention")),
    ) + renewal;
  return { chance, renewal };
}

export function salesChance(g: Game, a: Person, i: number) {
  const o = g.offers[i];
  if (excluded(o.deal, a.line, a.segment)) return 0;
  return clamp(
    o.reach *
      partnerPlans[o.plan].sales *
      demandFactor(o.deal, a.line, a.segment) *
      marketDemand(g, a) *
      (1 + customerEffect(g, a, i, "acquisition")),
  );
}

// Anniversary turn for a household a partner holds or could sell to.
// Returns true when the partner handled it and the direct renewal should not run.
export function partnerTurn(g: Game, a: Person): boolean {
  if (!a.agency) return prospect(g, a);
  const i = a.agency - 1,
    o = g.offers[i],
    info = world.partners[i];
  if (o.state === "pending") return true;
  const ours = a.owner === 0;
  // Bought books move to your own product at renewal; terminated ones leave.
  if (info.migration || o.state !== "signed") {
    if (ours && o.state === "ended") {
      recordReview(g, a.line, a.count, "partnerEnded");
      leave(g, a, i);
      return true;
    }
    // The held contract still names the partner, so the direct renewal closes it correctly.
    a.agency = 0;
    return false;
  }
  if (!ours) {
    if (random(g) < salesChance(g, a, i) && fits(info, a)) {
      place(g, a, agreementTerms(g, i), o.count, false);
    }
    return true;
  }
  const condition = g.contracts[a.id]?.screening?.condition;
  adjustBook(g, a, -1);
  if (excluded(o.deal, a.line, a.segment)) {
    recordReview(g, a.line, a.count, "excluded");
    drop(g, a, i, a.count);
    return true;
  }
  const count = a.count;
  const { chance, renewal } = partnerRenewal(g, a, i);
  const roll = random(g);
  const trust = (g.rep - 50) / 400 + renewal;
  const issued =
    roll < chance && place(g, a, agreementTerms(g, i), count, true, condition);
  recordReview(
    g,
    a.line,
    count,
    g.suspended > g.day
      ? "suspended"
      : roll < chance && !issued
        ? "declined"
        : customerReason(roll, chance, 0.5 * a.service, trust),
  );
  if (!issued) drop(g, a, i, count);
  a.service *= 0.5;
  return true;
}
function leave(g: Game, a: Person, i: number) {
  adjustBook(g, a, -1);
  drop(g, a, i, a.count);
  a.agency = 0;
}
function drop(g: Game, a: Person, i: number, count: number) {
  if (a.owner !== 0) return;
  trackLapse(g, a, count, i);
  a.owner = g.rivals[0][a.line] * 0.99 < g.rivals[1][a.line] ? 1 : 2;
  a.years = 0;
  a.count = 0;
}
// Probability that this household reaches the direct channel at renewal.
// Partner acquisition is tried in order before any direct quote.
export function directReach(g: Game, a: Person) {
  if (a.agency) {
    const i = a.agency - 1,
      state = g.offers[i].state;
    if (
      state === "pending" ||
      active(g, i) ||
      (state === "ended" && a.owner === 0)
    )
      return 0;
    return a.owner === 0 ? 1 : marketAccess(g, a.area);
  }
  if (a.owner === 0) return 1;
  let reach = marketAccess(g, a.area);
  for (const [i, o] of g.offers.entries()) {
    if (o.reach && active(g, i) && fits(world.partners[i], a))
      reach *= 1 - salesChance(g, a, i);
  }
  return reach;
}

// Households outside every partner book can be sold a policy by an active partner.
function prospect(g: Game, a: Person) {
  if (a.owner === 0) return false;
  for (let i = 0; i < g.offers.length; i++) {
    const o = g.offers[i],
      info = world.partners[i];
    if (!o.reach || !active(g, i) || !fits(info, a)) continue;
    if (random(g) >= salesChance(g, a, i)) continue;
    a.agency = i + 1;
    place(g, a, agreementTerms(g, i), o.count, false);
    return true;
  }
  return false;
}

// Claims on books where the partner settles: reported now, paid when the partner is done.
export function partnerClaim(g: Game, q: Claim) {
  const info = world.partners[q.partner!];
  q.due =
    g.day + Math.max(1, Math.round(info.claims.days * (0.6 + 0.8 * random(g))));
  g.partnerQueue.push(q);
}
export function partnerSettlements(g: Game) {
  if (!g.partnerQueue.length) return;
  g.partnerQueue = g.partnerQueue.filter((q) => {
    if ((q.due ?? 0) > g.day) return true;
    settle(g, q, "Partner");
    return false;
  });
}

// Policies in force per partner and their annual commission, from the register.
export function partnerBook(g: Game, i: number) {
  let policies = 0,
    premium = 0,
    commission = 0;
  for (const id of g.book) {
    const x = g.contracts[id];
    if (x?.partner !== i) continue;
    const a = g.agents[id];
    policies += a.count;
    premium += a.count * a.premium;
    commission += a.count * a.premium * (x.commission ?? 0);
  }
  return { policies, premium, commission: commission * partnerCostFactor(g) };
}

// Results of a partner's book for a report year (1-based), or the open year.
// Reported claims and direct costs stay with their source book.
export function partnerResults(g: Game, year = g.period + 1) {
  const months = timeline(g).filter((m) => Math.floor(m.m / 12) === year - 1);
  return world.partners.map((_, i) => {
    const v = period(months, (m) => partnerVec(m, i)),
      commission = months.reduce((s, m) => s + m.f[i], 0),
      costs = months.reduce((s, m) => s + partnerCosts(m, i), 0);
    return {
      i,
      earned: v[M.earned],
      policyDays: 365 * v[M.exposure],
      active: v[M.active],
      added: v[M.added],
      lapsed: v[M.lapsed],
      claims: v[M.claims],
      claimed: v[M.claimed],
      expected: v[M.expCost],
      commission,
      prevention: months.reduce(
        (s, m) => s + campaignCosts(m, { partner: [i + 1] }),
        0,
      ),
      costs,
      result: v[M.earned] - v[M.claimed] - costs,
      loss: underwritingRatio(v[M.earned], v[M.claimed]),
      combined: underwritingRatio(v[M.earned], v[M.claimed], costs),
      frequency: v[M.exposure] ? (100 * v[M.claims]) / v[M.exposure] : null,
      severity: v[M.claims] ? v[M.claimed] / v[M.claims] : null,
    };
  });
}
