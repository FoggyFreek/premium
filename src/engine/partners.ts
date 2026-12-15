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
} from "./model";
import {
  expectation,
  trackLapse,
  timeline,
  partnerVec,
  partnerCosts,
  period,
  M,
} from "./analytics";
import { underwritingRatio } from "./performance";
import { flags, type Request } from "./underwriting";
import {
  adjustBook,
  issue,
  underwrite,
  settle,
  cost,
  news,
  complain,
} from "./actions";

export type Partner = (typeof world.partners)[number];
export type Terms = "none" | "offered" | "required";
export type Services = { accept: boolean; claims: boolean };
export type Offer = ReturnType<typeof createOffers>[number];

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
export const commissionOf = (info: Partner, s: Services) =>
  info.commission +
  (s.accept ? info.accept.fee : 0) +
  (s.claims ? info.claims.fee : 0);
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
    commission: commissionOf(info, services),
    bind: services.accept,
    settles: services.claims,
  };
}

export function createOffers(seed: number, p: Params, agents: Person[]) {
  const rng = { rng: (seed ^ 0x2f6b1c3d) >>> 0 || 1 };
  return world.partners.map((info, i) => {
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
      const e = expectation(p, a, unit);
      quoted += quote(p, unit, a);
      expCost += e.cost.reduce((s, v) => s + v, 0);
      expClaims += e.claims.reduce((s, v) => s + v, 0);
    }
    const loss = clamp(info.target * (1 + 0.08 * normal(rng)), 0.35, 1.2),
      base = quoted && loss ? expCost / (loss * quoted) : p["rate" + info.line];
    quoted *= base;
    // Each sampled household stands for a group of the partner's customers.
    const size = p.partnerBook * info.size * (0.85 + 0.3 * random(rng)),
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
        year: 2025 - info.years + y,
        premium: revenue,
        claims: Math.round(
          revenue *
            clamp(
              loss * (1 - info.flatter) * (1 + noise * normal(rng)),
              0.1,
              2,
            ),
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
      arrives: 1 + Math.round(i * p.offerDays),
      analysis: 0,
      estimate: 0,
      state: "pending" as
        "pending" | "signed" | "declined" | "ended" | "lapsed",
      services: resolve(info),
      commission: commissionOf(info, resolve(info)),
      // Annual chance that a matching household buys through the partner.
      reach: 0,
      signed: 0,
      ended: 0,
      paid: 0,
    };
  });
}

// Live terms of a signed agreement.
export const agreementTerms = (g: Game, i: number) =>
  partnerTerms(g.offers[i].base, i, g.offers[i].services);
export const active = (g: Game, i: number) =>
  g.offers[i].state === "signed" && !world.partners[i].migration;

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
) {
  const info = world.partners[terms.partner!];
  if (!terms.bind)
    return underwrite(g, a, request(g, a, terms, count, renewal, ""), renewal);
  if (flags(a).some(Boolean) && random(g) < info.accept.strict) return false;
  if (info.accept.conduct && random(g) < info.accept.conduct * count) {
    complain(g);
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
  if (o.state !== "pending" || o.arrives > g.day || g.cash < o.price)
    return false;
  if (!info.migration && g.suspended > g.day) return false;
  if (o.price) cost(g, o.price, "acquisition");
  o.paid = o.price;
  o.state = "signed";
  o.services = resolve(info, wanted);
  o.commission = commissionOf(info, o.services);
  o.signed = g.day;
  o.analysis = 0;
  transfer(g, i);
  news(g, info.name + " · Portfolio signed · " + roleOf(info, o.services));
  return true;
}
// The book moves over on the partner's terms; renewal dates stay as they were.
export function transfer(g: Game, i: number) {
  const o = g.offers[i],
    info = world.partners[i],
    terms = agreementTerms(g, i);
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
  if (o.state !== "signed") return;
  o.state = "ended";
  o.ended = g.day;
  release(g, i);
  news(
    g,
    world.partners[i].name + " · Agreement ended · Policies leave at renewal",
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
      leave(g, a, i);
      return true;
    }
    // The held contract still names the partner, so the direct renewal closes it correctly.
    a.agency = 0;
    return false;
  }
  if (!ours) {
    if (random(g) < o.reach && fits(info, a)) {
      place(g, a, agreementTerms(g, i), o.count, false);
    }
    return true;
  }
  adjustBook(g, a, -1);
  const keep =
    g.suspended > g.day
      ? 0
      : info.retention + 0.5 * a.service + (g.rep - 50) / 400;
  const count = a.count;
  if (!(random(g) < keep && place(g, a, agreementTerms(g, i), count, true)))
    drop(g, a, i, count);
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
    const i = a.agency - 1, state = g.offers[i].state;
    if (state === "pending" || active(g, i) || (state === "ended" && a.owner === 0)) return 0;
    return 1;
  }
  if (a.owner === 0) return 1;
  let reach = 1;
  for (const [i, o] of g.offers.entries()) {
    if (o.reach && active(g, i) && fits(world.partners[i], a))
      reach *= 1 - clamp(o.reach);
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
    if (random(g) >= o.reach) continue;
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
  return { policies, premium, commission };
}

// Results of a partner's book for a report year (1-based), or the open year.
// Claims count at their reported value; costs are its commission plus its share of the rest.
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
      costs,
      result: v[M.earned] - v[M.claimed] - costs,
      loss: underwritingRatio(v[M.earned], v[M.claimed]),
      combined: underwritingRatio(v[M.earned], v[M.claimed], costs),
      frequency: v[M.exposure] ? (100 * v[M.claims]) / v[M.exposure] : null,
      severity: v[M.claims] ? v[M.claimed] / v[M.claims] : null,
    };
  });
}
