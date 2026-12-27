import { create, type Action } from "./model";
import { tick } from "./tick";
import { act } from "./actions";
import { rankedParams } from "./campaign";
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
// Historical playtests can contain refused attempts. Ranked score logs contain
// only accepted decisions, so any refusal there means the replay diverged.
export function replay(run: Playtest, { strict = false } = {}) {
  const initial =
    run.initial ??
    (run.campaign?.mode === "ranked"
      ? rankedParams(run.campaign.years)
      : undefined);
  const g = create(run.seed, initial);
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
  for (const [i, entry] of run.logs.entries()) {
    if (entry.kind !== "decision" || !entry.action) continue;
    advance(entry.day);
    const accepted = act(g, entry.action);
    if (strict && !accepted)
      throw Error(
        `Decision ${i + 1} (${entry.action.kind}) refused on day ${g.day}`,
      );
  }
  advance(run.day);
  return g;
}
