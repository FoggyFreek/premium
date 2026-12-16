import { random } from "../../engine/model";
import { familyIndex, type Republic } from "../../engine/republic";
import { type Stat, footprint } from "./statistics";

// Dot density: each dot stands for a fixed number of incidents (or residents).
const units = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const dotCaches = new WeakMap<Republic, Map<string, { xy: Float32Array; unit: number }>>();
export function dots(rep: Republic, stat: Stat, t: number) {
  let dotCache = dotCaches.get(rep);
  if (!dotCache) dotCaches.set(rep, dotCache = new Map());
  const key = rep.seed + ":" + stat + ":" + t;
  let hit = dotCache.get(key);
  if (hit) return hit;
  const count = (s: number) =>
    stat === "population" ? rep.popAt(s, t) : rep.counts[familyIndex[stat]][s][t];
  const total = rep.sites.reduce((n, s) => n + count(s.id), 0);
  const unit = units.find((u) => total / u <= 2600) ?? 20000;
  const gen = { rng: (rep.seed ^ Math.imul(t + 1, 0x27d4eb2d) ^ stat.length * 7919) >>> 0 || 1 };
  const xy: number[] = [];
  for (const s of rep.sites) {
    const exact = count(s.id) / unit,
      n = Math.floor(exact) + (random(gen) < exact % 1 ? 1 : 0),
      r = footprint(s);
    for (let k = 0; k < n; k++) {
      const d = r * Math.sqrt(random(gen)),
        a = random(gen) * Math.PI * 2;
      xy.push(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d * 0.8);
    }
  }
  hit = { xy: Float32Array.from(xy), unit };
  dotCache.set(key, hit);
  if (dotCache.size > 80) dotCache.delete(dotCache.keys().next().value!);
  return hit;
}
