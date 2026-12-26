// Which households a partner book fits and how likely each channel reaches them.
import { world, clamp, type Params } from "./core";
import { economicYear } from "./economy";
import { comparePrice, marketDemand } from "./formulas";
import { caseModifier } from "./interviewImpact";
import { marketLevel } from "./marketCycle";
import type { Person, Game } from "./model";
import { marketAccess } from "./offices";
import type { createOffers } from "./partners";
import { customerEffect } from "./prevention";
import { excluded, demandFactor } from "./risk";
import { market } from "./state";

export type Partner = (typeof world.partners)[number];
export type Offer = ReturnType<typeof createOffers>[number];
export const partnerPlans = {
  standard: { name: "Standard", rate: 1 },
  repair: { name: "Restore margin", rate: 1.18 },
  expand: { name: "Grow the book", rate: 0.94 },
};
export type PartnerPlan = keyof typeof partnerPlans;

export const fits = (info: Partner, a: Person) =>
  a.line === info.line &&
  a.owns[info.line] &&
  (info.area < 0 || a.area === info.area) &&
  (!info.ageMax || (a.age >= info.ageMin && a.age <= info.ageMax)) &&
  (info.segment < 0 || a.segment === info.segment);
export const active = (g: Game, i: number) =>
  g.offers[i].state === "signed" && !world.partners[i].migration;

export function distributionReach(
  info: Partner,
  members: number,
  prospects: number,
) {
  return clamp((info.growth * Math.max(1, members)) / Math.max(1, prospects));
}

export function partnerIndex(g: Game, day: number) {
  return economicYear(g.seed, Math.floor((day - 1) / 365)).index;
}

// Sellers and signed partners face the same price response. Only the live
// agreement gets the player's reputation, service and campaign adjustments.
export function partnerDemand(
  p: Params,
  base: number,
  average: number,
  sensitivity: number,
  reputation = 50,
) {
  const { perceived, willing } = comparePrice(p, base, average, reputation);
  return {
    base,
    ratio: base / average,
    perceived: perceived / average,
    willing,
    elasticity: p.elasticity * sensitivity,
  };
}

type Price = ReturnType<typeof partnerDemand>;

export function saleProbability(price: Price, a: Person, reach: number) {
  const demand = Math.pow(price.perceived, price.elasticity * a.sensitivity);
  return price.willing * clamp(reach * Math.min(1.75, demand));
}

export function renewalProbability(price: Price, a: Person, neutral: number) {
  // Loyalty softens the decline above market but never bypasses the cutoff.
  const odds = Math.pow(price.ratio, price.elasticity * a.sensitivity);
  const stay = neutral * odds;
  return (Math.sqrt(price.willing) * stay) / (1 - neutral + stay);
}

// Price the same household on the same terms. Age, location, history, value
// and deductible multiply both quotes equally, so only the bases remain.
export function partnerPrice(g: Game, i: number, plan = g.offers[i].plan) {
  const o = g.offers[i];
  const index = (day: number) =>
    partnerIndex(g, day) * marketLevel(g.p, g.seed, o.line, day);
  const tariff =
    o.base * partnerPlans[plan].rate * (index(g.day) / index(o.arrives));
  const average = market(g, o.line);
  // Even a very expensive book can compete after a review, at the cost of
  // writing the same risks for potentially much less premium.
  const base = plan === "expand" ? Math.min(tariff, average) : tariff;
  return partnerDemand(
    g.p,
    base,
    average,
    economicYear(g.seed, g.period).sensitivity,
    g.rep,
  );
}

// At parity the distributor supplies its usual flow of leads. Cheap cover
// can win more of them, but cannot create an unlimited audience.
export function salesChance(
  g: Game,
  a: Person,
  i: number,
  price = partnerPrice(g, i),
  reach = g.offers[i].reach,
) {
  const o = g.offers[i];
  if (!price.willing || excluded(o.deal, a.line, a.segment)) return 0;
  return saleProbability(
    price,
    a,
    reach *
      demandFactor(o.deal, a.line, a.segment) *
      marketDemand(g, a) *
      (1 + customerEffect(g, a, i, "acquisition")),
  );
}

export function partnerRenewal(
  g: Game,
  a: Person,
  i: number,
  price = partnerPrice(g, i),
) {
  const o = g.offers[i];
  if (g.suspended > g.day || excluded(o.deal, a.line, a.segment))
    return { chance: 0, neutral: 0, trust: 0 };
  const trust = (g.rep - 50) / 400;
  const renewal = caseModifier(g, "renewal", a.line);
  const keep = world.partners[i].retention + 0.5 * a.service + trust;
  const neutral = clamp(
    clamp(
      keep *
        demandFactor(o.deal, a.line, a.segment) *
        (1 + customerEffect(g, a, i, "retention")),
    ) + renewal,
  );
  // Existing customers already count reputation in trust. Adjust the odds
  // of staying, so discounts have less room to help an already loyal book.
  const chance = renewalProbability(price, a, neutral);
  return { chance, neutral, trust: trust + renewal };
}

// One anniversary at today's rates, before either acceptance desk screens
// the applications. Signing fixes the pool used to calibrate annual reach.
export function partnerOutlook(g: Game, i: number, plan = g.offers[i].plan) {
  const o = g.offers[i],
    info = world.partners[i];
  const pending = o.state === "pending";
  const price = partnerPrice(g, i, plan);
  const prospects: Person[] = [];
  let members = 0,
    staying = 0;
  for (const a of g.agents) {
    if (a.line !== o.line) continue;
    if (a.agency === i + 1 && (pending || a.owner === 0)) {
      members++;
      staying += partnerRenewal(g, a, i, price).chance;
    } else if (
      a.owner !== 0 &&
      (!a.agency || a.agency === i + 1) &&
      fits(info, a)
    ) {
      prospects.push(a);
    }
  }
  const reach = pending
    ? distributionReach(info, members, prospects.length)
    : o.reach;
  let applications = 0;
  for (const a of prospects) applications += salesChance(g, a, i, price, reach);
  // All groups in a continuing agreement have the same size.
  return {
    ...price,
    retention: members ? staying / members : null,
    acquisition: o.members ? applications / o.members : 0,
  };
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
