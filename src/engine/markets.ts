import {
  type Game,
  type Params,
  skill,
  normal,
  world,
  required,
} from "./model";

export const consultantTeam = 7;
export const salary = (p: Params, team: number) =>
  p.salary * ([2, 3, 5, consultantTeam].includes(team) ? p.specialist : 1);

// Existing saves have no recorded history. Start measuring from the last close.
export function restoreMarkets(g: Game) {
  g.teams[consultantTeam] ??= {
    count: 0,
    skill: world.cities[g.office]?.talent ?? 3,
    load: 0,
    sick: 0,
    over: 0,
  };
  g.insideUsed ??= false;
  for (const stock of g.stocks) stock.history ??= [];
}

export function movement(stock: Game["stocks"][number]) {
  const close = stock.history[0];
  return close ? (stock.price / close - 1) * 100 : null;
}

// Day one (or the first day after upgrading a save) has no queued draw.
// Reading the forecast must never advance the simulation RNG.
function noise(g: Game, sector: number, day: number, salt: number) {
  const state = {
    rng:
      g.seed ^
        Math.imul(day + 1, 0x9e3779b1) ^
        Math.imul(sector + 1, 0x85ebca6b) ^
        salt || 1,
  };
  normal(state);
  return normal(state);
}
export function regularMove(g: Game, i: number, day: number) {
  const z = g.stocks[i].nextDraw ?? noise(g, i, day, 0x23a15);
  return g.p["return" + i] / 365 + (g.p["vol" + i] * z) / Math.sqrt(365);
}

export function marketAdvice(g: Game) {
  const team = g.teams[consultantTeam];
  const quality = skill(g, consultantTeam) * Math.sqrt(team.count);
  const insider = !!g.rules.inside;
  const surplus = g.cash - required(g) * g.p.buffer;
  const forecasts = g.stocks.map((stock, i) => {
    if (!insider && !quality) return null;
    const uncertainty = insider
      ? 0
      : (g.p.forecastNoise * g.p["vol" + i]) / Math.sqrt(365 * quality);
    const estimate =
      regularMove(g, i, g.day + 1) +
      uncertainty * noise(g, i, g.day + 1, 0x71a4cb);
    const action =
      estimate > uncertainty && surplus >= g.p.investUnit
        ? "Buy"
        : stock.units > 0 && (estimate < -uncertainty || surplus < 0)
          ? "Sell"
          : stock.units > 0
            ? "Hold"
            : "Watch";
    return { estimate, uncertainty, action };
  });
  const ranked = forecasts
    .map((f, i) => ({ i, score: f ? f.estimate - f.uncertainty : 0 }))
    .sort((a, b) => b.score - a.score);
  const best = ranked[0].i;
  const sell = ranked
    .reverse()
    .find(({ i }) => forecasts[i]?.action === "Sell");
  let advice =
    "Hire a consultant to get daily sector forecasts and trade suggestions.";
  if (surplus < g.p.investUnit)
    advice =
      "Keep cash available for claims. Another purchase would put you below the recommended buffer.";
  else if (forecasts[best]?.action === "Buy")
    advice =
      world.sectors[best] +
      " has the strongest outlook for tomorrow. Consider buying one lot.";
  else if (sell)
    advice =
      world.sectors[sell.i] +
      " looks weak tomorrow. Consider reducing your position.";
  else if (insider || quality)
    advice =
      "No sector has a strong enough signal to buy today. Keep cash on hand.";
  return { forecasts, advice, insider, quality };
}
