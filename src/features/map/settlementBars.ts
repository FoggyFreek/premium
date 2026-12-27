import { world, type Game } from "../../engine/model";
import type { Site } from "../../engine/republic";

export function policyBars(g: Game, sites: Site[], policyLine = -1) {
  const counts = sites.map(() => 0);
  const byLine = sites.map(() => world.lines.map(() => 0));
  for (const id of g.book) {
    const { site, count, line } = g.agents[id];
    if (policyLine < 0 || policyLine === line) counts[site] += count;
    byLine[site][line] += count;
  }
  // Village policies appear in tooltips but don't set the scale for towns and cities.
  let max = 0;
  for (const site of sites) {
    if (site.kind !== "village") max = Math.max(max, counts[site.id]);
  }
  return { counts, byLine, max };
}
