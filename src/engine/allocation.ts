import { clamp, world } from "./core";
import { shortBorrowRate } from "./economy";
import type { ActionOf, Game } from "./model";
import { cost, news } from "./posting";
import {
  allocationDays,
  bondCap,
  buyLimit,
  capital,
  equityLimit,
  lockedDays,
  required,
  sectorCap,
  shortCap,
  shortLimit,
  shortSectorCap,
  shortStop,
  shortCoverPrice,
  shortEntry,
  maxShortStopPct,
  shortValue,
  shorts,
  tradeFee,
} from "./state";

// Internal covers bypass the order lock without restarting it.
function coverShort(
  g: Pick<Game, "stocks" | "cash" | "shortBook" | "month" | "y">,
  sector: number,
  amount: number,
) {
  const s = g.stocks[sector];
  if (!s.short || amount <= 0) return;
  const value = shortValue(s);
  const fee = Math.min(value, amount) * tradeFee;
  if (amount >= value - 1e-8) s.short = undefined;
  else s.short.units -= amount / s.price;
  cost(g, fee, "trading");
  g.shortBook.fees += fee;
}

export function tradeShort(g: Game, a: ActionOf<"short">): boolean {
  const s = g.stocks[a.sector];
  if (
    lockedDays(g) ||
    !s ||
    !a.sector ||
    !Number.isInteger(a.sector) ||
    !Number.isFinite(a.amount)
  )
    return false;
  const old = s.short;
  if (a.amount < 0) {
    if (!old || a.stopPct !== undefined) return false;
    coverShort(g, a.sector, -a.amount);
  } else {
    const amount = Math.min(a.amount, shortLimit(g, a.sector));
    const stopPct = a.stopPct ?? old?.stopPct ?? shortStop * 100;
    const entry = shortEntry(s, amount);
    if (
      !Number.isInteger(stopPct) ||
      stopPct < 1 ||
      stopPct > maxShortStopPct ||
      shortCoverPrice(entry, stopPct) <= s.price
    )
      return false;
    if (a.amount === 0) {
      if (!old || stopPct === (old.stopPct ?? shortStop * 100)) return false;
      old.stopPct = stopPct;
    } else {
      if (amount < 0.01) return false;
      s.short = {
        units: (old?.units ?? 0) + amount / s.price,
        entry,
        stopPct,
      };
      cost(g, amount * tradeFee, "trading");
      g.shortBook.fees += amount * tradeFee;
    }
  }
  if (g.campaign?.mode === "ranked") g.allocation.traded = g.day;
  return true;
}

export function tradeStock(g: Game, a: ActionOf<"trade">): boolean {
  if (lockedDays(g) || !g.stocks[a.sector] || !Number.isFinite(a.amount))
    return false;
  const s = g.stocks[a.sector],
    amount = clamp(a.amount, -s.units * s.price, buyLimit(g, a.sector));
  if (!amount) return false;
  s.units = amount <= -s.units * s.price ? 0 : s.units + amount / s.price;
  g.cash -= amount;
  cost(g, Math.abs(amount) * tradeFee, "trading");
  if (g.campaign?.mode === "ranked") g.allocation.traded = g.day;
  return true;
}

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
      : s.price >= shortCoverPrice(s.short.entry, s.short.stopPct)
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
