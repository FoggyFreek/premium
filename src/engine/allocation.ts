import type { Game } from "./model";
import { coverShort } from "./actions";
import { shortBorrowRate } from "./economy";
import {
  shorts,
  shortStop,
  required,
  shortValue,
  allocationDays,
  capital,
  shortSectorCap,
  shortCap,
  sectorCap,
  bondCap,
  equityLimit,
  tradeFee,
} from "./state";
import { cost, news } from "./posting";
import { world } from "./core";

export function settleShorts(g: Game) {
  const exposure = shorts(g);
  if (!exposure) return;
  const borrow = (exposure * shortBorrowRate(g)) / 365;
  cost(g, borrow, "shortBorrow");
  g.shortBook.borrow += borrow;
  const final = g.day === g.p.years * 365;
  g.stocks.forEach((s, i) => {
    if (!s.short) return;
    const reason = final
      ? "Term ended"
      : s.price >= s.short.entry * (1 + shortStop)
        ? "Short loss limit reached"
        : g.cash < required(g)
          ? "Margin call"
          : "";
    if (!reason) return;
    if (!final) g.shortBook.calls++;
    coverShort(g, i, shortValue(s));
    news(g, reason + " · " + world.sectors[i] + " short covered");
  });
}

export function closeAllocation(g: Game) {
  const a = g.allocation;
  // Keep checking every 90 days from the last order, even if the player holds.
  if ((g.day - a.traded) % allocationDays !== 0 && g.day !== g.p.years * 365)
    return;

  // Sale fees reduce the capital used to calculate the limits. Converge to
  // post-fee limits, selling sector excess first and scaling equities together.
  let sold = 0,
    covered = 0;
  for (let pass = 0; pass < 8; pass++) {
    const assets = Math.max(0, capital(g));
    const capped = g.stocks.map((s) =>
      Math.min(shortValue(s), assets * shortSectorCap),
    );
    const shortTotal = capped.reduce((sum, n) => sum + n, 0);
    const shrink = shortTotal
      ? Math.min(1, (assets * shortCap) / shortTotal)
      : 1;
    g.stocks.forEach((s, i) => {
      const cover = shortValue(s) - capped[i] * shrink;
      if (cover > 1e-8) {
        coverShort(g, i, cover);
        covered += cover;
      }
    });
    const values = g.stocks.map((s, i) =>
      Math.min(s.price * s.units, assets * (i ? sectorCap : bondCap)),
    );
    const total = values.slice(1).reduce((n, v) => n + v, 0);
    const scale = total
      ? Math.min(1, Math.max(0, equityLimit(g) - shorts(g)) / total)
      : 1;
    let amount = 0;
    g.stocks.forEach((s, i) => {
      const keep = values[i] * (i ? scale : 1);
      const sale = s.units * s.price - keep;
      if (sale > 0 && s.price > 0) {
        s.units = keep / s.price;
        amount += sale;
      }
    });
    if (amount < 1e-7) {
      if (covered && capital(g) < assets - 1e-8) continue;
      break;
    }
    sold += amount;
    g.cash += amount;
    cost(g, amount * tradeFee, "trading");
  }
  a.trimmed += sold;
  if (covered >= 1)
    news(
      g,
      "Investment limits · Automatic cover of EUR " +
        Math.round(covered).toLocaleString("en-GB"),
    );
  if (sold >= 1)
    news(
      g,
      "Investment limits · Automatic sale of EUR " +
        Math.round(sold).toLocaleString("en-GB"),
    );
}
