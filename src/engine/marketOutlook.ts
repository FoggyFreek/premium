import { costPressure, economicYear } from "./economy";
import { marketLevel } from "./marketCycle";
import type { Game } from "./model";
import { marketBase } from "./formulas";
import { skill } from "./state";
import { normal, world } from "./core";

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
export function marketRoom(g: Game, line: number) {
  const costs =
    (1 + costPressure(g, line) / 100) / economicYear(g.seed, g.period).index;
  return marketLevel(g.p, g.seed, line, g.day) / costs;
}
export function marketPhase(g: Game, line: number) {
  const room = marketRoom(g, line);
  return room > 1.05 ? "Hard" : room < 0.95 ? "Soft" : "Balanced";
}

// Analysts carry forward the published rate. They cannot see the next
// economic turn. The error is fixed for a quarter and shrinks with skill.
export function rateOutlook(g: Game, line: number) {
  const quality = skill(g, 3);
  if (quality <= 0) return null;
  const quarter = Math.floor(g.day / 91);
  const rng = {
    rng:
      (g.seed ^
        Math.imul(quarter + 1, 0x85ebca6b) ^
        Math.imul(line + 1, 0xc2b2ae35)) >>>
        0 || 1,
  };
  const margin = 0.08 / Math.sqrt(quality);
  const next =
    marketLevel(g.p, g.seed, line, g.day + 365) *
    (1 + economicYear(g.seed, g.period).inflation / 100);
  return {
    change:
      next / marketLevel(g.p, g.seed, line, g.day) -
      1 +
      Math.max(-1.5, Math.min(1.5, normal(rng))) * margin * 0.6,
    margin,
  };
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
