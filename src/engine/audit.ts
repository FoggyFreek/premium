import { clamp, mood, random, skill, type Game } from "./model";

export const evidenceLabels = {
  misleading: "Applications from misleading sales",
  surcharge: "Applications with age-based surcharges",
  excluded: "Policies refused by blanket exclusions",
  refused: "Valid claims wrongfully refused",
  reserves: "Days with understated reserves",
  insider: "Days earning insider gains",
};
type Evidence = Record<keyof typeof evidenceLabels, number>;
const empty = (): Evidence => ({
  misleading: 0,
  surcharge: 0,
  excluded: 0,
  refused: 0,
  reserves: 0,
  insider: 0,
});
export type AuditReport = {
  from: number;
  day: number;
  evidence: Evidence;
  complaints: number;
  outcome: "Clear" | "Warning" | "Licence revoked";
};
export function createAudit(seed: number, start = 0) {
  return {
    rng: (seed ^ 0x4a73b912) >>> 0 || 1,
    start,
    from: start + 1,
    evidence: empty(),
    reports: [] as AuditReport[],
    pending: false,
  };
}

// A clean file can be inspected. Suspicion alone never substantiates a finding.
export function auditChance(g: Game) {
  const attention = { Calm: 0.25, Watching: 2, Investigating: 4 }[mood(g)];
  const risk = (100 - g.ethics) / 50 + Math.min(2, g.press) + g.whistle;
  return clamp(
    g.p.investigate *
      (attention + risk) *
      (1 + Math.min(2, g.complaints / g.p.complaints)) *
      (1 - skill(g, 5) * g.p.compliance),
  );
}

export function inspectRecords(g: Game) {
  const file = g.audit;
  if (g.ending || g.day <= file.start) return;
  const last = file.reports.at(-1);
  if (last && g.day - last.day < (g.p.escalate * 365) / 12) return;
  if (random(file) >= auditChance(g)) return;
  const found = Object.values(file.evidence).some((n) => n > 0);
  const warned = file.reports.some((r) => r.outcome === "Warning");
  const outcome = !found ? "Clear" : warned ? "Licence revoked" : "Warning";
  file.reports.push({
    from: file.from,
    day: g.day,
    evidence: file.evidence,
    complaints: g.complaints,
    outcome,
  });
  file.from = g.day + 1;
  file.evidence = empty();
  if (found) {
    file.pending = true;
    if (warned) {
      g.step = 5;
      g.ending = "Licence revoked";
    } else {
      g.step = Math.max(1, g.step);
      g.cooldown = Math.round(g.p.escalate);
    }
  }
  return outcome;
}
