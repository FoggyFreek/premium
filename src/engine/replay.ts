import { create, type Action, type Params } from "./model";
import { tick } from "./tick";
import { act } from "./actions";

export interface Playtest {
  seed: number;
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
