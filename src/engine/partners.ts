import { partnerCostFactor, partnerOversight } from "./hr";
// Partner portfolios. Each offer is a real book of households on one product line.
// Signing buys the book: its policies join the company register with the partner's
// terms, and claims, renewals, fraud and analytics run through the normal engine.
// Partners can also bind policies (acceptance) and settle claims for you, which makes
// them an authorised agent or managing general agent; every service adds commission.
import type { Game, Person, Product, Claim } from "./model";
import {
  trackLapse,
  timeline,
  partnerVec,
  feeLine,
  type Month,
  partnerCosts,
  campaignCosts,
  period,
  monthOf,
  M,
} from "./analytics";
import { underwritingRatio } from "./performance";
import { customerReason, recordReview } from "./renewalReviews";
import { flags, type Request } from "./underwriting";

import { advanceDeal, newDeal, signDeal } from "./partnerDeals";
import { marketLevel } from "./marketCycle";
import { excluded, flagMeasure } from "./risk";
import {
  type PartnerPlan,
  fits,
  active,
  distributionReach,
  partnerIndex,
  partnerPrice,
  partnerRenewal,
  type Offer,
  salesChance,
} from "./partnerReach";
import {
  type Services,
  standardFees,
  commissionOf,
  resolve,
  roleOf,
  release,
} from "./partnerAgreements";
import { world, random, type Params } from "./core";
import { costPressure, economicHistory } from "./economy";
import { marketFrequency, quote, standard } from "./formulas";
import { sellerBook } from "./partnerOrigins";
import { rivalOptions } from "./rivals";
import { reviewSales, settleSale, type Sale } from "./rivalSales";
import { republic } from "./republic";
import { news, complain, cost } from "./posting";
import { underwrite, issue, adjustBook } from "./policies";
import { settle } from "./settlement";
export * from "./partnerReach";
export * from "./partnerAgreements";
type PartnerReview = {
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
    measures: [],
    partner: i,
    commission: commissionOf(info, services, fees),
    bind: services.accept,
    settles: services.claims,
  };
}

// Keep the calendar independent of household sampling and stable partner IDs.
function offerArrivals(seed: number, spacing: number) {
  const rng = { rng: Math.imul(seed, 0x9e3779b1) ^ 0x534c27ab || 1 };
  const first = 14 + Math.floor(random(rng) * 15);
  const days = world.partners.map((_, i) => first + Math.round(i * spacing));
  for (let i = days.length - 1; i > 0; i--) {
    const j = Math.floor(random(rng) * (i + 1));
    [days[i], days[j]] = [days[j], days[i]];
  }
  return days;
}

export function createOffers(seed: number, p: Params, agents: Person[]) {
  const rng = { rng: (seed ^ 0x2f6b1c3d) >>> 0 || 1 };
  const archive = economicHistory(republic(seed), 0);
  const arrivals = offerArrivals(seed, p.offerDays);
  return world.partners.map((_, i) =>
    createOffer(rng, seed, p, agents, i, arrivals[i], 1, archive),
  );
}

function createOffer(
  rng: { rng: number },
  seed: number,
  p: Params,
  agents: Person[],
  i: number,
  arrives: number,
  round: number,
  archive: ReturnType<typeof economicHistory>,
  sole?: number[],
) {
  const info = world.partners[i];
  const book = sellerBook(
    rng,
    seed,
    p,
    agents,
    i,
    arrives,
    partnerTerms(1, i),
    archive,
    sole?.[info.line],
  );
  // Keep the historical simulation and the original random stream for
  // distributors. Carrier books only exist once a live review selects one.
  return info.rival
    ? offer(i, 0, 0)
    : {
        ...offer(i, arrives, round),
        ...book,
        price: Math.round(book.premium * p.acquisition * info.purchase),
        state: book.members ? ("pending" as const) : ("lapsed" as const),
      };
}

function offer(i: number, arrives: number, round: number) {
  const info = world.partners[i];
  return {
    line: info.line,
    base: 0,
    count: 0,
    members: 0,
    policies: 0,
    premium: 0,
    price: 0,
    loss: 0,
    history: [] as ReturnType<typeof sellerBook>["history"],
    sale: null as Sale | null,
    arrives,
    round,
    previous: null as {
      outcome: "declined" | "lapsed" | "signed" | "ended";
      policies: number;
      streak: number;
    } | null,
    reputation: null as number | null,
    plan: "standard" as PartnerPlan,
    reviews: [] as PartnerReview[],
    previousReviews: [] as PartnerReview[],
    analysis: 0,
    estimate: 0,
    state: "lapsed" as "pending" | "signed" | "declined" | "ended" | "lapsed",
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
// The seller's track record stays in each year's nominal euros.
export function publishOffer(g: Game, i: number) {
  const o = g.offers[i];
  if (o.reputation != null || o.state !== "pending") return;
  o.reputation = g.rep;
  const trust = (g.rep - 50) / 50;
  const bonus = trust > 0;
  const tariff = 1 + (bonus ? 0.2 : 0.12) * trust;
  const cycle = marketLevel(g.p, g.seed, o.line, g.day);
  const index = partnerIndex(g, g.day);
  const factor = index * cycle * tariff;
  o.price = Math.round(o.price * index * (1 - (bonus ? 0.5 : 0.35) * trust));
  o.base *= factor;
  o.premium *= factor;
  // Some first-round books wait until year two. Refresh their risk forecast
  // with the latest completed year. General inflation affects both sides.
  const frequency =
    o.round === 1 && g.period > 0
      ? marketFrequency(g.seed, o.line, g.period) /
        marketFrequency(g.seed, o.line, 0)
      : 1;
  const severity = (1 + costPressure(g, o.line) / 100) / index;
  o.loss = (o.loss * frequency * severity) / (tariff * cycle);
}

// Recurring tenders use the same source ID for reporting. Wait for old
// policies to run off and exclude households with an outstanding application.
export function refreshOffers(g: Game) {
  if (g.day > 0 && g.day % Math.round(g.p.reprice) === 0) {
    for (const { partner, ...listing } of reviewSales(g)) {
      const previous = g.offers[partner];
      g.offers[partner] = {
        ...offer(partner, g.day, previous.round + 1),
        ...listing,
        state: "pending",
        reputation: g.rep,
      };
    }
  }
  g.offers.forEach((o, i) => {
    if (world.partners[i].rival) return;
    if (o.state === "pending" || active(g, i)) return;
    const cadence = Math.max(
      365,
      Math.round(g.p.offerDays * world.partners.length),
    );
    if (
      g.day < o.arrives + cadence ||
      (g.day - o.arrives) % cadence !== 0 ||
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
      g.seed,
      g.p,
      g.agents.filter((a) => !pending.has(a.id)),
      i,
      g.day,
      o.round + 1,
      economicHistory(republic(g.seed), g.period),
      g.rivalMarket.sole,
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
export function agreementTerms(g: Game, i: number, price = partnerPrice(g, i)) {
  const o = g.offers[i];
  const terms = partnerTerms(price.base, i, o.services, o.deal.fees);
  terms.measures = [...o.deal.measures];
  for (const flag of ["proof", "wait", "frame"] as const) {
    const m = flagMeasure(o.line, flag);
    terms[flag] = !!m && terms.measures.includes(m.id);
  }
  return terms;
}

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
  settleSale(g, i, true);
  news(g, info.name + " · Portfolio signed · " + roleOf(info, o.services));
  return true;
}
// The book moves over on the partner's terms; renewal dates stay as they were.
function transfer(g: Game, i: number) {
  const o = g.offers[i],
    info = world.partners[i],
    // Honour the quote even if the purchase window crosses an index date.
    terms = partnerTerms(o.base, i, o.services, o.deal.fees);
  if (o.sale) terms.excess = standard(g.p, o.line).excess;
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
  o.reach = distributionReach(info, members, prospects);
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
    settleSale(g, i, false);
    release(g, i);
    news(g, world.partners[i].name + " · Offer lapsed");
  });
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
  const price = partnerPrice(g, i);
  if (!ours) {
    if (random(g) < salesChance(g, a, i, price) && fits(info, a)) {
      place(g, a, agreementTerms(g, i, price), o.count, false);
    }
    return true;
  }
  const condition = g.contracts[a.id]?.screening?.condition;
  adjustBook(g, a, -1);
  if (excluded(o.deal, a)) {
    recordReview(g, a.line, a.count, "excluded");
    drop(g, a, i, a.count);
    return true;
  }
  const count = a.count;
  const { chance, neutral, trust } = partnerRenewal(g, a, i, price);
  const roll = random(g);
  const issued =
    roll < chance &&
    place(g, a, agreementTerms(g, i, price), count, true, condition);
  // The same draw at market price tells us when price changed the decision.
  const reason = () => {
    if (g.suspended > g.day) return "suspended";
    if (roll < chance && !issued) return "declined";
    if (!price.willing || (!issued && roll < neutral)) return "expensive";
    if (issued && roll >= neutral) return "price";
    return customerReason(roll, neutral, 0.5 * a.service, trust);
  };
  recordReview(g, a.line, count, reason());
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
  a.owner = rivalOptions(g, a).competitor;
  a.years = 0;
  a.count = 0;
}

// Households outside every partner book can be sold a policy by an active partner.
function prospect(g: Game, a: Person) {
  if (a.owner === 0) return false;
  for (let i = 0; i < g.offers.length; i++) {
    const o = g.offers[i],
      info = world.partners[i];
    if (!o.reach || !active(g, i) || !fits(info, a)) continue;
    const price = partnerPrice(g, i);
    if (random(g) >= salesChance(g, a, i, price)) continue;
    a.agency = i + 1;
    place(g, a, agreementTerms(g, i, price), o.count, false);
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
  return world.partners.map((_, i) => bookResult(months, i));
}

export function partnerLines(g: Game, year = g.period + 1) {
  const months = timeline(g).filter((m) => Math.floor(m.m / 12) === year - 1);
  return world.partners.flatMap((p, i) => {
    const lines = p.rival ? world.lines.map((_, line) => line) : [p.line];
    return lines.map((line) => ({ ...bookResult(months, i, line), line }));
  });
}

function bookResult(months: Month[], i: number, line?: number) {
  const v = period(months, (m) => partnerVec(m, i, line)),
    commission = months.reduce(
      (s, m) => s + (line === undefined || feeLine(m, i) === line ? m.f[i] : 0),
      0,
    ),
    costs = months.reduce((s, m) => s + partnerCosts(m, i, line), 0);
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
      (s, m) =>
        s +
        campaignCosts(m, {
          partner: [i + 1],
          ...(line === undefined ? {} : { product: [line] }),
        }),
      0,
    ),
    costs,
    result: v[M.earned] - v[M.claimed] - costs,
    loss: underwritingRatio(v[M.earned], v[M.claimed]),
    combined: underwritingRatio(v[M.earned], v[M.claimed], costs),
    frequency: v[M.exposure] ? (100 * v[M.claims]) / v[M.exposure] : null,
    severity: v[M.claims] ? v[M.claimed] / v[M.claims] : null,
  };
}
