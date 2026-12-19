import type { Game } from "./model";
import type { Interview, Question } from "./interviews";

export const caseRates = {
  verified: 0.02,
  refused: -0.04,
  overturned: -0.08,
  detection: 0.06,
  scrutiny: 0.1,
} as const;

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

// Grade the frozen file, independent of today's policy and whether the
// customer appealed. Nothing about the finding is public during review.
export function caseJudgement(c: Interview): Judgement | undefined {
  if (!c.result) return;
  if (c.assessment?.grade)return {grade:c.assessment.grade};
  const checked = c.questions.find((q) => q.after && c.asked.includes(q.id));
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
export function caseEffect(g: Game, c: Interview, fine: number): CaseEffect {
  const supported = caseJudgement(c)?.grade === "supported";
  const wrong = !!c.refusal && !c.claim.fraud;
  const repeated =
    wrong &&
    !!g.interviews?.some(
      (other) =>
        other.result?.effect &&
        (other.assessment ? other.assessment.penalty : other.refusal && !other.claim.fraud) &&
        g.day - other.result.day < 730,
    );
  return {
    until: g.day + 365,
    renewal: wrong
      ? fine
        ? caseRates.overturned
        : caseRates.refused
      : !c.claim.fraud && supported
        ? caseRates.verified
        : 0,
    detection: !c.claim.fraud
      ? 0
      : !c.refusal
        ? -caseRates.detection
        : supported
          ? caseRates.detection
          : 0,
    scrutiny: repeated,
  };
}

// Files are newest first, at least 183 days apart. Stop once all older
// effects have expired. Queries in the pricing loop allocate no arrays.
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
