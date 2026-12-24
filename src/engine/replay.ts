import { create, type Action } from "./model";
import { tick } from "./tick";
import { act } from "./actions";
import type { Params } from "./core";

export interface Playtest {
  seed: number;
  campaign?: ReturnType<typeof create>["campaign"];
  initial?: Params;
  day: number;
  logs: Array<{
    day: number;
    kind: string;
    ms?: number;
    action?: Action;
    screen?: number;
  }>;
}
export function replay(run: Playtest) {
  const g = create(run.seed, run.initial);
  g.campaign = run.campaign ?? null;
  function advance(to: number) {
    if (!Number.isSafeInteger(to) || to < g.day || to > 365 * 100)
      throw Error("Invalid day in playtest");
    while (g.day < to) {
      if (g.office < 0 || g.ending)
        throw Error("Playtest does not match the engine at day " + g.day);
      tick(g);
    }
  }
  for (const entry of run.logs) {
    if (entry.kind !== "decision" || !entry.action) continue;
    advance(entry.day);
    act(g, entry.action);
  }
  advance(run.day);
  return g;
}
