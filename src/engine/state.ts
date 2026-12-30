// Read-only questions about a game: capital, limits, reserves, skill and mood.
import balance from "../../balance.json";
import { clamp } from "./core";
import { solvency, detection } from "./formulas";
import { caseModifier } from "./interviewImpact";
import type { Game, Claim } from "./model";
import { splitCosts, underwritingRatio } from "./performance";
import { operationsPaused, fraudDown, fraudLevel } from "./systemStatus";

export const ledger = () => ({
  premium: 0,
  claims: 0,
  reserveChange: 0,
  costs: 0,
  investments: 0,
  claimCount: 0,
  frauds: 0,
  // Cost categories (see engine/statement.ts); sums to costs.
  items: {} as Record<string, number>,
});
export function openInterview(g: Pick<Game, "interviews">) {
  const c = g.interviews?.[0];
  return c && !c.result ? c : undefined;
}
export function interviewDue(g: Game) {
  const c = openInterview(g);
  return !!c && !c.refusal && !g.ending && !operationsPaused(g);
}
export function inHouseReserve(g: Pick<Game, "interviews" | "queue">) {
  const c = openInterview(g);
  const remaining = (q: Claim) => q.amount - (q.released ?? 0);
  const pending = c
    ? remaining(c.claim) +
      (c.assessment?.linked ?? []).reduce((n, q) => n + remaining(q), 0)
    : 0;
  return g.queue.reduce((sum, q) => sum + q.amount, pending);
}
// Premium on active policies for cover after today. Each household renews on
// its own day of the year, including policies that started later.
export function unearnedPremium(
  g: Pick<Game, "day" | "book" | "agents" | "contracts">,
) {
  return g.book.reduce((sum, id) => {
    if (!g.contracts[id]) return sum;
    const a = g.agents[id];
    const daysLeft = (((id - g.day) % 365) + 365) % 365;
    return sum + (a.count * a.premium * daysLeft) / 365;
  }, 0);
}
export const longWaitDays = 30;
export function overdueClaims(g: Game, days = g.p.late) {
  // The direct queue is ordered by arrival date, including after manual reviews.
  let low = 0,
    high = g.queue.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (g.day - g.queue[mid].day > days) low = mid + 1;
    else high = mid;
  }
  return low;
}
// Public attention grows with the backlog but widespread delays cannot
// erase the company's entire reputation in a few days.
export const dailyReputationLoss = (longWaits: number) =>
  Math.min(0.5, 0.025 * Math.sqrt(longWaits));
export const invested = (g: Pick<Game, "stocks">) =>
  g.stocks.reduce((v, s) => v + s.units * s.price, 0);
export const capital = (g: Pick<Game, "cash" | "stocks">) =>
  g.cash + invested(g);
export const equityCap = 0.35;
export const sectorCap = 0.15;
export const bondCap = 0.4;
export const bonds = (g: Pick<Game, "stocks">) =>
  g.stocks[0].price * g.stocks[0].units;
export const equities = (g: Pick<Game, "stocks">) =>
  g.stocks.reduce((sum, s, i) => (i ? sum + s.price * s.units : sum), 0);
export const tradeFee = 0.004;
export const shortCap = 0.15,
  shortSectorCap = 0.1,
  shortWatch = 0.1;
export const shortMargin = 0.6,
  shortStop = 0.25,
  maxShortStopPct = 50;
export const shortCoverPrice = (entry: number, stopPct = shortStop * 100) =>
  entry + (entry * stopPct) / 100;
export function shortEntry(s: Game["stocks"][number], amount: number) {
  const old = s.short;
  if (!old) return s.price;
  if (!amount) return old.entry;
  return (old.entry * old.units + amount) / (old.units + amount / s.price);
}
export const newShortBook = () => ({ gross: 0, fees: 0, borrow: 0, calls: 0 });
export const shortValue = (s: Game["stocks"][number]) =>
  (s.short?.units ?? 0) * s.price;
export const shorts = (g: Pick<Game, "stocks">) =>
  g.stocks.reduce((n, s) => n + shortValue(s), 0);
export const shortWatchActive = (g: Game) =>
  shorts(g) >= Math.max(1, capital(g) * shortWatch - 1e-6);
export const bondWeight = 0.03;
export const equityWeight = (g: Game) =>
  g.campaign?.mode === "ranked" ? balance.rankedEquityWeight : 0.15;
const bondRisk = (g: Game) => bonds(g) * bondWeight;
const equityRisk = (g: Game) => equities(g) * equityWeight(g);
export const investmentReserve = (g: Game) =>
  bondRisk(g) + equityRisk(g) + shorts(g) * shortMargin;
export const allocationDays = 90;
export const newAllocation = () => ({
  traded: -allocationDays,
  trimmed: 0,
});
export const lockedDays = (g: Game) =>
  g.campaign?.mode === "ranked" && g.allocation.traded !== g.day
    ? Math.max(0, g.allocation.traded + allocationDays - g.day)
    : 0;
export const equityLimit = (g: Game) => Math.max(0, capital(g) * equityCap);
export const buyLimit = (g: Game, i: number) => {
  if (lockedDays(g) || g.stocks[i].short) return 0;
  const s = g.stocks[i],
    cap = i === 0 ? bondCap : sectorCap;
  // Both the fee and the new risk charge reduce available cash.
  return Math.max(
    0,
    Math.min(
      i === 0
        ? Infinity
        : (equityLimit(g) - equities(g) - shorts(g)) /
            (1 + equityCap * tradeFee),
      (capital(g) * cap - s.units * s.price) / (1 + cap * tradeFee),
      (g.cash - required(g)) /
        (1 + tradeFee + (i === 0 ? bondWeight : equityWeight(g))),
    ),
  );
};
export function shortLimit(g: Game, i: number) {
  const s = g.stocks[i];
  if (!s || !i || s.units || lockedDays(g)) return 0;
  const assets = capital(g),
    held = shorts(g);
  return Math.max(
    0,
    Math.min(
      (assets * shortSectorCap - shortValue(s)) /
        (1 + shortSectorCap * tradeFee),
      (assets * shortCap - held) / (1 + shortCap * tradeFee),
      (equityLimit(g) - equities(g) - held) / (1 + equityCap * tradeFee),
      (g.cash - required(g)) / (shortMargin + tradeFee),
    ),
  );
}
export function capitalRequirements(g: Game) {
  const base = g.p.reserveBase;
  const reserveShare = g.rules.reserve ? g.p.reserveShare : 1;
  const premiums = g.annual * g.p.reserveRate * reserveShare;
  const claims = inHouseReserve(g);
  const partnerClaims = (g.partnerQueue ?? []).reduce(
    (sum, q) => sum + q.amount,
    0,
  );
  const credit = g.reinsurance.credit;
  const bondCharge = bondRisk(g);
  const equityCharge = equityRisk(g);
  const shortCharge = shorts(g) * shortMargin;
  const total =
    bondCharge +
    equityCharge +
    shortCharge +
    base +
    premiums +
    claims +
    partnerClaims -
    credit;
  return {
    base,
    reserveShare,
    premiums,
    claims,
    partnerClaims,
    credit,
    bondCharge,
    equityCharge,
    shortCharge,
    total,
  };
}
export const required = (g: Game) => capitalRequirements(g).total;
export const ratio = (g: Game) => solvency(capital(g), required(g));
export const incurred = (y: ReturnType<typeof ledger>) =>
  y.claims + (y.reserveChange ?? 0);
// Gross combined ratio, before reinsurance and investments.
export const combined = (y: ReturnType<typeof ledger>) =>
  underwritingRatio(
    y.premium,
    incurred(y),
    splitCosts(y.costs, y.items).operating,
  );

// Sum amounts before dividing. Only closed years have a line history entry,
// so the final report of a company that stopped mid-year is never counted twice.
export function cumulativeCombined(
  g: Pick<Game, "lineHistory" | "reports" | "y" | "period">,
  throughYear = g.period + 1,
) {
  let premium = 0,
    claims = 0,
    operating = 0;
  for (const year of g.lineHistory) {
    if (year.year > throughYear) break;
    premium += year.premium;
    claims += g.reports[year.year - 1].claims;
    operating += splitCosts(year.costs, year.items).operating;
  }
  if (throughYear > g.period) {
    premium += g.y.premium;
    claims += incurred(g.y);
    operating += splitCosts(g.y.costs, g.y.items).operating;
  }
  return underwritingRatio(premium, claims, operating);
}

export const mood = (g: Game) =>
  g.step >= 3
    ? "Investigating"
    : g.step || g.press > 1 || ratio(g) < g.p.warning || shortWatchActive(g)
      ? "Watching"
      : "Calm";
export const skill = (g: Pick<Game, "teams">, i: number) => {
  const t = g.teams[i];
  return t.count ? (t.skill * (1 - t.sick)) / Math.max(1, t.load) : 0;
};
// Share of fraud caught before the strictness setting.
export const baseDetection = (g: Game) =>
  fraudDown(g) ? 0 : detection(g.p, fraudLevel(g), skill(g, 2), skill(g, 1));
export function claimDetection(g: Game, line?: number, adjustment = 0) {
  const { p } = g;
  // Without the fraud system, automatic checks stop altogether.
  if (fraudDown(g)) return 0;
  return clamp(
    baseDetection(g) +
      ((g.rules.strict - 50) / 100) * p.falsePressure +
      (line === undefined ? 0 : caseModifier(g, "detection", line)) +
      adjustment,
    0,
    p.cap,
  );
}
export const market = (g: Game, l: number) =>
  (g.rivals[0][l] + g.rivals[1][l]) / 2;
export const ageBand = (n: number) =>
  n < 25 ? "18–24" : n < 40 ? "25–39" : n < 60 ? "40–59" : "60+";
export function lastDay(g: Pick<Game, "day" | "ending">) {
  return Math.max(0, g.day - Number(!!g.ending && g.ending !== "Retired"));
}

// Annual close resets the ledger. A mid-year failure reports the partial
// ledger without closing it, so use only the closed years plus that ledger.
export function totals(g: Pick<Game, "period" | "reports" | "y">) {
  const t = {
    premium: g.y.premium,
    claims: incurred(g.y),
    costs: g.y.costs,
    investments: g.y.investments,
  };
  for (const r of g.reports.slice(0, g.period)) {
    t.premium += r.premium;
    t.claims += r.claims;
    t.costs += r.costs;
    t.investments += r.investments;
  }
  return {
    ...t,
    underwriting: Math.round((t.premium - t.claims - t.costs) * 100) / 100,
    profit:
      Math.round((t.premium - t.claims - t.costs + t.investments) * 100) / 100,
  };
}
