import { create, defaults, type Action, type Params } from "./model";
import { impactHistory } from "./impact";
import { tick } from "./tick";
import { act } from "./actions";
import { createAudit } from "./audit";

export interface Playtest {
  seed: number;
  campaign?: ReturnType<typeof create>["campaign"];
  initial?: Params;
  auditStart?: number;
  growthStart?: number;
  hrStart?: number;
  trainingCapStart?: number;
  skillDecayStart?: number;
  pricingStart?: number;
  impactStart?: number;
  cyberStart?: number;
  backlogStart?: number;
  classicOffers?: boolean;
  interviewVersion?: number;
  storyStart?: number;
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
  const g = create(run.seed, run.initial, run.classicOffers ?? !!run.initial);
  if (run.interviewVersion === 0 || (run.initial && !run.interviewVersion))
    g.interviews = null;
  g.storyStart = run.storyStart ?? (run.interviewVersion === 1 ? Number.MAX_SAFE_INTEGER : 0);
  for (const key of ["campaignCost", "campaignLife", "campaignReach"])
    g.p[key] ??= defaults[key];
  g.campaign = run.campaign ?? null;
  // Exports made before audits existed must replay under their original rules.
  g.audit = createAudit(run.seed, run.auditStart ?? run.day);
  // Saved exports include their initial balance. A bare action list uses
  // today's defaults, including today's pricing and service rules.
  g.growthStart = run.growthStart ?? (run.initial ? run.day + 1 : 0);
  g.hrStart = run.hrStart ?? (run.initial ? run.day + 1 : 0);
  g.trainingCapStart = run.trainingCapStart ?? (run.initial ? run.day + 1 : 0);
  g.skillDecayStart = run.skillDecayStart ?? (run.initial ? run.day + 1 : 0);
  g.pricingStart = run.pricingStart ?? (run.initial ? run.day + 1 : 0);
  g.impactStart = run.impactStart ?? (run.initial ? run.day + 1 : 0);
  g.backlogStart = run.backlogStart ??
    (run.initial || run.logs.some(e => e.action?.kind === "roadmap") ? Number.MAX_SAFE_INTEGER : 0);
  g.cyberStart = run.cyberStart ?? (run.initial ? run.day + 1 : 0);
  g.p.reputationFade ??= defaults.reputationFade;
  function advance(to: number) {
    if (!Number.isSafeInteger(to) || to < g.day || to > 365 * 100)
      throw Error("Invalid day in playtest");
    while (g.day < to) {
      if (g.office < 0 || g.ending)
        throw Error("Playtest does not match the engine at day " + g.day);
      tick(g);
      if (g.day === run.auditStart) g.audit = createAudit(run.seed, g.day);
      if (g.day + 1 === run.impactStart)
        g.impact = impactHistory(g.rd.quarter, g.rep, g.day + 1);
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
