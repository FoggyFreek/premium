import type { Game } from "./model";
import { totals } from "./campaign";
import world from "../config/world.json";

export type Office = { level: 0 | 1 | 2; opens: number };
export const officeNames = [
  "No office",
  "Sales office",
  "Regional branch",
  "Headquarters",
] as const;
export const access = [0.35, 0.7, 1, 1] as const;
export const constructionDays = [60, 120];
// Cumulative investment in world.cities order. Upgrades pay the difference.
const costs = [
  [0, 100000, 300000],
  [0, 75000, 200000],
  [0, 40000, 100000],
  [0, 60000, 150000],
];
export const officeLevel = (g: Game, area: number) =>
  area === g.office ? 3 : g.offices[area].level;
export const marketAccess = (g: Game, area: number) =>
  access[officeLevel(g, area)];
export const nationalAccess = (g: Game) =>
  world.cities.reduce((n, c, i) => n + c.share * marketAccess(g, i), 0);
export const officeRent = (g: Game, area: number) =>
  g.p.rent *
  (area === g.office
    ? g.p["office" + area]
    : costs[area][g.offices[area].level]);
export const totalRent = (g: Game) =>
  g.offices.reduce((sum, _, area) => sum + officeRent(g, area), 0);

export function officePreview(g: Game, area: number) {
  if (
    g.office < 0 ||
    !Number.isInteger(area) ||
    !g.offices[area] ||
    area === g.office
  )
    return;
  const { level, opens } = g.offices[area];
  if (opens || level === 2) return;
  const next = level === 0 ? 1 : 2;
  const price = costs[area][next] - costs[area][level];
  const days = constructionDays[level];
  const inTime = g.day + days < g.p.years * 365;
  // Construction is expensed on order, so the same earnings cannot fund two
  // sites. Include the open ledger and outstanding claims, excluding trading gains.
  const profit = totals(g).underwriting || 0;
  const shortfall = Math.max(0, price - profit);
  return {
    area,
    level: next,
    price,
    days,
    extraRent: price * g.p.rent,
    inTime,
    profit,
    shortfall,
    canBuild: !g.ending && inTime && profit >= price && g.cash >= price,
  } as const;
}
