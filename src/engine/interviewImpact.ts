import type { Game } from "./model";
import type { Interview, Question } from "./interviews";

export const caseRates = {
  verified: 0.02,
  refused: -0.04,
  overturned: -0.08,
  detection: 0.06,
  scrutiny: 0.1,
  streak: 0.01,
} as const;
export const longestStreak = 3;

// Price the decision from the amount on the file, before any ruling.
// Half the size bonus at €10k, approaching eight points for a whole storm.
export function caseReputation(c: Interview) {
  const amount = c.assessment ? c.loss : c.claim.amount;
  const size = Math.round((80 * amount) / (amount + 10000)) / 10;
  const points = 2 + size + (c.assessment?.public ? 2 : 0);
  return {
    supported: points,
    overpaid: -points / 2,
    refused: -points,
    overturned: -points - 4,
    accused: -points - 6,
    unsupported: c.assessment?.public ? -points / 3 : 0,
  };
}

export type CaseEffect = {
  renewal: number;
  detection: number;
  scrutiny: boolean;
  until: number;
};

export type Judgement = {
  grade: "wrong" | "guess" | "missingProof" | "uncited" | "supported";
  checked?: Question;
};

// The record that contradicts a false answer.
export const decisiveCheck = (c: Interview) =>
  c.bluff === "timeline" ? "witnessCheck" : "timelineCheck";

// Consecutive well investigated files before this one.
export function caseStreak(g: Game, current?: Interview) {
  let n = 0;
  for (const c of g.interviews ?? []) {
    if (c === current || !c.result) continue;
    if (caseJudgement(c)?.grade !== "supported") break;
    n++;
  }
  return n;
}
// Every file in an unbroken run adds a point to the next earned bonus.
export const streakBonus = (g: Game, current?: Interview) =>
  caseRates.streak * Math.min(longestStreak, caseStreak(g, current));

// Grade the frozen file, independent of today's policy and whether the
// customer appealed. Nothing about the finding is public during review.
export function caseJudgement(c: Interview): Judgement | undefined {
  if (!c.result) return;
  if (c.assessment?.grade) return { grade: c.assessment.grade };
  const seen = c.questions.filter((q) => q.after && c.asked.includes(q.id));
  // One record beside a false answer proves nothing. The record that breaks
  // the lie does, and it makes the other one worth citing too.
  const proof = c.bluff && decisiveCheck(c);
  const checks = !proof || seen.some((q) => q.id === proof) ? seen : [];
  const checked = checks.find((q) => q.id === c.refusal?.citation) ?? checks[0];
  if (!!c.refusal !== !!c.claim.fraud) return { grade: "wrong", checked };
  if (!checked) return { grade: "guess" };
  if (c.refusal && c.refusal.citation !== checked.id)
    return { grade: "uncited", checked };
  if (!c.refusal && c.terms.proof && !c.asked.includes("proof"))
    return { grade: "missingProof", checked };
  return { grade: "supported", checked };
}

// Keep effects on the closed file so audits, forecasts and renewals read
// the same evidence after a save. Only the adjudicator calls this function.
export function caseEffect(
  g: Game,
  c: Interview,
  fine: number,
  supported: boolean,
): CaseEffect {
  const wrong = !!c.refusal && !c.claim.fraud;
  const bonus = supported ? streakBonus(g, c) : 0;
  const repeated =
    wrong &&
    !!g.interviews?.some(
      (other) =>
        other.result?.effect &&
        (other.assessment
          ? other.assessment.penalty
          : other.refusal && !other.claim.fraud) &&
        g.day - other.result.day < 730,
    );
  return {
    until: g.day + 365,
    renewal: wrong
      ? fine
        ? caseRates.overturned
        : caseRates.refused
      : !c.claim.fraud && supported
        ? caseRates.verified + bonus
        : 0,
    detection: !c.claim.fraud
      ? 0
      : !c.refusal
        ? -caseRates.detection
        : supported
          ? caseRates.detection + bonus
          : 0,
    scrutiny: repeated,
  };
}

// Files are newest first. Stop once all older effects have expired.
// Queries in the pricing loop allocate no arrays.
export function caseModifier(
  g: Game,
  kind: "renewal" | "detection" | "scrutiny",
  line?: number,
) {
  let total = 0;
  if (!g.interviews) return total;
  for (const c of g.interviews) {
    const effect = c.result?.effect;
    if (!effect) continue;
    if (effect.until <= g.day) break;
    if (kind === "scrutiny") {
      if (effect.scrutiny) return caseRates.scrutiny;
    } else if (c.claim.line === line) total += effect[kind];
  }
  return total;
}
