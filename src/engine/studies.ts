import {
  LINES,
  alerts,
  diagnose,
  focusFilters,
  focusLabel,
  jointFocus,
  monthOf,
  needsGroups,
  runningStudies,
  sameFocus,
  timeline,
  type Study,
} from "./analytics";
import { world } from "./core";
import { benchmarkUntil, costCycle } from "./bookRisk";
import { introLine } from "./growth";
import type { ActionOf, Game } from "./model";
import { cost, news, reput } from "./posting";
import { analysisPaused, dataDown } from "./systemStatus";
import { focusReady, hasFeature, studyDays, studySlots } from "./systems";

export function createStudies() {
  return {
    flagged: [] as string[],
    studies: [] as Study[],
    unlocked: [] as string[],
    insights: 0,
    measureLog: [] as { day: number; line: number; id: string; on: boolean }[],
  };
}

export function startStudy(g: Game, a: ActionOf<"study">): boolean {
  const { p } = g;
  const { focus, metric } = a;
  const analysts = g.teams[3].count,
    running = runningStudies(g);
  if (
    (a.intro && (focus.line < 0 || focus.line !== introLine(g))) ||
    !analysts ||
    dataDown(g) ||
    !focusReady(g, focus) ||
    (jointFocus(focus) &&
      needsGroups(focusFilters(focus)) &&
      [...g.months, g.month].some(
        (m) => m.m >= a.from && m.m <= a.to && m.groups === undefined,
      )) ||
    running.length >= studySlots(g) ||
    g.cash < p.studyFee ||
    focus.line < -1 ||
    focus.line >= LINES ||
    a.from > a.to ||
    a.to > monthOf(g.day) ||
    running.some((s) => s.metric === metric && sameFocus(s.focus, focus))
  )
    return false;
  if (p.studyFee) cost(g, p.studyFee, "studies");
  g.studies.push({
    id: ++g.serial,
    intro: a.intro,
    focus: structuredClone(focus),
    metric,
    from: a.from,
    to: a.to,
    day: g.day,
    due: g.day + studyDays(g),
    done: false,
  });
  news(g, "Data room · Analysts start a study");
  return true;
}

// Analysts flag products whose claims run above the pricing basis.
export function flagLossTrends(g: Game) {
  if (!g.teams[3].count || dataDown(g)) return;
  g.lines.forEach((book, line) => {
    const cycle = costCycle(g, line);
    if (
      cycle &&
      book.active &&
      g.day >= cycle.start + 30 &&
      monthOf(g.day) === monthOf(cycle.start + 30)
    )
      news(
        g,
        "Data room · " +
          world.lines[line] +
          " · Rising costs. Review average claims and partner books.",
      );
  });
  const open = alerts(g, timeline(g));
  for (const x of open) {
    const key = x.line + ":" + x.metric;
    if (!g.flagged.includes(key))
      news(
        g,
        "Data room · " +
          world.lines[x.line] +
          " " +
          (x.metric === "frequency"
            ? "claim frequency"
            : x.metric === "severity"
              ? "average claim"
              : "loss ratio") +
          " " +
          Math.round(100 * (x.ratio - 1)) +
          "% above the pricing basis",
      );
  }
  g.flagged = open.map((x) => x.line + ":" + x.metric);
}

// Finished studies report back; a root cause unlocks its risk measures.
export function advanceStudies(g: Game) {
  let slots = analysisPaused(g) ? 0 : studySlots(g);
  for (const s of g.studies) {
    if (!s.done && slots-- <= 0) {
      s.due++;
      continue;
    }
    if (s.done || s.due > g.day) continue;
    s.done = true;
    s.result = s.intro
      ? {
          kind: "intro",
          ratio: null,
          measures: ["proof-" + s.focus.line],
          text: "The desk reviewed your application process. Require proof of purchase on new and renewed policies to deter inflated claims. Future studies use your claims history to identify specific risks.",
        }
      : diagnose(g, s, hasFeature(g, "segments"), hasFeature(g, "mart"));
    // Only a new discovery counts as insight; repeat findings unlock nothing.
    const found = s.result.measures.filter((id) => !g.unlocked.includes(id));
    if (found.length) {
      g.insights++;
      reput(g, g.p.insight);
      g.unlocked.push(...found);
    }
    news(
      g,
      "Data room · " +
        (s.result.kind === "intro"
          ? "First review complete · Proof of purchase available for "
          : s.result.kind === "cause"
            ? "Root cause found: "
            : s.result.kind === "deeper"
              ? "Analysts suggest a closer look: "
              : "Study closed: ") +
        focusLabel(s.focus),
    );
  }
  const done = g.studies.filter((s) => s.done);
  if (done.length > 40)
    g.studies = g.studies.filter((s) => {
      if (!s.done || done.indexOf(s) >= done.length - 40) return true;
      // A busy analyst desk must not evict an active cost benchmark.
      const cycle = costCycle(g, s.focus.line);
      return !!cycle && benchmarkUntil(s, cycle.start) > g.day;
    });
}
