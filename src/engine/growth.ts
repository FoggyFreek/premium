import type { Game } from "./model";
import world from "../config/world.json";

export const officeBenefits = [
  "Talent 4 across all teams, including analysts and developers.",
  "Fraud investigators start at skill 4.5.",
  "Technical college graduates start at skill 4 in Product & ICT.",
  "Analysts start at skill 4. Shared offices cut general overhead by 25%.",
];

export function hireSkill(g: Game, team: number) {
  if (g.day >= g.growthStart) {
    if (g.office === 3 && team === 3) return 4;
    if (g.office === 1 && team === 2) return 4.5;
    if (g.office === 2 && team === world.teams.indexOf("Product & ICT"))
      return 4;
  }
  return world.cities[g.office].talent;
}

export function overhead(g: Game) {
  if (g.day < g.growthStart) return g.p.overhead;
  const scale = Math.min(1, Math.max(0, g.annual) / 5e6);
  return g.p.overhead * (0.25 + 0.75 * scale) * (g.office === 3 ? 0.75 : 1);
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
  return Math.min(30, 3 * (year - 4)) + (exposed ? 30 : 0);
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
