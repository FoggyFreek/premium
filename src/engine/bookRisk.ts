import {
  blank,
  lineTotal,
  M,
  monthOf,
  sameFocus,
  type Study,
} from "./analytics";
import { clamp, streamSeed } from "./core";
import type { Game } from "./model";
import { PERILS } from "./risk";

// Local to the product. Opening a line late, closing it or moving a review
// cannot reroll the market. Pressure rises, holds, then recedes before the
// next peril takes its turn. Never advance the game's random generator.
export function costCycle(g: Game, line: number) {
  if (line < 0 || g.day <= 3 * 365 || !g.p.trendStrength) return;
  const key = streamSeed({ seed: g.seed, day: 0 }, 15, line) >>> 0;
  const first = 3 * 365 + 1 + (key % 730);
  if (g.day < first) return;
  const round = Math.floor((g.day - first) / 1095);
  const start = first + round * 1095;
  const age = g.day - start;
  if (age >= 730) return;
  const peril = ((key >>> 16) + round) % PERILS;
  const extra =
    0.6 *
    clamp(g.p.trendStrength, 0, 1.5) *
    Math.min(1, age / 365, (730 - age) / 182);
  return { line, peril, start, extra };
}

// A recent whole-line severity study gives claims handlers a current cost
// benchmark. A report without enough observations cannot supply one.
export function benchmarkUntil(s: Study, start: number) {
  return s.done &&
    !s.intro &&
    s.metric === "severity" &&
    s.result?.ratio != null &&
    s.day >= start &&
    s.to >= monthOf(start) &&
    s.to === monthOf(s.day) &&
    s.from >= monthOf(start) &&
    sameFocus(s.focus, blank(s.focus.line))
    ? s.due + 365
    : 0;
}

function lineBenchmark(g: Game, line: number, start: number) {
  return g.studies.reduce(
    (until, s) =>
      s.focus.line === line ? Math.max(until, benchmarkUntil(s, start)) : until,
    0,
  );
}

// Show only a current signal, never next year's peril or the turning date.
export function costWatch(g: Game) {
  return g.lines.flatMap((book, line) => {
    const cycle = costCycle(g, line);
    if (!cycle || !book.active || g.day < cycle.start + 30) return [];
    const to = monthOf(g.day);
    const from = Math.max(monthOf(cycle.start), to - 5);
    let claims = 0;
    for (const m of [...g.months.slice(-6), g.month]) {
      if (m.m < from || m.m > to) continue;
      claims += lineTotal(m, line)[M.claims];
    }
    const until = lineBenchmark(g, line, cycle.start);
    const order = {
      kind: "study",
      focus: blank(line),
      metric: "severity",
      from,
      to,
    } as const;
    return [
      { line, peril: cycle.peril, extra: cycle.extra, claims, until, order },
    ];
  });
}

// Delegated handlers use their own partner review. Our team can use either
// source for that book. Only the extra cost can be reduced, never the base.
export function ordinaryPressure(
  g: Game,
  line: number,
  partner?: number,
  delegated = false,
) {
  const cycle = costCycle(g, line);
  if (!cycle) return;
  const review =
    partner === undefined ? undefined : g.offers[partner].reviews.at(-1);
  const current =
    review && review.day >= cycle.start && g.day < review.day + 365;
  const studied =
    !delegated &&
    g.teams[1].count &&
    lineBenchmark(g, line, cycle.start) > g.day;
  return {
    peril: cycle.peril,
    factor: 1 + cycle.extra * (current || studied ? 0.3 : 1),
  };
}

export function reviewCredit(g: Game, id: number) {
  const o = g.offers[id],
    review = o.reviews.at(-1);
  if (
    !o.deal.renewal ||
    !review ||
    review.day <= 3 * 365 ||
    g.day >= review.day + 365
  )
    return 0;
  return review.combined >= 95 ? 10 : 5;
}
