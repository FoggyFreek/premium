import type { Claim, Game } from "./model";

// Retentions and prices are percentages of annualized premium at inception.
export const prices = {
  xl: { 3: 4, 6: 2.8, 12: 1.5 },
  stop: { 85: 2.7, 95: 0.95, 105: 0.4 },
};
export type Election = { xl: number; stop: number };
export const uninsured = (): Election => ({ xl: 0, stop: 0 });
export const renewalYear = (day: number) => Math.ceil(day / 365);
// Day 335 opens the reminder window for next January's cover.
export const renewalReminderDay = 335;
export function needsRenewal(g: Game) {
  const { xl, stop } = g.reinsurance.next;
  return g.annual > 0 && g.period + 1 < g.p.years && !xl && !stop;
}

export function elect(g: Game, year: number, choice: Election): boolean {
  if (year !== renewalYear(g.day) || year >= g.p.years || g.annual <= 0)
    return false;
  for (const key of ["xl", "stop"] as const) {
    const value = choice[key];
    if (
      !Number.isFinite(value) ||
      (value !== 0 && !Object.hasOwn(prices[key], value))
    )
      return false;
  }
  g.reinsurance.next = { xl: choice.xl, stop: choice.stop };
  return true;
}
// XL removes much of the aggregate tail. Discount the residual layer.
export function priceRate(
  key: keyof Election,
  choice: Election,
  adjustment = 0,
) {
  const rate = (prices[key] as Record<number, number>)[choice[key]] ?? 0;
  const standard = key === "stop" && choice.xl ? rate * 0.5 : rate;
  return standard * ((100 + adjustment) / 100);
}
// Read the locked premium rather than recalculating earlier claim years.
// Later settlements cannot change the starting point for the next renewal.
export function renewalAdjustments(r: Game["reinsurance"], year: number) {
  const prior = r.years[year - 1];
  function adjustment(key: keyof Election) {
    if (!prior?.[key]) return 0;
    const standard = (prior.base * priceRate(key, prior)) / 100;
    const premium = key === "xl" ? prior.xlPremium : prior.stopPremium;
    const previous = Math.round((100 * premium) / standard) - 100;
    const step = prior.incurred[key] > 0 ? 20 : -10;
    return Math.max(-50, Math.min(50, previous + step));
  }
  return { xl: adjustment("xl"), stop: adjustment("stop") };
}

export function quoteTreaty(
  base: number,
  choice: Election,
  adjustments = { xl: 0, stop: 0 },
) {
  return {
    ...choice,
    base,
    xlPremium: (base * priceRate("xl", choice, adjustments.xl)) / 100,
    stopPremium: (base * priceRate("stop", choice, adjustments.stop)) / 100,
    xlRetention: (base * choice.xl) / 100,
    stopRetention: (base * choice.stop) / 100,
    xlLimit: base * 0.3,
    stopLimit: base * 0.35 * 0.9,
  };
}
function losses() {
  return { total: 0, events: {} as Record<number, number>, xl: 0, stop: 0 };
}
function treaty(
  base: number,
  choice: Election,
  adjustments: Record<keyof Election, number>,
) {
  return {
    ...quoteTreaty(base, choice, adjustments),
    incurred: losses(),
    paid: losses(),
  };
}
type Treaty = ReturnType<typeof treaty>;
export function createReinsurance() {
  return { next: uninsured(), years: {} as Record<number, Treaty>, credit: 0 };
}
export function bind(g: Game) {
  const r = g.reinsurance;
  if (g.annual > 0 && (r.next.xl || r.next.stop))
    r.years[g.period] = treaty(
      g.annual,
      r.next,
      renewalAdjustments(r, g.period),
    );
  r.next = uninsured();
}

// Attribute a catastrophe to its start year even when it crosses New Year.
// Fix each claim's covered share when the loss is sampled so growth cannot turn
// a small opening book into cheap stop-loss for a much larger portfolio.
export function lockClaimCover(g: Game, q: Claim, year: number) {
  const t = g.reinsurance.years[year];
  if (!t) return;
  q.treatyYear = year;
  q.coveredShare = Math.min(1, t.base / Math.max(1, g.annual));
}
export function notifyClaim(g: Game, q: Claim, year: number) {
  if (q.treatyYear === undefined) lockClaimCover(g, q, year);
  if (q.treatyYear === undefined) return;
  const t = g.reinsurance.years[q.treatyYear];
  updateLoss(t, t.incurred, q, q.amount);
  refreshCredit(g);
}
// Apply a single hypothetical event to fresh limits, on the same basis as
// the incurred ledger. The preview has no effect on outstanding reserves.
export function eventRecovery(
  t: ReturnType<typeof quoteTreaty>,
  amount: number,
) {
  const result = losses();
  updateLoss(t, result, { hazard: 0 }, amount);
  return { xl: result.xl, stop: result.stop };
}
function updateLoss(
  t: ReturnType<typeof quoteTreaty>,
  l: ReturnType<typeof losses>,
  q: Pick<Claim, "coveredShare" | "hazard">,
  change: number,
) {
  const delta = change * (q.coveredShare ?? 1);
  l.total += delta;
  if (t.xl && q.hazard !== undefined) {
    l.events[q.hazard] = (l.events[q.hazard] ?? 0) + delta;
    l.xl = Math.min(
      t.xlLimit,
      Object.values(l.events).reduce(
        (sum, n) => sum + Math.max(0, n - t.xlRetention),
        0,
      ),
    );
  }
  // Aggregate cover applies only to losses left after XL.
  if (t.stop)
    l.stop = Math.min(
      t.stopLimit,
      0.9 * Math.max(0, l.total - l.xl - t.stopRetention),
    );
}
function refreshCredit(g: Game) {
  g.reinsurance.credit = Object.values(g.reinsurance.years).reduce(
    (sum, t) =>
      sum +
      Math.max(0, t.incurred.xl + t.incurred.stop - t.paid.xl - t.paid.stop),
    0,
  );
}
export function settleRecovery(g: Game, q: Claim) {
  if (q.treatyYear === undefined) return;
  const t = g.reinsurance.years[q.treatyYear];
  const { xl, stop } = t.paid;
  const paid = q.paid ?? 0;
  updateLoss(t, t.incurred, q, paid - q.amount);
  updateLoss(t, t.paid, q, paid);
  refreshCredit(g);
  return { xl: t.paid.xl - xl, stop: t.paid.stop - stop };
}
