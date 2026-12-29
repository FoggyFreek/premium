import { closeAllocation, settleShorts } from "./allocation";
import { normal, stream, world } from "./core";
import {
  createMarketNews,
  impulseDecay,
  marketBulletin,
  movePrice,
} from "./marketNews";
import { regularMove, reportDays } from "./markets";
import type { Game } from "./model";
import { postInvestmentIncome, reput } from "./posting";
import { invested, newAllocation, newShortBook } from "./state";

export function createInvestments(seed: number) {
  return {
    allocation: newAllocation(),
    shortBook: newShortBook(),
    insideUsed: false,
    lastInsideDay: -1,
    consultantDays: [] as number[],
    marketNews: createMarketNews(seed),
    stocks: world.sectors.map(() => ({
      price: 100,
      units: 0,
      short: undefined as
        { units: number; entry: number; stopPct?: number } | undefined,
      history: [] as number[],
      nextDraw: undefined as number | undefined,
    })),
  };
}

export function recordOpeningPrices(g: Pick<Game, "stocks">) {
  for (const s of g.stocks) {
    s.history.push(s.price);
    if (s.history.length > 7) s.history.shift();
  }
}

export function advanceInvestments(g: Game) {
  const { p, day } = g;
  stream(g, 10);
  const portfolio = invested(g);
  if (g.rules.reserve && g.annual > 0 && p.reserveShare < 1)
    g.audit.evidence.reserves++;
  g.stocks.forEach((s, i) => {
    const value = s.price * s.units;
    const change = regularMove(g, i, day);
    g.marketNews.impulse[i] *= impulseDecay;
    s.nextDraw = normal(g);
    if (g.rules.inside) {
      const gain = (value * p.insiderGain) / 365;
      postInvestmentIncome(g, gain);
    }
    movePrice(g, s, change);
    if (portfolio)
      reput(
        g,
        (p["image" + i] * value) /
          Math.max(portfolio, p.investUnit) /
          p.holding /
          365,
      );
  });
  marketBulletin(g);
  settleShorts(g);
  if (g.campaign?.mode === "ranked") closeAllocation(g);
  if (day % reportDays === 0)
    g.marketNews.reportImpulse = [...g.marketNews.impulse];
}
