import {
  alerts,
  causeMeasures,
  diagnose,
  focusFilters,
  focusLabel,
  jointFocus,
  monthOf,
  needsMart,
  needsGroups,
  runningStudies,
  sameFocus,
  sameStudy,
  studyMetrics,
  timeline,
  type Finding,
  type Study,
} from "./analytics";
import { world } from "./core";
import { benchmarkUntil, costCycle } from "./bookRisk";
import { introLine } from "./growth";
import type { ActionOf, Game } from "./model";
import { LOCAL_PRICING, measureById, REGIONAL_PRICING } from "./risk";
import { provinceGap } from "./pricingResearch";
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

// A confirmed finding supplies the evidence. Further studies compare specific
// ways to address it, using the original metric, population and report months.
export function researchOptions(g: Game, study: Study) {
  if (!study.done || study.result?.kind !== "cause") return [];
  if (study.result.measures.includes(REGIONAL_PRICING))
    return g.unlocked.includes(REGIONAL_PRICING) &&
      !g.unlocked.includes(LOCAL_PRICING) &&
      !g.studies.some((s) => !s.done && s.topic === LOCAL_PRICING)
      ? [measureById.get(LOCAL_PRICING)!]
      : [];
  if (study.topic === LOCAL_PRICING) return [];
  const { line, segment, peril } = study.focus;
  return causeMeasures(line, segment, peril, study.metric).filter(
    (m) =>
      !g.unlocked.includes(m.id) &&
      !g.studies.some((s) => !s.done && s.topic === m.id),
  );
}

export function researchOrder(s: Study, topic: string): ActionOf<"study"> {
  const { focus, metric, from, to } = s;
  return { kind: "study", focus, metric, from, to, topic };
}

export function startStudy(g: Game, a: ActionOf<"study">): boolean {
  const { p } = g;
  const { focus, metric } = a;
  const analysts = g.teams[3].count,
    running = runningStudies(g);
  if (
    (a.intro && (focus.line < 0 || focus.line !== introLine(g))) ||
    (a.topic !== undefined &&
      (a.intro ||
        !g.studies.some(
          (s) =>
            sameStudy(a, s) &&
            researchOptions(g, s).some(
              (m) =>
                m.id === a.topic && (!needsMart(m) || hasFeature(g, "mart")),
            ),
        ))) ||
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
    focus.line >= world.lines.length ||
    a.from > a.to ||
    a.to > monthOf(g.day) ||
    running.some((s) => s.metric === metric && sameFocus(s.focus, focus))
  )
    return false;
  if (p.studyFee) cost(g, p.studyFee, "studies");
  g.studies.push({
    id: ++g.serial,
    intro: a.intro,
    topic: a.topic,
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

function pricingFinding(g: Game, s: Study): Finding | undefined {
  if (
    s.intro ||
    s.topic ||
    g.unlocked.includes(REGIONAL_PRICING) ||
    !focusFilters(s.focus).province?.length
  )
    return;
  const months = timeline(g).filter((m) => m.m >= s.from && m.m <= s.to);
  const gap = provinceGap(months, s.focus, s.metric);
  if (!gap) return;
  const metric = studyMetrics.find((m) => m.id === s.metric)!.label;
  const high = world.cities[gap.high].name,
    low = world.cities[gap.low].name;
  return {
    kind: "cause",
    ratio: null,
    measures: [REGIONAL_PRICING],
    text:
      gap.excess === null
        ? `${metric} was higher in ${high} than in ${low}.`
        : `${metric} was ${gap.excess}% higher in ${high} than in ${low}.`,
  };
}

// Each investigation can contribute at most one discovery.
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
      : s.topic
        ? {
            kind: "cause",
            ratio: null,
            measures: [s.topic],
            text: "Compare the new measure’s benefits and costs before adding it to your terms.",
          }
        : (pricingFinding(g, s) ??
          diagnose(g, s, hasFeature(g, "segments"), hasFeature(g, "mart")));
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
        (s.topic || found.includes(REGIONAL_PRICING)
          ? "Measure discovered · " +
            measureById.get(s.topic ?? REGIONAL_PRICING)!.name +
            " · "
          : s.result.kind === "intro"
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
      // Keep the only route to the second pricing discovery available.
      if (
        !g.unlocked.includes(LOCAL_PRICING) &&
        s.result?.measures.includes(REGIONAL_PRICING)
      )
        return true;
      // A busy analyst desk must not evict an active cost benchmark.
      const cycle = costCycle(g, s.focus.line);
      return !!cycle && benchmarkUntil(s, cycle.start) > g.day;
    });
}
