import { act } from "../../engine/actions";
import type { Game } from "../../engine/model";
import { metric } from "./metrics";
import type { Lesson, Step } from "./lessons";
import { tick } from "../../engine/tick";
import { nextDay } from "./scenario";

// `since` is the day a step began.
export const stepDone = (g: Game, step: Step, since: number) =>
  step.done
    ? step.done(g)
    : step.days !== undefined && g.day >= since + step.days;

// Always include the debrief and the end of the forecast. Steps that wait
// for a condition can finish on any day, as can a solvency review.
export function sampleDays(lesson: Lesson) {
  const c = lesson.compare;
  if (!c || c.daily || lesson.steps.some((s) => s.days && s.done)) return 1;
  const duration = lesson.steps.reduce((sum, s) => sum + (s.days ?? 0), 0);
  let every = Math.max(1, Math.round(c.days / 40));
  while (c.days % every || duration % every) every--;
  return every;
}
type Trace = { values: number[]; day: number; ending: string };

// Play one side of a comparison. With `steps` the lesson's own answers are
// given as soon as each step asks for them. Without, nobody intervenes.
// Leave out `days` to stop when the lesson is finished.
export function play(lesson: Lesson, g: Game, steps: boolean, days?: number) {
  const m = metric(lesson.compare?.metric ?? lesson.stats[0]);
  const first = g.day,
    base = m.total ? m.value(g) : 0,
    limit = days ?? 1000,
    every = sampleDays(lesson),
    values = [m.value(g) - base];
  let step = 0,
    since = g.day,
    asked = -1,
    refused = "";
  function advance() {
    while (steps && step < lesson.steps.length) {
      const s = lesson.steps[step];
      if (!s.click && !s.visit && !stepDone(g, s, since)) {
        if (asked === step || !s.solve) return;
        asked = step;
        for (const a of s.solve(g))
          if (!act(g, a)) refused ||= JSON.stringify(a);
        if (!stepDone(g, s, since)) return;
      }
      step++;
      since = g.day;
    }
  }
  advance();
  while (
    g.day < first + limit &&
    !g.ending &&
    (days !== undefined || step < lesson.steps.length)
  ) {
    if (steps && lesson.messages?.includes("emergency")) tick(g);
    else nextDay(g);
    advance();
    if ((g.day - first) % every === 0 || g.ending)
      values.push(m.value(g) - base);
  }
  return {
    trace: { values, day: g.day - first, ending: g.ending } as Trace,
    finished: step === lesson.steps.length,
    step,
    refused,
  };
}

export type Dataset = { without: Trace; with: Trace };
const rounded = (t: Trace): Trace => ({
  ...t,
  values: t.values.map((v) =>
    Math.abs(v) >= 1000 ? Math.round(v) : Math.round(v * 100) / 100,
  ),
});
// Both sides start from the same company on the same day.
export function compare(lesson: Lesson): Dataset {
  const g = lesson.build(),
    twin = structuredClone(g),
    { days } = lesson.compare!;
  return {
    without: rounded(play(lesson, twin, false, days).trace),
    with: rounded(play(lesson, g, true, days).trace),
  };
}
