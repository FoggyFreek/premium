import type { Game, Person } from "./model";
import type { Reviews } from "./renewalReviews";
import world from "../config/world.json";

function newLine(active = 0, annual = 0) {
  return {
    active,
    annual,
    earned: 0,
    paid: 0,
    reserveChange: 0,
    policyDays: 0,
    renewals: 0,
    eligible: 0,
    reviews: null as Reviews | null,
    claims: 0,
    claimed: 0,
    // Commission paid to partners for their books in this line.
    commission: 0,
    prevention: 0,
  };
}

export function lineLedger() {
  return world.lines.map(() => newLine());
}

export function rolloverLines(lines: LineLedger) {
  return lines.map(({ active, annual }) => newLine(active, annual));
}

export type LineLedger = ReturnType<typeof lineLedger>;
export type LineYear = {
  year: number;
  lines: LineLedger;
  costs: number;
  items?: Record<string, number>;
  premium: number;
};

export function underwritingRatio(earned: number, losses: number, costs = 0) {
  return earned > 0 ? (100 * (losses + costs)) / earned : null;
}

// Positive on notification, negative on closing the case, even if refused.
export function changeReserve(g: Game, a: Person, delta: number) {
  if (a.lossYear !== g.period) {
    a.lossYear = g.period;
    a.ytdPaid = a.ytdReserve = 0;
  }
  g.y.reserveChange += delta;
  g.lines[a.line].reserveChange += delta;
  a.ytdReserve += delta;
}

export function policyYear(g: Game, a: Person, through = g.day) {
  const days =
    a.count *
    Math.max(0, through - Math.max(g.period * 365 + 1, a.renewed) + 1);
  const current = a.lossYear === g.period;
  const paid = current ? a.ytdPaid : 0;
  return {
    policyDays: a.priorDays + days,
    earned: a.priorEarned + (days * a.premium) / 365,
    paid,
    incurred: paid + (current ? a.ytdReserve : 0),
  };
}

const itemTotal = (items: Record<string, number>, keys: string[]) =>
  keys.reduce((sum, key) => sum + (items[key] ?? 0), 0);

// The ledger books every expense under costs. Reports show the reinsurance
// balance and the cost of investing apart from the cost of running the insurer.
export function splitCosts(costs: number, items: Record<string, number> = {}) {
  const reinsurance = itemTotal(items, [
    "xlPremium",
    "stopPremium",
    "xlRecovery",
    "stopRecovery",
  ]);
  const investing = itemTotal(items, ["trading", "shortBorrow"]);
  return { operating: costs - reinsurance - investing, reinsurance, investing };
}

function costPerDay(g: Game, year?: LineYear) {
  const lines = year?.lines ?? g.lines;
  const total = lines.reduce((s, l) => s + l.policyDays, 0);
  const premium = year?.premium ?? g.y.premium;
  const direct = lines.reduce((s, l) => s + l.earned, 0);
  const allocated = lines.reduce(
    (s, l) => s + (l.commission ?? 0) + (l.prevention ?? 0),
    0,
  );
  const overhead =
    splitCosts(year?.costs ?? g.y.costs, year ? year.items : g.y.items)
      .operating *
      (premium > 0 ? Math.min(1, direct / premium) : 0) -
    allocated;
  return total ? overhead / total : 0;
}
// Each line carries partner commission and prevention costs. Policy-days split shared costs.
export function lineResults(g: Game, year?: LineYear) {
  const unit = costPerDay(g, year);
  return (year?.lines ?? g.lines).map((l) => {
    const costs =
      (l.commission ?? 0) + (l.prevention ?? 0) + unit * l.policyDays;
    const incurred = l.paid + (l.reserveChange ?? 0);
    return {
      ...l,
      costs,
      incurred,
      result: l.earned - incurred - costs,
      combined: underwritingRatio(l.earned, incurred, costs),
      retention: l.eligible ? (100 * l.renewals) / l.eligible : null,
      frequency:
        l.claims !== undefined && l.policyDays
          ? (36500 * l.claims) / l.policyDays
          : null,
      severity: l.claims ? (l.claimed ?? 0) / l.claims : null,
    };
  });
}

export function tenure(g: Game, line: number) {
  const buckets = [0, 0, 0, 0];
  let days = 0,
    count = 0,
    oldest = 0,
    loyal = 0;
  for (const id of g.book) {
    const a = g.agents[id];
    if (a.line !== line) continue;
    const age = Math.max(0, g.day - a.joined);
    const years = Math.floor(age / 365);
    buckets[years >= 5 ? 3 : years >= 3 ? 2 : years >= 1 ? 1 : 0] += a.count;
    count += a.count;
    days += age * a.count;
    if (years >= 1) loyal += a.count;
    oldest = Math.max(oldest, age);
  }
  return { count, loyal, buckets, oldest, average: count ? days / count : 0 };
}
