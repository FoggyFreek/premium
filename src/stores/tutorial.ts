import { useSyncExternalStore } from "react";
import type { Action, Game } from "../engine/model";
import { lessonById, lessons, type Lesson } from "../lib/tutorial/lessons";
import { metric } from "../lib/tutorial/metrics";
import { sampleDays, stepDone } from "../lib/tutorial/play";
import {
  changeSpeed,
  game,
  go,
  leaveVisit,
  plannedWorkforce,
  screen,
  speed,
  subscribe as watchGame,
  visitCompany,
  visiting,
} from "./game";
import { messageNames } from "./messages";

const key = "premium:tutorial:1";
function readDone(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(stored) ? stored.filter((id) => lessonById(id)) : [];
  } catch {
    return [];
  }
}
export type Session = {
  attempt: number;
  lesson: Lesson;
  retry?: boolean;
  step: number;
  // The day the current step and the lesson began.
  since: number;
  first: number;
  // Opening values of the lesson's metrics, and the player's own chart line.
  opening: number[];
  trace: number[];
  state: "playing" | "failed" | "complete";
};
let done = readDone();
let session: Session | undefined;
let revision = 0;
const listeners = new Set<() => void>();
function publish() {
  revision++;
  listeners.forEach((f) => f());
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export const tutorialState = () => ({ session, done });
export function useTutorial() {
  useSyncExternalStore(subscribe, () => revision);
  return tutorialState();
}

const fastForward = 40;
const chartValue = (s: Session, g: Game) =>
  metric(s.lesson.compare!.metric).value(g);

export function startLesson(id: string) {
  const lesson = lessonById(id);
  if (!lesson) return;
  const g = lesson.build();
  session = undefined;
  const allowed = lesson.messages ?? [];
  visitCompany(
    g,
    // Only the events this lesson is about may stop the clock.
    new Set(
      [...messageNames.keys()].filter(
        (kind) =>
          !allowed.includes(kind) &&
          !(kind.startsWith("request:") && allowed.includes("emergency")),
      ),
    ),
    acceptsDecision,
  );
  session = {
    attempt: revision + 1,
    lesson,
    step: 0,
    since: g.day,
    first: g.day,
    opening: lesson.stats.map((id) => metric(id).value(g)),
    trace: [],
    state: "playing",
  };
  if (lesson.compare) session.trace.push(chartValue(session, g));
  publish();
}
export const restartLesson = () => session && startLesson(session.lesson.id);
export function nextLesson(id: string) {
  const at = lessons.findIndex((l) => l.id === id);
  return lessons[at + 1];
}
export function leaveTutorial() {
  if (!session) return;
  session = undefined;
  leaveVisit();
  publish();
}

// Check decisions before spending lesson funds, signing or changing a product.
function acceptsDecision(action: Action) {
  const s = session;
  if (!s || s.state !== "playing") return true;
  const ok = currentStep(s).accepts?.(game, action) ?? true;
  const retry = !ok;
  if (Boolean(s.retry) !== retry) {
    s.retry = retry;
    publish();
  }
  return ok;
}

// Manual confirmation and automatic progress use the same game-state check.
export function completeStep() {
  if (!session || session.state !== "playing") return;
  const s = session;
  const step = currentStep(s);
  if (step.visit || step.click) {
    if (step.screen !== undefined && screen !== step.screen) return;
  } else if (!stepDone(plannedWorkforce(game), step, s.since)) {
    s.retry = true;
    publish();
    return;
  }
  s.retry = false;
  s.step++;
  s.since = game.day;
  if (s.step === s.lesson.steps.length) {
    s.state = "complete";
    if (!done.includes(s.lesson.id)) {
      done = [...done, s.lesson.id];
      try {
        localStorage.setItem(key, JSON.stringify(done));
      } catch {
        // Progress is a convenience. The lesson itself is unaffected.
      }
    }
  }
  if (speed) changeSpeed(0);
  if (currentStep(s)?.activity) showStep();
  publish();
  // The next step may already be satisfied.
  check();
}
export const currentStep = (s: Session) => s.lesson.steps[s.step];
export function showStep() {
  const step = session && currentStep(session);
  if (step?.screen !== undefined && screen !== step.screen) go(step.screen);
}
export function playOn() {
  if (speed) return changeSpeed(0);
  const step = session && currentStep(session);
  if (step?.activity && step.days) {
    showStep();
    // Give even a single month enough time for players to follow the map.
    changeSpeed(Math.min(24, Math.round(step.days / 4)));
  } else changeSpeed(fastForward);
}

function check() {
  const s = session;
  if (!s) return;
  // Another company is on screen again.
  if (!visiting()) {
    session = undefined;
    publish();
    return;
  }
  if (s.lesson.compare) {
    const { days } = s.lesson.compare;
    const passed = game.day - s.first,
      every = sampleDays(s.lesson);
    if (
      passed <= days &&
      (passed === s.trace.length * every ||
        (game.ending && passed > 0 && s.state === "playing"))
    )
      s.trace.push(chartValue(s, game));
  }
  if (s.state !== "playing") return;
  const preview = plannedWorkforce(game);
  if (game.ending) {
    s.state = "failed";
    publish();
    return;
  }
  // A player can undo an earlier setting (for instance dismissing a handler
  // while hiring HR). Recheck this sequence up to the start of playback.
  // Once days pass, normal turnover and expiring policies are outcomes.
  if (game.day === s.since) {
    for (let i = s.step - 1; i >= 0; i--) {
      const prior = s.lesson.steps[i];
      if (prior.days) break;
      if (prior.solve && prior.done && !prior.done(preview)) {
        s.step = i;
        s.retry = true;
        if (speed) changeSpeed(0);
        showStep();
        publish();
        return;
      }
    }
  }
  const step = currentStep(s);
  const reached =
    !step.visit &&
    !step.click &&
    !step.confirm &&
    stepDone(preview, step, s.since);
  if (reached) completeStep();
}
watchGame(check);
