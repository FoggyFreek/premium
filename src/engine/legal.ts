import type { Game, Claim } from "./model";
import { sample } from "./assessment";
import { juristTeam, employeeCapacity, bonus } from "./systemStatus";

export const legalModes = ["Outsourced", "Hybrid", "In-house"] as const;
export type LegalMode = (typeof legalModes)[number];
export const legalFee = 500;
export const annualUnits = 220;

// Only the work retained by the insurer receives the liability discount.
export function administration(g: Game) {
  const policies = g.lines[7].active;
  return {
    service: g.policies - policies / 2,
    underwriting: Math.max(
      0,
      g.policies - g.delegated[0] - (policies - g.legal.bound) / 2,
    ),
  };
}
export function ownLiability(g: Game) {
  return Math.max(0, g.lines[7].active - g.legal.delegated) * g.p.freq7;
}
export function legalUnits(q: Claim) {
  return q.amount >= 10000
    ? 4
    : q.peril === 1
      ? 1.5
      : q.peril === 2
        ? 0.5
        : 0.25;
}
// Forecast from the published peril mix, excluding cases settled by partners.
export const expectedLegalUnits = (claims: number) =>
  claims * (0.55 * 0.25 + 0.3 * 1.5 + 0.15 * 0.5);
export function legalDemand(g: Game) {
  return expectedLegalUnits(ownLiability(g));
}
export function legalCapacity(g: Game) {
  return (
    annualUnits * g.teams[juristTeam].count * employeeCapacity(g, juristTeam)
  );
}
export function legalWork(g: Game) {
  const backlog = g.queue.reduce((s, q) => s + (q.legal?.units ?? 0), 0);
  return legalDemand(g) + (backlog * 365) / 30;
}

// A quarter of a jurist's normal year runs the advice desk at full reach.
// Refer existing files first and leave room for demand spikes.
export const adviceUnits = annualUnits / 4;
function spareAdvice(g: Game, demand?: number) {
  if (!g.rules.legal || g.rd.done.legalDesk === undefined) return 0;
  const spare =
    legalCapacity(g) * Math.min(g.p.load, 0.9) - (demand ?? legalWork(g));
  return Math.max(0, Math.min(adviceUnits, spare));
}
export function adviceWork(g: Game, demand?: number) {
  return g.products[7] ? spareAdvice(g, demand) : 0;
}
// Also used by the product editor before the first direct policy is on sale.
export function legalReach(g: Game) {
  if (g.rd.done.legalDesk === undefined) return 0;
  return (bonus(g, "legalAdvice") * spareAdvice(g)) / adviceUnits;
}
export function legalLoad(g: Game) {
  if (!g.rules.legal) return 0;
  const cases = legalWork(g);
  const demand = cases + adviceWork(g, cases);
  // Hybrid sends excess work out before it can overload the department.
  return (
    (g.rules.legal === 1
      ? Math.min(demand, legalCapacity(g) * g.p.load)
      : demand) / annualUnits
  );
}

// Facts are fixed at intake. Expertise closes the gap between the demand
// and justified compensation, never underpaying the justified share.
export function referral(
  g: Game,
  q: Claim,
  flag: boolean,
): NonNullable<Claim["legal"]> {
  const fact = sample(g, q.agent, q.id, 71);
  return {
    units: legalUnits(q),
    flag,
    share: fact < 0.1 ? 0 : fact < 0.25 ? 0.5 : 1,
  };
}
export function settlementShare(g: Game, q: Claim) {
  const file = q.legal!;
  const skill = file.route === "Internal" ? g.teams[juristTeam].skill : 3;
  if (!file.share) return 0;
  return file.share + (1 - file.share) * Math.max(0, 5 - skill) * 0.05;
}
