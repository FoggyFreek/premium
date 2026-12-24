import type { Game } from "./model";
import { impulseDecay, openingTrend } from "./marketNews";
import { economicYear, shortBorrowRate } from "./economy";
import { type Params, normal, world } from "./core";
import { ictTeam } from "./systemStatus";
import {
  allocationDays as reportDays,
  lockedDays,
  required,
  tradeFee,
  shortLimit,
  buyLimit,
} from "./state";

export const consultantTeam = 7;
export const consultantTrainingDays = 30;
export const salary = (p: Params, team: number) =>
  p.salary *
  ([2, 3, 5, consultantTeam, ictTeam].includes(team) ? p.specialist : 1);

export const annualSalary = (g: Game, team: number) =>
  salary(g.p, team) * economicYear(g.seed, g.period).wages;

// Hold the published economic climate constant over a forecast window,
// including any January for which the new figures have yet to arrive.
export const sectorReturn = (g: Game, i: number, period = g.period) =>
  g.p["return" + i] + economicYear(g.seed, period).returns[i];

export function movement(stock: Game["stocks"][number]) {
  const close = stock.history[0];
  return close ? (stock.price / close - 1) * 100 : null;
}

export { reportDays };
// Market exposure in world.sectors order. A quarter of daily variance
// stays in the queued, unpredictable company RNG draw.
const exposure = [0.08, 0.7, 0.64, 0.74, 0.8, 0.48, 0.69, 0.72];
const residualVariance = 0.25;

// Seeded factors let research cover a whole period without advancing the game.
function noise(g: Game, sector: number, day: number, salt: number) {
  // Mix before xorshift, otherwise sectors separated by a fixed XOR mask
  // retain spurious correlations across every day of the simulation.
  let x =
    g.seed ^
    Math.imul(day + 1, 0x9e3779b1) ^
    Math.imul(sector + 1, 0x85ebca6b) ^
    salt;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return normal({ rng: x ^ (x >>> 16) || 1 });
}

function factors(g: Game, i: number, day: number) {
  const beta = exposure[i];
  const specific = Math.sqrt(1 - residualVariance - beta ** 2);
  return (
    beta * noise(g, -1, day, 0x469ba) + specific * noise(g, i, day, 0x324ab)
  );
}

export function regularMove(g: Game, i: number, day: number) {
  const surprise = g.stocks[i].nextDraw ?? noise(g, i, day, 0x23a15);
  const z = factors(g, i, day) + Math.sqrt(residualVariance) * surprise;
  const drift =
    sectorReturn(g, i) + openingTrend(g, i, day) + g.marketNews.impulse[i];
  return drift / 365 + (g.p["vol" + i] * z) / Math.sqrt(365);
}

function outlook(g: Game, i: number, start: number, quality: number) {
  let signal = 0;
  let baseline = 1;
  let impulse = g.marketNews.reportImpulse[i];
  // Reports keep the information available on their publication date.
  const base = sectorReturn(g, i, Math.min(g.period, Math.floor(start / 365)));
  for (let d = 1; d <= reportDays; d++) {
    signal += factors(g, i, start + d);
    baseline *= 1 + (base + openingTrend(g, i, start + d) + impulse) / 365;
    impulse *= impulseDecay;
  }
  const error = g.p.forecastNoise / Math.sqrt(quality);
  const observed =
    signal / Math.sqrt(reportDays) + error * noise(g, i, start, 0x71a4cb);
  // Shrink noisy research toward the sector mean. Even perfect research
  // cannot predict the queued daily surprises or event shocks.
  const known = 1 - residualVariance;
  const weight = known / (known + error ** 2);
  const risk = g.p["vol" + i] * Math.sqrt(reportDays / 365);
  return {
    estimate: baseline - 1 + risk * weight * observed,
    uncertainty: risk * Math.sqrt(1 - weight * known),
  };
}

export function marketAdvice(g: Game) {
  const team = g.teams[consultantTeam];
  const trainingLeft = Math.max(
    0,
    consultantTrainingDays - Math.max(0, ...g.consultantDays),
  );
  const quality =
    Math.floor(team.skill) *
    Math.sqrt(
      g.consultantDays.filter((days) => days >= consultantTrainingDays).length,
    );
  const start = g.day - (g.day % reportDays);
  const daysLeft = start + reportDays - g.day;
  const horizon = g.rules.inside
    ? "tomorrow"
    : "over the " + reportDays + "-day period";
  const insider = !!g.rules.inside;
  const locked = lockedDays(g);
  const surplus = g.cash - required(g) * g.p.buffer;
  const borrowRate = shortBorrowRate(g);
  const forecasts = g.stocks.map((stock, i) => {
    if (!insider && !quality) return null;
    const { estimate, uncertainty } = insider
      ? { estimate: regularMove(g, i, g.day + 1), uncertainty: 0 }
      : outlook(g, i, start, quality);
    const bearish =
      estimate + uncertainty <
      -((borrowRate * (insider ? 1 : daysLeft)) / 365 + 2 * tradeFee);
    const action = stock.short
      ? !locked && !bearish
        ? "Cover"
        : "Hold"
      : bearish &&
          shortLimit(g, i) >= g.p.investUnit &&
          surplus >= g.p.investUnit
        ? "Short"
        : estimate > uncertainty &&
            surplus >= g.p.investUnit &&
            buyLimit(g, i) >= g.p.investUnit
          ? "Buy"
          : !locked &&
              stock.units > 0 &&
              (estimate < -uncertainty || surplus < 0)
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
  const cover = forecasts.findIndex((f) => f?.action === "Cover");
  const short = forecasts.findIndex((f) => f?.action === "Short");
  const sell = ranked
    .reverse()
    .find(({ i }) => forecasts[i]?.action === "Sell");
  let advice =
    "Build your investment team to get " +
    reportDays +
    "-day sector forecasts and trade suggestions.";
  if (!insider && trainingLeft)
    advice =
      "I need " +
      trainingLeft +
      (trainingLeft < consultantTrainingDays ? " more" : "") +
      (trainingLeft === 1 ? " day" : " days") +
      " before I can give you a forecast.";
  else if (locked)
    advice = "Portfolio locked. You can trade again in " + locked + " days.";
  else if (cover >= 0)
    advice =
      world.sectors[cover] +
      " no longer looks weak enough to short. Consider covering.";
  else if (surplus < g.p.investUnit)
    advice =
      "Keep cash available for claims. Another purchase would put you below the recommended buffer.";
  else if (forecasts[best]?.action === "Buy")
    advice =
      world.sectors[best] +
      " has the strongest outlook " +
      horizon +
      ". Consider buying one lot.";
  else if (sell)
    advice =
      world.sectors[sell.i] +
      " looks weak " +
      horizon +
      ". Consider reducing your position.";
  else if (short >= 0)
    advice =
      world.sectors[short] +
      " looks weak " +
      horizon +
      ". Review the short cost and margin before trading.";
  else if (insider || quality)
    advice = "No sector has a strong enough signal to buy. Keep cash on hand.";
  return { forecasts, advice, insider, quality, daysLeft, trainingLeft };
}
