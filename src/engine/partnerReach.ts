// Which households a partner book fits and how likely each channel reaches them.
import { world, clamp } from "./core";
import { marketDemand } from "./formulas";
import type { Person, Game } from "./model";
import { marketAccess } from "./offices";
import type { createOffers } from "./partners";
import { customerEffect } from "./prevention";
import { excluded, demandFactor } from "./risk";

export type Partner = (typeof world.partners)[number];
export type Offer = ReturnType<typeof createOffers>[number];
export const partnerPlans = {
  standard: { name: "Standard", rate: 1, keep: 0, sales: 1 },
  repair: { name: "Restore margin", rate: 1.18, keep: -0.07, sales: 0.7 },
  expand: { name: "Grow the book", rate: 0.94, keep: 0.04, sales: 1.35 },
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
