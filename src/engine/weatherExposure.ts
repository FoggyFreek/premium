import { clamp, world } from "./core";
import { hazardLines } from "./localRisk";
import type { Game } from "./model";

// Use only contracts in lines this weather event can hit. A large unrelated
// book in the same province does not compete for the same repair capacity.
export function regionalExposure(g: Game, kind: string, area: number) {
  const count = hazardLines(kind).reduce(
    (n, line) => n + g.cube.active[line][area],
    0,
  );
  return count / (world.cities[area].share * g.p.population);
}

// Apply repair cost pressure to severity only. The event calendar, frequency
// and the upper bound used for Poisson thinning remain independent of share.
export function repairFactor(
  g: Game,
  kind: string,
  area: number,
  power: number,
  day = g.day,
) {
  if (day <= 3 * 365 || kind === "theft" || power <= 1.3) return 1;
  const load = clamp((regionalExposure(g, kind, area) - 0.005) / 0.025);
  return (
    1 + 2 * load * clamp((power - 1.3) / 1.2) * clamp((day - 3 * 365) / 365)
  );
}
