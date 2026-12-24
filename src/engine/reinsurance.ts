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
  if (year !== renewalYear(g.day) || year >= g.p.years || g.annual <= 0) return false;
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
export function priceRate(key: keyof Election, choice: Election) {
  const rate = (prices[key] as Record<number, number>)[choice[key]] ?? 0;
  return key === "stop" && choice.xl ? rate * 0.5 : rate;
}
export function quoteTreaty(base: number, choice: Election) {
  return {
    ...choice,
    base,
    xlPremium: (base * priceRate("xl", choice)) / 100,
    stopPremium: (base * priceRate("stop", choice)) / 100,
    xlRetention: (base * choice.xl) / 100,
    stopRetention: (base * choice.stop) / 100,
    xlLimit: base * 0.3,
    stopLimit: base * 0.35 * 0.9,
  };
}
function losses() {
  return { total: 0, events: {} as Record<number, number>, xl: 0, stop: 0 };
}
function treaty(base: number, choice: Election) {
  return { ...quoteTreaty(base, choice), incurred: losses(), paid: losses() };
}
type Treaty = ReturnType<typeof treaty>;
export function createReinsurance() {
  return { next: uninsured(), years: {} as Record<number, Treaty>, credit: 0 };
}
export function bind(g: Game) {
  const r = g.reinsurance;
  if (g.annual > 0 && (r.next.xl || r.next.stop))
    r.years[g.period] = treaty(g.annual, r.next);
  r.next = uninsured();
}

// Attribute a catastrophe to its start year even when it crosses New Year.
// Fix each claim's covered share at notification so growth cannot turn
// a small opening book into cheap stop-loss for a much larger portfolio.
export function notifyClaim(g: Game, q: Claim, year: number) {
  const t = g.reinsurance.years[year];
  if (!t) return;
  q.treatyYear = year;
  q.coveredShare = Math.min(1, t.base / Math.max(1, g.annual));
  updateLoss(t, t.incurred, q, q.amount);
  refreshCredit(g);
}
function updateLoss(
  t: Treaty,
  l: ReturnType<typeof losses>,
  q: Claim,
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
