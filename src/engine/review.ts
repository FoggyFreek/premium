import type { Game } from "./model";
import { annualSalary } from "./markets";
import { overhead } from "./growth";
import { access, marketAccess, officePreview, totalRent } from "./offices";
import { opportunity } from "./underwriting";
import { claimsWork } from "./stp";
import { expectedLegalUnits, legalCapacity, legalFee, legalWork } from "./legal";
import { ALL, M, timeline, vectors } from "./analytics";
import { partnerCostFactor, trainingRate } from "./hr";
import { upkeep } from "./systems";

import { measureById } from "./risk";
import { capital, required } from "./state";
import {
  employeeCapacity,
  projectById,
  ictTeam,
  isSprint,
  bonus,
} from "./systemStatus";
import { world } from "./core";
import { type Services, resolve, commissionOf } from "./partnerAgreements";
import { collectionFee } from "./formulas";

// Compare annual contribution with the cost of running today's company.
// Keep one-off decisions, claims, devices and commissions out of this total.
export function operatingBudget(g: Game) {
  const payroll = g.teams.reduce(
    (total, team, i) => total + team.count * (annualSalary(g, i) + trainingRate(g, i)),
    0,
  );
  const rent = totalRent(g);
  const other = rent + upkeep(g) + overhead(g);
  return { payroll, other, total: payroll + other };
}

function headroom(g: Game, cashCost: number, extraRequired = 0) {
  return (
    capital(g) - cashCost - ((required(g) + extraRequired) * g.p.solvency) / 100
  );
}

// Only new local direct quotes scale with reach. Keep the existing book,
// partner channels and historical results outside the marginal estimate.
export function branchOutlook(g: Game, area: number) {
  const plan = officePreview(g, area);
  if (!plan) return;
  const gain = access[plan.level] / marketAccess(g, area) - 1;
  let policies = 0,
    premium = 0,
    contribution = 0,
    intake = 0;
  g.products.forEach((product, line) => {
    if (!product || product.partner !== undefined) return;
    const f = opportunity(g, line, product, area);
    policies += f.expectedPolicies * gain;
    // Same annual exposure basis as adjustBook and claimsWork. Liability
    // files use a quarter of a handler's time before separate legal review.
    intake +=
      f.expectedPolicies * gain * g.p["freq" + line] * (line === 7 ? 0.25 : 1);
    premium += f.expectedPremium * gain;
    contribution += f.contribution * gain;
  });
  const net = contribution - plan.extraRent;
  const work = claimsWork(g, intake).load;
  const handlers = g.teams[1].count;
  const output = employeeCapacity(g, 1);
  const load = handlers ? work / (handlers * output) : null;
  const target = Math.min(0.8, g.p.load);
  const needed = Math.ceil(work / (output * target));
  return {
    policies,
    premium,
    net,
    payback: net > 0 ? plan.price / net : null,
    load,
    target,
    extraHandlers: Math.max(0, needed - handlers),
  };
}

export function provinceResults(g: Game) {
  const months = timeline(g).filter(m => Math.floor(m.m / 12) === g.period);
  const rows = world.cities.map(() => ({policies: 0, earned: 0, reported: 0}));
  for (const month of months) {
    vectors(month, ALL, "province").forEach((data, area) => {
      rows[area].policies = data[M.active];
      rows[area].earned += data[M.earned];
      rows[area].reported += data[M.claimed];
    });
  }
  // The new ledger starts before the first monthly snapshot of a new year.
  if (!months.length) for (const id of g.book) {
    const a = g.agents[id];
    rows[a.area].policies += a.count;
  }
  return rows;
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
  const units = expectedLegalUnits(o.policies * g.p.freq7);
  return {
    legal:
      o.line === 7 && o.state === "pending"
        ? {
            units,
            external: units * legalFee,
            spare: g.rules.legal
              ? Math.max(0, legalCapacity(g) - legalWork(g))
              : 0,
            delegation: partnerCostFactor(g) * o.premium * o.deal.fees.claims,
          }
        : undefined,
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
      (annualSalary(g, ictTeam) + trainingRate(g, ictTeam)) *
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
      total + (t.count * annualSalary(g, i) * gain) / (1 + bonus(g, key) + gain)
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
