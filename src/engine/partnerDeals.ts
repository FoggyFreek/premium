import type { Game } from "./model";
import { reviewCredit } from "./bookRisk";
import { OWN } from "./analytics";
import { partnerCostFactor } from "./hr";
import { covers, lineMeasures } from "./risk";
import { legalCapacity, legalWork } from "./legal";
import {
  type PartnerFees,
  type Services,
  resolve,
  terminate,
  decline,
  commissionOf,
} from "./partnerAgreements";
import { type Offer, active } from "./partnerReach";
import { juristTeam } from "./systemStatus";
import { world, clamp } from "./core";
import { news } from "./posting";

export const renewalDays = 30;
export const maxDiscount = 60;
export const bidLimit = 2;
export const bidFields = ["price", "distribution", "accept", "claims"] as const;
export type BidField = (typeof bidFields)[number];
export type BidCuts = Partial<Record<BidField, number>>;
const emptyYear = () => ({ earned: 0, claimed: 0, commission: 0 });
type Renewal = ReturnType<typeof emptyYear> & {
  day: number;
  reputation: number;
  loss: number | null;
  fees: PartnerFees;
  adjustment: number;
  measure: string | null;
};

export function newDeal(fees: PartnerFees) {
  return {
    happiness: 75,
    fees,
    adjustment: 0,
    unlocked: [] as string[],
    measures: [] as string[],
    year: emptyYear(),
    renewal: null as Renewal | null,
    bids: [] as BidCuts[],
    response: null as null | "accepted" | "refused" | "withdrawn" | "missed",
  };
}

export function reportedLoss(o: Offer) {
  if (o.sale) return o.sale.regionalLoss;
  const earned = o.history.reduce((sum, r) => sum + r.premium, 0);
  return earned ? o.history.reduce((sum, r) => sum + r.claims, 0) / earned : 0;
}

export const dealReputation = (o: Offer) =>
  Math.round(o.deal.renewal?.reputation ?? o.reputation ?? 50);
export function bidAmounts(o: Offer, services: Services) {
  const { renewal, fees } = o.deal;
  const ask = renewal?.fees ?? fees;
  return {
    price: renewal ? 0 : o.price,
    distribution: ask.distribution,
    accept: services.accept ? ask.accept : 0,
    claims: services.claims ? ask.claims : 0,
  };
}

// Drafts show only the financial terms. The partner responds on submission.
export function bidPreview(o: Offer, cuts: BidCuts) {
  const fees = o.deal.renewal?.fees ?? o.deal.fees;
  const reduce = (key: keyof PartnerFees) =>
    Math.round(fees[key] * (100 - (cuts[key] ?? 0)) * 100) / 10000;
  return {
    price: Math.round((o.price * (100 - (cuts.price ?? 0))) / 100),
    distribution: reduce("distribution"),
    accept: reduce("accept"),
    claims: reduce("claims"),
  };
}

// LexAid saves administration on shared files. At renewal, a staffed desk
// gives room to cut distribution, never unrelated fees or an upfront price.
export const deskDiscount = 20;
export function deskTerms(g: Game, id: number) {
  const o = g.offers[id];
  const renewal = o?.deal.renewal;
  if (!renewal || o.line !== 7 || o.services.claims)
    return { credit: 0, reason: "unavailable" } as const;
  if (
    g.rd.done.legalDesk === undefined ||
    g.rd.done.legalDesk > renewal.day - 90 ||
    !g.teams[juristTeam].hired.some((day) => day <= renewal.day - 90)
  )
    return { credit: 0, reason: "tenure" } as const;
  if (!renewal.earned || !g.legal.internal)
    return { credit: 0, reason: "experience" } as const;
  if (!g.rules.legal || legalCapacity(g) < legalWork(g))
    return { credit: 0, reason: "capacity" } as const;
  // The shared service can only replace half of the original distribution fee.
  const floor = world.partners[id].commission / 2;
  const credit = Math.max(
    0,
    Math.min(
      deskDiscount,
      Math.floor(100 * (1 - floor / renewal.fees.distribution) + 1e-8),
    ),
  );
  return { credit, reason: credit ? "ready" : "limit" } as const;
}
export const distributionCredit = (g: Game, id: number) =>
  deskTerms(g, id).credit + reviewCredit(g, id);

// Hold the current annual premium and compliance staffing constant. Never
// predict a future offer or assume that a counterbid will be accepted.
export function reviewSavings(g: Game, id: number) {
  const o = g.offers[id];
  const base = g.cube.annual[o.line][OWN + 1 + id] * partnerCostFactor(g);
  const fee = (o.deal.renewal?.fees ?? o.deal.fees).distribution;
  const saving = (distribution: number) =>
    Math.max(0, fee - bidPreview(o, { distribution }).distribution) * base;
  return { low: saving(5), high: saving(10) };
}

function respond(o: Offer, cuts: BidCuts, credit: number) {
  const { renewal, happiness } = o.deal;
  // A cut on each recurring fee costs twice the same discount on a purchase.
  const discount =
    (cuts.price ?? 0) +
    2 *
      (Math.max(0, (cuts.distribution ?? 0) - credit) +
        (cuts.accept ?? 0) +
        (cuts.claims ?? 0));
  const gap = renewal
    ? (renewal.loss ?? 0) - 0.7
    : o.estimate - reportedLoss(o);
  const evidence = clamp(Math.round(gap * 100), 0, 15);
  const reputation = dealReputation(o);
  const trust = Math.round((reputation - 50) / (reputation > 50 ? 4.5 : 5));
  const tolerance =
    reputation < 30
      ? 0
      : Math.max(0, Math.floor(happiness / 8) + trust + evidence);
  const strain = Math.max(0, discount - evidence);
  const next = Math.max(
    0,
    happiness - Math.ceil(strain / 2) - 2 * Math.max(0, discount - tolerance),
  );
  const response =
    next <= 20 ? "withdrawn" : discount <= tolerance ? "accepted" : "refused";
  return { next, response } as const;
}

export function counterPartner(
  g: Game,
  id: number,
  cuts: BidCuts,
  wanted?: Services,
): boolean {
  const o = g.offers[id];
  if (!o || !cuts || typeof cuts !== "object" || Array.isArray(cuts))
    return false;
  const d = o.deal;
  if (d.bids.length >= bidLimit || d.response === "accepted") return false;
  if (
    d.renewal
      ? !active(g, id) || g.day >= d.renewal.day + renewalDays
      : o.state !== "pending" ||
        o.arrives > g.day ||
        g.day >= o.arrives + Math.round(g.p.offerValid)
  )
    return false;
  const info = world.partners[id];
  const services = d.renewal ? o.services : resolve(info, wanted);
  const ask = bidAmounts(o, services);
  if (
    Object.entries(cuts).some(
      ([key, cut]) =>
        !Object.hasOwn(ask, key) ||
        !Number.isInteger(cut) ||
        cut < 0 ||
        cut > maxDiscount,
    )
  )
    return false;
  if (!bidFields.some((key) => cuts[key])) return false;
  const bid = bidPreview(o, cuts);
  for (const key of bidFields) {
    if (cuts[key] && (!ask[key] || bid[key] >= ask[key] || bid[key] <= 0))
      return false;
  }
  const { next, response } = respond(o, cuts, distributionCredit(g, id));
  d.bids.push({ ...cuts });
  d.happiness = next;
  d.response = response;
  const name = world.partners[id].name;
  if (response === "withdrawn") {
    if (d.renewal) terminate(g, id);
    else decline(g, id);
    news(g, name + " · Offer withdrawn after counterbid");
  } else if (response === "accepted") {
    const { price, ...fees } = bid;
    if (d.renewal) d.renewal.fees = fees;
    else {
      o.price = price;
      o.services = services;
      d.fees = fees;
      o.commission = commissionOf(info, services, fees);
    }
    news(g, name + " · Counterbid accepted · Signature required");
  } else news(g, name + " · Counterbid refused · Offer still open");
  return true;
}

export function signDeal(o: Offer) {
  o.deal.happiness = Math.min(100, o.deal.happiness + 10);
  o.deal.renewal = null;
  o.deal.response = null;
  o.deal.bids = [];
}

function applicable(id: number) {
  const { line, segment } = world.partners[id];
  return lineMeasures(line).filter(
    (m) => segment < 0 || covers(m, line, segment),
  );
}

function playerKnows(g: Game, line: number, key: string) {
  return g.unlocked.includes(key) || g.products[line]?.measures?.includes(key);
}

// Partner discoveries are automatic. The insurer can revise its own
// requirements at each anniversary, including measures it has not activated.
export function renewalOptions(g: Game, id: number) {
  const { line, deal } = g.offers[id];
  return applicable(id).filter(
    (m) =>
      m.id !== deal.renewal?.measure &&
      !deal.unlocked.includes(m.id) &&
      playerKnows(g, line, m.id),
  );
}

export function renewPartner(
  g: Game,
  id: number,
  measures?: string[],
): boolean {
  const o = g.offers[id];
  const renewal = o?.deal.renewal;
  if (
    !renewal ||
    !active(g, id) ||
    g.day >= renewal.day + renewalDays ||
    g.suspended > g.day
  )
    return false;
  const options = renewalOptions(g, id);
  if (
    measures !== undefined &&
    (!Array.isArray(measures) ||
      measures.some((key) => !options.some((m) => m.id === key)))
  )
    return false;
  const chosen = options.filter((m) =>
    (measures ?? o.deal.measures).includes(m.id),
  );
  o.deal.fees = renewal.fees;
  o.deal.adjustment = renewal.adjustment;
  o.commission = commissionOf(world.partners[id], o.services, renewal.fees);
  if (renewal.measure) o.deal.unlocked.push(renewal.measure);
  o.deal.measures = [...o.deal.unlocked, ...chosen.map((m) => m.id)];
  signDeal(o);
  news(g, world.partners[id].name + " · Agreement renewed for one year");
  return true;
}

// Called after today's reports. The next 365-day window starts tomorrow,
// even if the player takes a few weeks to sign.
export function advanceDeal(g: Game, id: number) {
  const o = g.offers[id],
    d = o.deal,
    info = world.partners[id];
  if (d.renewal && g.day >= d.renewal.day + renewalDays) {
    d.happiness = 0;
    d.response = "missed";
    terminate(g, id);
    news(g, info.name + " · Renewal missed · Partner moved its book elsewhere");
  } else if (g.day > o.signed && (g.day - o.signed) % 365 === 0) {
    const loss = d.year.earned ? d.year.claimed / d.year.earned : null;
    const adjustment = loss === null ? 0 : loss > 0.8 ? -1 : loss < 0.6 ? 1 : 0;
    // Keep negotiated concessions and replace last year's performance step.
    const distribution =
      Math.max(
        1,
        Math.round(d.fees.distribution * 10000) +
          (adjustment - d.adjustment) * 100,
      ) / 10000;
    const independent = applicable(id).filter(
      (m) =>
        !m.project &&
        !m.exclude &&
        !d.measures.includes(m.id) &&
        !playerKnows(g, o.line, m.id),
    );
    const measure =
      independent.find((m) => !m.flag && !m.segments.length) ?? independent[0];
    d.renewal = {
      ...d.year,
      day: g.day,
      reputation: g.rep,
      loss,
      fees: { ...d.fees, distribution },
      adjustment,
      measure: measure?.id ?? null,
    };
    d.year = emptyYear();
    news(g, info.name + " · Partnership renewal due");
  }
}
