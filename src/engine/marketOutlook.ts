import { costPressure, economicYear } from "./economy";
import { cycleWave, marketLevel, tightness } from "./marketCycle";
import type { Game } from "./model";
import { marketBase } from "./formulas";
import { skill } from "./state";
import { clamp, world } from "./core";

// Benchmark rates before the rivals' own reaction to the player. Both the
// opening market and every published year are public, so anyone can see them.
export function benchmark(g: Game, line: number, day = g.day) {
  const period = Math.max(0, Math.min(g.period, Math.floor((day - 1) / 365)));
  return marketBase(g.p, g.seed, line, period, day);
}

/** Change in the benchmark over the past year, as a fraction. */
export const yearlyChange = (g: Game, line: number) =>
  benchmark(g, line) / benchmark(g, line, g.day - 365) - 1;

// Rates against this product's claims costs, relative to an average product in
// the same year. Broad cost inflation hits every product, so without that
// comparison every late market would look soft.
const relativeCosts = (g: Game, line: number) =>
  (1 + costPressure(g, line) / 100) / economicYear(g.seed, g.period).index;
const phaseAt = (room: number) =>
  room > 1.05 ? "Hard" : room < 0.95 ? "Soft" : "Balanced";
export const marketPhase = (g: Game, line: number) =>
  phaseAt(marketLevel(g.p, g.seed, line, g.day) / relativeCosts(g, line));

// How cycles usually continue, per quarter ahead: the weight of today's
// tightness, the weight of last quarter's and the error that remains. Fitted
// by least squares on 30,000 random seeds, products and days. Refit after
// changing the shape of `tightness`.
const typical = [
  [1, 0, 0],
  [1.883, -0.963, 0.036],
  [2.519, -1.749, 0.099],
  [2.846, -2.272, 0.174],
  [2.875, -2.52, 0.245],
  [2.673, -2.539, 0.302],
  [2.331, -2.403, 0.338],
  [1.919, -2.173, 0.355],
  [1.47, -1.879, 0.359],
];
const quarter = 365 / 4;
export const forecastDays = 2 * 365;
// Four in five outcomes of a normal error land within this many deviations.
const likely = 1.28;

// The free forecast reads published rates only, so an unusual turn can
// surprise it. Analysts close part of the remaining gap to the real path and
// narrow the band by the same share, which keeps the band equally reliable.
const analystInsight = (g: Game) => clamp(0.15 * skill(g, 3), 0, 0.75);
function expectedCycle(g: Game, line: number, days: number) {
  const step = Math.min(typical.length - 1, days / quarter),
    i = Math.min(typical.length - 2, Math.floor(step));
  const [now, before, error] = typical[i].map(
    (v, k) => v + (step - i) * (typical[i + 1][k] - v),
  );
  const insight = analystInsight(g);
  const usual =
    now * tightness(g.seed, line, g.day) +
    before * tightness(g.seed, line, g.day - quarter);
  const mean =
    insight && days
      ? usual + insight * (tightness(g.seed, line, g.day + days) - usual)
      : usual;
  return { mean: clamp(mean, -1, 1), error: (1 - insight) * error };
}

/** Expected market level and likely range, before general inflation. */
export function rateForecast(g: Game, line: number, days: number) {
  const { mean, error } = expectedCycle(g, line, days);
  const level = (tight: number) => 1 + (g.p.cycle ?? 0) * clamp(tight, -1, 1);
  return {
    days,
    level: level(mean),
    low: level(mean - likely * error),
    high: level(mean + likely * error),
  };
}

/** Where rates are heading over the next half year, or null in a flat world. */
export function marketDirection(g: Game, line: number) {
  if (!g.p.cycle) return null;
  const next = rateForecast(g, line, 2 * quarter).level;
  return next < marketLevel(g.p, g.seed, line, g.day) ? "Falling" : "Rising";
}

// An even spread of the cycles `tightness` can draw.
const possibleCycles = Array.from({ length: 6 * 32 * 12 }, (_, i) => ({
  length: 4.5 + (3 * ((i % 6) + 0.5)) / 6,
  phase: ((Math.floor(i / 6) % 32) + 0.5) / 32,
  ripple: (Math.floor(i / 192) + 0.5) / 12,
}));

/**
 * Chance of each phase after a number of days, at today's claims costs. It
 * counts what follows in every possible cycle that fits the published rates of
 * today and last quarter. Cycles linger near their peaks, so a normal error
 * around the forecast would overstate the flat phase.
 */
export function phaseOdds(g: Game, line: number, days: number) {
  const now = tightness(g.seed, line, g.day),
    rise = now - tightness(g.seed, line, g.day - quarter);
  const insight = analystInsight(g),
    actual = insight && tightness(g.seed, line, g.day + days);
  const cycle = g.p.cycle ?? 0,
    costs = relativeCosts(g, line);
  const odds = { Hard: 0, Balanced: 0, Soft: 0 };
  let total = 0;
  for (const { length, phase, ripple } of possibleCycles) {
    const wave = (day: number) => cycleWave(day / 365, length, phase, ripple);
    const start = wave(0);
    // The fixed part of a cycle explains at most a quarter point.
    const excess = Math.max(0, Math.abs(now - start) - 0.25),
      mismatch = rise - (start - wave(-quarter));
    const fit =
      Math.exp(-(excess ** 2 + mismatch ** 2) / (2 * 0.02 ** 2)) + 1e-12;
    const usual = now + wave(days) - start;
    const later = usual + insight * (actual - usual);
    odds[phaseAt((1 + cycle * later) / costs)] += fit;
    total += fit;
  }
  for (const phase of ["Hard", "Balanced", "Soft"] as const)
    odds[phase] /= total;
  return odds;
}

/** Largest moves for the annual headline, or null in a flat market. */
export function marketMovers(g: Game) {
  const moves = world.lines
    .map((name, line) => ({
      name,
      change: Math.round(100 * yearlyChange(g, line)),
    }))
    .sort((a, b) => b.change - a.change);
  const top = moves[0],
    bottom = moves[moves.length - 1];
  return top.change === bottom.change ? null : { top, bottom };
}
