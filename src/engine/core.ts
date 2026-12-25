// The bottom of the engine: config data, seeded randomness and small numeric
// helpers. Imports no other engine module.
import balance from "../../balance.json";
import world from "../config/world.json";
import events from "../config/events.json";
import type { Game } from "./model";
export { balance, world, events };

export type Params = Record<string, number>;
export const defaults: Params = Object.fromEntries(
  Object.entries(balance.values).map(([k, v]) => [k, v.start]),
);
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(n, b));
export function random(g: { rng: number }) {
  let x = g.rng | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  g.rng = x >>> 0;
  return g.rng / 4294967296;
}
export function normal(g: { rng: number }) {
  return (
    Math.sqrt(-2 * Math.log(random(g))) * Math.cos(2 * Math.PI * random(g))
  );
}
// Restart independent streams so changes in book size cannot reroll external events.
export function stream(g: Game, channel: number, entity = 0) {
  g.rng = streamSeed(g, channel, entity);
}
export function streamSeed(
  g: Pick<Game, "seed" | "day">,
  channel: number,
  entity: number,
) {
  let x =
    g.seed ^
    Math.imul(g.day, 0x9e3779b1) ^
    Math.imul(channel, 0x85ebca6b) ^
    Math.imul(entity, 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return x ^ (x >>> 16) || 1;
}
