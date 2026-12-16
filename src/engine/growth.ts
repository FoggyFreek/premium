import type { Game } from "./model";
import { hrSupport, hrTeam } from "./hr";
import world from "../config/world.json";

export const officeBenefits = [
  "Talent 4 across all teams, including analysts and developers.",
  "Claims handlers and fraud investigators start at skill 5.",
  "Product & ICT starts at skill 5 and delivers 20% more developer-weeks.",
  "Analysts start at skill 5. Studies take 35% less time. Shared offices cut general overhead by 50%.",
];

export function hireSkill(g: Game, team: number, hires = 1) {
  if (g.day >= g.growthStart) {
    if (g.office === 3 && team === 3) return 5;
    if (g.office === 1 && (team === 1 || team === 2)) return 5;
    if (g.office === 2 && team === world.teams.indexOf("Product & ICT"))
      return 5;
  }
  const bonus = team === hrTeam ? 0 : hrSupport(g, hires);
  return Math.min(5, world.cities[g.office].talent + bonus);
}

export function overhead(g: Game) {
  if (g.day < g.growthStart) return g.p.overhead;
  const scale = Math.min(1, Math.max(0, g.annual) / 5e6);
  return g.p.overhead * (0.25 + 0.75 * scale) * (g.office === 3 ? 0.5 : 1);
}

// Concentrated marketing for small catalogues. Count the quoted line once,
// even when previewing an unpublished product in the pricing screen.
export function specialist(g: Game, line: number) {
  if (g.day < g.growthStart) return 0;
  let others = 0;
  for (let i = 0; i < g.products.length; i++) {
    if (i !== line && g.products[i] && ++others >= 3) return 0;
  }
  return others < 2 ? 0.11 : 0.055;
}

// Two lines face extra replacement costs for a two-year cycle. Keep the
// schedule independent of player actions and of the claims random stream.
export function costPressure(g: Game, line: number, year = g.period) {
  if (g.day < g.growthStart || year < 5) return 0;
  const cycle = Math.floor((year - 5) / 2);
  const first = ((g.seed >>> 0) + cycle * 3) % world.lines.length;
  const exposed = line === first || line === (first + 5) % world.lines.length;
  // Broad inflation continues through year 20, with steeper rotating shocks after year 10.
  return Math.min(60, 4 * (year - 4)) + (exposed ? (year >= 10 ? 40 : 30) : 0);
}

export function introLine(g: Game) {
  if (
    g.day < g.growthStart ||
    g.day < 30 ||
    g.unlocked.length ||
    g.studies.some((s) => s.intro)
  )
    return -1;
  let best = -1;
  g.lines.forEach((l, i) => {
    if (
      g.products[i] &&
      l.active > 0 &&
      (best < 0 || l.active > g.lines[best].active)
    )
      best = i;
  });
  return best;
}
