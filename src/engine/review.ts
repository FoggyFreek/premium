import { world, collectionFee, capital, required, type Game } from "./model";
import { salary } from "./markets";
import { overhead } from "./growth";
import { partnerCostFactor, trainingRate } from "./hr";
import {
  bonus,
  ictTeam,
  isSprint,
  projectById,
  upkeep,
} from "./systems";
import { commissionOf, resolve, type Services } from "./partners";

import { measureById } from "./risk";

// Compare annual contribution with the cost of running today's company.
// Keep one-off decisions, claims, devices and commissions out of this total.
export function operatingBudget(g: Game) {
  const payroll = g.teams.reduce(
    (total, team, i) => total + team.count * (salary(g.p, i) + trainingRate(g, i)),
    0,
  );
  const rent = g.office < 0 ? 0 : g.p["office" + g.office] * g.p.rent;
  const other = rent + upkeep(g) + overhead(g);
  return { payroll, other, total: payroll + other };
}

function headroom(g: Game, cashCost: number, extraRequired = 0) {
  return (
    capital(g) - cashCost - ((required(g) + extraRequired) * g.p.solvency) / 100
  );
}

export function acquisitionPreview(g: Game, id: number, wanted: Services) {
  const o = g.offers[id],
    info = world.partners[id];
  const services = o.deal.response === "accepted" ? o.services : resolve(info, wanted);
  let arrears = 0;
  if (o.state === "pending") {
    for (const a of g.agents)
      if (a.agency === id + 1 && a.owner !== 0)
        arrears += collectionFee(a, o.count);
  }
  const reserve =
    o.premium * g.p.reserveRate * (g.rules.reserve ? g.p.reserveShare : 1);
  return {
    reserve,
    arrears,
    margin: headroom(g, o.price + arrears, reserve),
    concentration:
      (g.lines[o.line].annual + o.premium) / Math.max(1, g.annual + o.premium),
    claims: services.claims ? 0 : (o.policies * g.p["freq" + o.line]) / 12,
    commission:
      partnerCostFactor(g) *
      o.premium *
      commissionOf(info, services, o.deal.fees),
  };
}

export function developmentPreview(g: Game, ids: string[]) {
  const price = ids.reduce((n, id) => n + projectById(id)!.cost, 0);
  const payroll =
    (g.teams[ictTeam].count *
      (salary(g.p, ictTeam) + trainingRate(g, ictTeam)) *
      7) /
    365;
  const upkeep =
    ids.reduce(
      (n, id) => n + (isSprint(id) ? 0 : (projectById(id)?.cost ?? 0)),
      0,
    ) * g.p.maintenance;
  // Value only direct efficiency gains at today's staffing and pay. This is
  // capacity freed at constant workload, not an automatic reduction in costs.
  const capacityValue = g.teams.reduce((total, t, i) => {
    const key = "team" + i;
    const gain = ids.reduce(
      (n, id) => n + (projectById(id)?.effects[key] ?? 0),
      0,
    );
    return (
      total + (t.count * salary(g.p, i) * gain) / (1 + bonus(g, key) + gain)
    );
  }, 0);
  return {
    payroll,
    price,
    upkeep,
    capacityValue,
    margin: headroom(g, price),
  };
}

// Contract-year view. Late settlements follow the originating treaty. Credit
// affects required capital, while premiums and cash receipts affect assets.
export function treatyReview(g: Game, year: number) {
  const t = g.reinsurance.years[year];
  const premium =
    (t.xlPremium + t.stopPremium) *
    Math.max(0, Math.min(1, (g.day - year * 365) / 365));
  const recovered = t.paid.xl + t.paid.stop;
  const credit = Math.max(0, t.incurred.xl + t.incurred.stop - recovered);
  return {
    premium,
    recovered,
    credit,
    marginChange: recovered - premium + (credit * g.p.solvency) / 100,
  };
}

export function preventionReview(g: Game, line: number) {
  const history = g.impact.history.slice(0, 4);
  const groups = new Map<string, number>();
  for (const q of history) {
    for (const [ids, amount] of Object.entries(q.byMeasure)) {
      if (measureById.get(ids.split(",")[0])?.line !== line) continue;
      groups.set(ids, (groups.get(ids) ?? 0) + amount);
    }
  }
  return { quarters: history.length, groups };
}
