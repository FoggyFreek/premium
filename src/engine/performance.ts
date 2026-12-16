import type { Game, Person } from "./model";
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
  estimated: boolean;
};

// Restore the current book without rerunning decisions from an older engine.
export function restoreLines(g: Game, agents: Person[]) {
  g.lineHistory ??= [];
  if (g.lines) return;
  g.lines = lineLedger();
  g.estimatedLines = g.day % 365 > 0;
  const start = g.day - (g.day % 365);
  for (const a of agents) {
    const b = g.lines[a.line];
    if (a.lossYear === Math.floor(g.day / 365)) b.paid += a.ytdPaid;
    if (!a.count) continue;
    b.active += a.count;
    b.annual += a.count * a.premium;
    b.policyDays += a.count * Math.min(g.day - start, g.day - a.joined + 1);
    b.earned +=
      (a.count * a.premium * Math.min(g.day - start, g.day - a.renewed + 1)) /
        365 +
      (a.renewed > start ? a.priorEarned : 0);
  }
}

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

export function restoreAccounting(g: Game, agents: Person[]) {
  if (g.contracts) return;
  g.period = Math.floor(g.day / 365);
  g.contracts = {};
  g.y.reserveChange = 0;
  for (const l of g.lines) l.reserveChange = 0;
  for (const snapshot of g.lineHistory) snapshot.estimated = true;
  const start = g.period * 365;
  if (g.day > start) g.estimatedLines = true;
  for (const a of agents) {
    a.ytdReserve = 0;
    a.priorDays = 0;
    if (a.count) g.contracts[a.id] = { ...g.products[a.line]! };
    if (a.count && a.renewed > start && a.priorEarned)
      a.priorDays = a.count * (a.renewed - start - 1);
    else a.priorEarned = 0;
  }
  for (const q of g.queue)
    if (q.day > start) changeReserve(g, agents[q.agent], q.amount);
}

export function costPerDay(g: Game, year?: LineYear) {
  const lines = year?.lines ?? g.lines;
  const total = lines.reduce((s, l) => s + l.policyDays, 0);
  const premium = year?.premium ?? g.y.premium;
  const direct = lines.reduce((s, l) => s + l.earned, 0);
  const allocated = lines.reduce(
    (s, l) => s + (l.commission ?? 0) + (l.prevention ?? 0),
    0,
  );
  const overhead =
    (year?.costs ?? g.y.costs) *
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
  const buckets = [0, 0, 0, 0],
    members = [];
  let days = 0,
    count = 0,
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
    members.push({
      id,
      age,
      joined: a.joined,
      count: a.count,
      renewals: Math.max(0, a.years - 1),
      premium: a.premium,
    });
  }
  members.sort((a, b) => b.age - a.age || a.id - b.id);
  return { count, loyal, buckets, members, average: count ? days / count : 0 };
}
