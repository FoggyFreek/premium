import {
  type Game,
  allocationDays,
  bondCap,
  capital,
  equityLimit,
  sectorCap,
  tradeFee,
} from "./model";
import { cost, news } from "./actions";

export function closeAllocation(g: Game) {
  const a = g.allocation;
  // Keep checking every 90 days from the last order, even if the player holds.
  if ((g.day - a.traded) % allocationDays !== 0 && g.day !== g.p.years * 365)
    return;

  // Sale fees reduce the capital used to calculate the limits. Converge to
  // post-fee limits, selling sector excess first and scaling equities together.
  let sold = 0;
  for (let pass = 0; pass < 8; pass++) {
    const assets = Math.max(0, capital(g));
    const values = g.stocks.map((s, i) =>
      Math.min(s.price * s.units, assets * (i ? sectorCap : bondCap)),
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
