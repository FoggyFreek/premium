import { schedule } from "../../engine/coverage";
import { clamp, market, type Game } from "../../engine/model";
import { productLimits } from "../../engine/productLimits";

// Demand compares the base premium with today's rival average. Keep the
// configured tariff used to generate those rivals independent of the draft.
export function openingSchedule(g: Game, line: number) {
  const { min, max } = productLimits(line).rate;
  return {
    ...schedule(g.p, line),
    base: clamp(Math.round(market(g, line)), min, max),
  };
}
