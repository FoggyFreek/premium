import type { Game } from "./model";
import type { RumourTopic } from "./conduct";
import { caseModifier } from "./interviewImpact";
import { clamp, random } from "./core";
import { cost } from "./posting";
import { mood, skill } from "./state";
export { recordComplaint } from "./posting";

export const evidenceLabels = {
  complaints: "Excessive complaint volume",
  misleading: "Applications from misleading sales",
  surcharge: "Applications with age-based surcharges",
  excluded: "Policies refused by blanket exclusions",
  refused: "Valid claims wrongfully refused",
  reserves: "Days with understated reserves",
  insider: "Days accessing insider information",
};
type Evidence = Record<keyof typeof evidenceLabels, number>;
const empty = (): Evidence => ({
  complaints: 0,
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
  penalty?: number;
  final?: { insiderDays: number; fine: number };
  outcome: "Clear" | "Warning" | "Licence revoked";
};
// Only fresh findings are charged. Insider access has its own term-wide levy.
function findingPenalty(e: Evidence) {
  return (
    5 * (e.misleading + e.surcharge) +
    20 * e.excluded +
    500 * (e.refused + e.reserves) +
    100 * e.complaints
  );
}

export function auditFine(report: AuditReport) {
  return (report.penalty ?? 0) + (report.final?.fine ?? 0);
}

export const complaintSources = {
  service: "Customer service",
  claims: "Claims handling",
  cyber: "Cyber incidents",
  partners: "Partner sales",
  conduct: "Misconduct",
} as const;
export type ComplaintSource = keyof typeof complaintSources;
type ComplaintStats = {
  counts: Record<ComplaintSource, number>;
  unstaffed: number;
  noticeDay?: number;
};

export function createAudit(seed: number) {
  return {
    rng: (seed ^ 0x4a73b912) >>> 0 || 1,
    from: 1,
    evidence: empty(),
    rumours: undefined as number | undefined,
    column: undefined as { day: number; topic: RumourTopic } | undefined,
    complaintStats: undefined as ComplaintStats | undefined,
    reports: [] as AuditReport[],
    pending: false,
  };
}

// The past 12 months: this year's complaints plus a share of last year's that
// shrinks to nothing by year end. Annual reports hold cumulative totals.
export function recentComplaints(g: Game) {
  const start = g.reports[g.period - 1]?.complaints ?? 0;
  const previous = start - (g.reports[g.period - 2]?.complaints ?? 0);
  const left = clamp(1 - (g.day - g.period * 365) / 365);
  return g.complaints - start + previous * left;
}
export const complaintPressure = (g: Game) =>
  1 + Math.min(2, recentComplaints(g) / g.p.complaints);

// Audit pressure can persist after inspection. Only fresh complaints can
// substantiate another finding, even at the mandatory closing audit.
export function complaintFinding(g: Game) {
  const last = g.audit.reports.at(-1);
  const count = Math.min(
    Math.floor(recentComplaints(g)),
    g.complaints - (last?.complaints ?? 0),
  );
  const threshold = Math.ceil(2 * g.p.complaints);
  return { count, threshold, excessive: count >= threshold };
}

export function auditChance(g: Game, scrutiny = caseModifier(g, "scrutiny")) {
  const attention = { Calm: 0.25, Watching: 2, Investigating: 4 }[mood(g)];
  const risk = (100 - g.ethics) / 50 + Math.min(2, g.press) + g.whistle;
  return clamp(
    g.p.investigate *
      (attention + risk) *
      complaintPressure(g) *
      (1 - skill(g, 5) * g.p.compliance) +
      scrutiny,
  );
}

export const insiderDays = (g: Game) =>
  g.audit.reports.reduce((sum, r) => sum + r.evidence.insider, g.audit.evidence.insider);
export const insiderLicenceLimit = 30;
export const insiderFineRate = 0.01;

export function inspectRecords(
  g: Game,
  review: "daily" | "monthly" | AuditReport["final"] = "monthly",
) {
  const file = g.audit;
  if (g.ending || g.day <= 0) return;
  const final = typeof review === "object" ? review : undefined;
  const last = file.reports.at(-1);
  // Keep the usual monthly draw even when complaints guarantee an audit.
  const routine =
    review === "monthly" &&
    (!last || g.day - last.day >= (g.p.escalate * 365) / 12) &&
    random(file) < auditChance(g);
  const complaints = complaintFinding(g);
  if (!final && !routine && !complaints.excessive) return;
  if (complaints.excessive) file.evidence.complaints = complaints.count;
  const found = Object.values(file.evidence).some((n) => n > 0);
  const warned = file.reports.some((r) => r.outcome === "Warning");
  // A final review covers the whole term, including days in earlier audits.
  const revoke = (found && warned) || (final && insiderDays(g) >= insiderLicenceLimit);
  const outcome = revoke ? "Licence revoked" : found ? "Warning" : "Clear";
  const penalty = findingPenalty(file.evidence);
  if (penalty) cost(g, penalty, "fines");
  file.reports.push({
    ...(final && { final }),
    ...(penalty && { penalty }),
    from: file.from,
    day: g.day,
    evidence: file.evidence,
    complaints: g.complaints,
    outcome,
  });
  file.from = g.day + 1;
  file.evidence = empty();
  if (found || revoke) {
    file.pending = !final;
    if (revoke) {
      g.step = 5;
      g.ending = "Licence revoked";
    } else {
      g.step = Math.max(1, g.step);
      g.cooldown = Math.round(g.p.escalate);
    }
  }
  return outcome;
}
