import { world, type Game } from "../../engine/model";
import type { Site } from "../../engine/republic";
import { carriers } from "../../engine/rivals";

function summarize(sites: Site[], byLine: number[][], line: number) {
  const counts = byLine.map((row) =>
    line < 0 ? row.reduce((total, n) => total + n, 0) : row[line],
  );
  // Village policies appear in tooltips but don't set the scale for towns and cities.
  let max = 0;
  for (const site of sites) {
    if (site.kind !== "village") max = Math.max(max, counts[site.id]);
  }
  return { counts, byLine, max };
}

const emptyBook = (sites: Site[]) => sites.map(() => world.lines.map(() => 0));

export function policyBars(g: Game, sites: Site[], policyLine = -1) {
  const byLine = emptyBook(sites);
  for (const id of g.book) {
    const { site, count, line } = g.agents[id];
    byLine[site][line] += count;
  }
  return summarize(sites, byLine, policyLine);
}

// Only our issued contracts carry exact group sizes. Project the live insured
// sample, once per household on its main product. Round each slice once so
// filtered totals and the full pie agree, including for non-integral weights.
export function competitorBars(
  g: Game,
  sites: Site[],
  line: number,
  player: ReturnType<typeof policyBars> | null,
) {
  const books = carriers.map(() => emptyBook(sites));
  for (const a of g.agents) {
    if (a.owner > 0 && a.owns[a.line]) books[a.owner - 1][a.site][a.line]++;
  }
  const weight = g.p.population / Math.max(1, g.agents.length);
  const groups = carriers.map(({ rival, name }, index) => {
    const byLine = books[index].map((row) =>
      row.map((n) => Math.round(n * weight)),
    );
    return { owner: rival, name, ...summarize(sites, byLine, line) };
  });
  if (player) groups.unshift({ owner: 0, name: "Your policies", ...player });
  return { groups, max: Math.max(1, ...groups.map((group) => group.max)) };
}

export type Comparison = ReturnType<typeof competitorBars>;
