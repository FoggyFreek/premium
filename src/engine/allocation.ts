import {
  type Game,
  allocationDays,
  capital,
  equityLimit,
  premiumLimit,
  tradeFee,
} from "./model";
import { cost, news } from "./actions";

// Capture the final orders of the trading day before any of tomorrow's market moves.
export function openAllocation(g: Game) {
  const a = g.allocation;
  if (
    a.basisDay >= 0 &&
    a.traded !== g.day &&
    g.day - a.basisDay < allocationDays
  )
    return;
  a.basisDay = g.day;
  a.basis = g.stocks.map((s) => s.price);
  a.fullRate = Math.max(0, a.earned * 0.05);
  a.accrued = 0;
}

export function closeAllocation(g: Game, revenue: number) {
  const a = g.allocation;
  const slot = (g.day - 1) % 365;
  a.earned += revenue - a.premiums[slot];
  a.premiums[slot] = revenue;
  // Only the part of an equity position above 5% of trailing premium shares
  // its upside. Reverse accruals on drawdowns within the same holding period.
  const due = g.stocks.reduce((sum, s, i) => {
    const start = a.basis[i];
    if (!i || !s.units || !(start > 0)) return sum;
    const excess = Math.max(0, s.units * start - a.fullRate);
    return sum + 0.6 * excess * Math.max(0, s.price / start - 1);
  }, 0);
  const change = due - a.accrued;
  a.accrued = due;
  a.participationCost += change;
  g.y.investments -= change;
  g.cash -= change;
  if (g.day - a.basisDay !== allocationDays && g.day !== g.p.years * 365)
    return;

  // Sale fees reduce the capital used to calculate the limits. Converge to
  // post-fee limits, selling sector excess first and scaling equities together.
  let sold = 0;
  for (let pass = 0; pass < 8; pass++) {
    const assets = Math.max(0, capital(g));
    const values = g.stocks.map((s, i) =>
      Math.min(
        s.price * s.units,
        i ? assets * 0.15 : Math.min(assets * 0.4, premiumLimit(g, true)),
      ),
    );
    const total = values.slice(1).reduce((n, v) => n + v, 0);
    const scale = total ? Math.min(1, equityLimit(g) / total) : 1;
    let amount = 0;
    g.stocks.forEach((s, i) => {
      const keep = values[i] * (i ? scale : 1);
      const sale = s.units * s.price - keep;
      if (sale > 0 && s.price > 0) {
        s.units = keep / s.price;
        amount += sale;
      }
    });
    if (amount < 1e-7) break;
    sold += amount;
    g.cash += amount;
    cost(g, amount * tradeFee, "trading");
  }
  a.trimmed += sold;
  if (sold >= 1)
    news(
      g,
      "Investment limits · Automatic sale of EUR " +
        Math.round(sold).toLocaleString("en-GB"),
    );
}
