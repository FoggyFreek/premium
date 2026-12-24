import { marketDraw } from "./random";
import type { Params } from "./model";

// Each product moves between soft markets, where insurers compete on price,
// and hard ones, where they restore margins. The path depends only on seed,
// product and date. It uses no game state or random stream, so previews and
// replays can read any day.
/** Market tightness from −1 (soft) to 1 (hard) on a game day. */
export function tightness(seed: number, line: number, day: number): number {
  const state = { rng: seed ^ 0x51c7e3a9 ^ Math.imul(line + 1, 0x9e3779b1) };
  const draw = () => marketDraw(state);
  const years = day / 365,
    length = 4.5 + 3 * draw(),
    phase = draw(),
    ripple = draw(),
    standing = 2 * draw() - 1;
  const turn = (n: number) => Math.sin(2 * Math.PI * n);
  return (
    0.6 * turn(years / length + phase) +
    0.15 * turn((2.3 * years) / length + ripple) +
    // Some worlds stay crowded or neglected in a product for the whole term.
    0.25 * standing
  );
}

/** Factor on the opening market rate before any reaction to the player. */
export const marketLevel = (
  p: Params,
  seed: number,
  line: number,
  day: number,
): number =>
  // Companies saved under an older ruleset keep a flat market.
  1 + (p.cycle ?? 0) * tightness(seed, line, day);
