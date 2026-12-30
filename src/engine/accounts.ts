import { marketShare } from "../config/challenges";
import { accrue } from "./analytics";
import { publishStatistics } from "./calendar";
import { reportIncidents } from "./claims";
import { world } from "./core";
import { overhead } from "./growth";
import { brokerFees, partnerCostFactor } from "./hr";
import type { Game, Report } from "./model";
import { totalRent } from "./offices";
import { lineLedger, rolloverLines, type LineYear } from "./performance";
import { cost, news } from "./posting";
import { servicePolicies } from "./processing";
import { reviewSolvency } from "./regulation";
import {
  capital,
  combined,
  incurred,
  ledger,
  ratio,
  required,
  unearnedPremium,
} from "./state";
import { upkeep } from "./systems";
import type { Payroll } from "./workforce";

export function createAccounts() {
  return {
    lines: lineLedger(),
    lineHistory: [] as LineYear[],
    y: ledger(),
    last: ledger(),
    reports: [] as Report[],
    totalProfit: 0,
    buffered: true,
  };
}

export function accruePortfolio(g: Game) {
  servicePolicies(g);
  for (const key in g.moduleRows) {
    const row = g.moduleRows[key];
    row.days += row.active;
    row.expected += row.rate / 365;
    row.earned += row.annual / 365;
  }
  for (const l of g.lines) {
    l.earned += l.annual / 365;
    l.policyDays += l.active;
  }
  g.partnerFees.forEach(
    (fee, i) =>
      (g.lines[world.partners[i].line].commission +=
        (fee * partnerCostFactor(g)) / 365),
  );
  accrue(g);
}

export function postOperatingCosts(g: Game, payroll: Payroll) {
  const { wages, items, partnerFactor, brokerFactor } = payroll;
  const general = overhead(g);
  const rent = totalRent(g);
  const maintenance = upkeep(g);
  const running = general + rent + wages + maintenance;
  const { devices, partners, unpaid = 0 } = g.feeSplit;
  const brokers = brokerFees(g) * brokerFactor;
  g.impact.current.devices += devices / 365;
  const dailyCost =
    (running + devices + unpaid + partners * partnerFactor + brokers) / 365;
  cost(g, dailyCost, {
    ...items,
    overhead: general / 365,
    rent: rent / 365,
    upkeep: maintenance / 365,
    devices: devices / 365,
    partners: (partners * partnerFactor) / 365,
    unpaid: unpaid / 365,
    brokers: brokers / 365,
  });
}

export function report(g: Game): Report {
  const y = g.y;
  return {
    year: g.period + 1,
    premium: y.premium,
    claims: incurred(y),
    paid: y.claims,
    costs: y.costs,
    investments: y.investments,
    profit: y.premium - incurred(y) - y.costs + y.investments,
    combined: combined(y),
    cash: g.cash,
    solvency: ratio(g),
    reputation: g.rep,
    share: marketShare(g.policies, g.p.population),
    fraud: (100 * y.frauds) / (y.claimCount || 1),
    step: g.step,
    complaints: g.complaints,
    capital: capital(g),
    unearned: unearnedPremium(g),
    ending: g.ending,
  };
}

function endYear(g: Game) {
  const y = report(g),
    p = g.p;
  g.totalProfit += y.profit;
  g.streak = y.profit > 0 ? g.streak + 1 : 0;
  if (!g.ending && y.year >= p.years) {
    g.ending =
      g.rep >= p.trustedRep &&
      g.ethics >= p.trustedEthics &&
      g.streak >= p.streak
        ? "The trusted giant"
        : g.ethics < p.trustedEthics && g.totalProfit > 0 && capital(g) > p.cash
          ? "The ruthless empire"
          : "The quiet survivor";
  }
  y.ending = g.ending;
  g.reports.push(y);
  g.lineHistory.push({
    year: y.year,
    lines: g.lines,
    costs: g.y.costs,
    items: g.y.items,
    premium: g.y.premium,
  });
  g.lines = rolloverLines(g.lines);
  g.period++;
  publishStatistics(g);
  for (const a of g.agents) a.priorDays = a.priorEarned = 0;
  g.last = g.y;
  g.y = ledger();
  news(g, "Annual report published · Year " + y.year);
  if (
    !g.ending &&
    g.reinsurance.years[g.period - 1] &&
    !g.reinsurance.next.xl &&
    !g.reinsurance.next.stop
  )
    news(g, "Reinsurance expired · Review cover before advancing");
}

// A failed company reports the partial year but keeps its open ledger.
// A full year always rolls over, even on the last day of the campaign.
export function closeAccounts(g: Game, dayOfYear: number) {
  const { p } = g;
  if (g.cash < required(g) * p.buffer) g.buffered = false;
  if (!g.ending) reviewSolvency(g);
  // An early failure leaves no later ticks to recognise outstanding losses.
  if (g.ending) reportIncidents(g, true);
  if (dayOfYear === 364) endYear(g);
  else if (g.ending) g.reports.push(report(g));
}
