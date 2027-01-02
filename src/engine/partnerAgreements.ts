// Services, fees and the end of a partner agreement, shared by partners.ts and
// partnerDeals.ts.
import { world } from "./core";
import type { Game } from "./model";
import { type Partner, active } from "./partnerReach";
import { settleSale } from "./rivalSales";
import { news } from "./posting";
import { record } from "./underwriting";

export type Terms = "none" | "offered" | "required";
export type Services = { accept: boolean; claims: boolean };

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
export const commissionOf = (
  info: Partner,
  s: Services,
  fees = standardFees(info),
) =>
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
export function decline(g: Game, i: number) {
  g.offers[i].state = "declined";
  settleSale(g, i, false);
  g.offers[i].analysis = 0;
  release(g, i);
}
// Households the partner no longer holds return to the open market.
export function release(g: Game, i: number) {
  for (const a of g.agents)
    if (a.agency === i + 1 && a.owner !== 0) a.agency = 0;
}
export function terminate(g: Game, i: number): boolean {
  const o = g.offers[i];
  if (!o || !active(g, i)) return false;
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
  return true;
}
