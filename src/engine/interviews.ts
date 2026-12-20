import { incidents, type RecordEntry } from "../config/interviewScenes";
import { makeStory, selectCase } from "./interviewStory";
import {
  openInterview,
  skill,
  type Game,
  type Claim,
  type Product,
} from "./model";
import { fraudDown } from "./systems";
import { republic } from "./republic";

export const questionLimit = 3;
export const interviewSpacing = 183;
export const modularInterview = { severity: 1.3, chance: 0.35 };
export const boardFine = (q: Claim) => Math.round(q.amount / 2);
export type Attachment =
  | { kind: "register"; entries: RecordEntry[] }
  | { kind: "identity"; label: string; value: string }
  | { kind: "receipt" | "valuation" };
export type Question = {
  id: string;
  prompt: string;
  source: string;
  answer: string;
  after?: string;
  attachment?: Attachment;
  references?: string[];
};
export type Interview = {
  assessment?: import("./assessment").Assessment;
  claim: Claim;
  town: string;
  event?: string;
  trail?: number;
  illustration?: string;
  conclusion?: string;
  segment: number;
  joined: number;
  renewed: number;
  terms: Product;
  loss: number;
  title: string;
  statement: string;
  proofNote: string;
  serviceCard?: string;
  discrepancy: string;
  questions: Question[];
  asked: string[];
  lead: string;
  screened: boolean;
  reviewDay: number;
  appeal: boolean;
  refusal?: { citation: string; reason: string };
  result?: {
    day: number;
    fine: number;
    reputation: number;
    recovered: number;
    effect?: import("./interviewImpact").CaseEffect;
  };
};

// Key every choice separately. Adding a line of dialogue cannot change the
// adjudication, timing, or any of the tick's random streams.
function roll(seed: number, q: Claim, key: number) {
  let x =
    seed ^
    Math.imul(q.id, 0x1b873593) ^
    Math.imul(q.day, 0x85ebca6b) ^
    Math.imul(key, 0x9e3779b9);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function startInterview(g: Game, q: Claim, loss: number) {
  const cases = g.interviews;
  if (
    !cases ||
    (cases.length &&
      (openInterview(g) || g.day - cases[0].claim.day < interviewSpacing)) ||
    !g.products[q.line] ||
    g.day % 365 === 0 ||
    g.day + 21 > g.p.years * 365 ||
    // Modular claims compete with coverage reviews on the same gross loss
    // basis, before deductibles and limits reduce the payable amount.
    (q.filed === undefined
      ? q.amount < 3 * g.p["sev" + q.line] || roll(g.seed, q, 1) >= 0.2
      : loss < modularInterview.severity * g.p["sev" + q.line] ||
        roll(g.seed, q, 1) >= modularInterview.chance)
  )
    return false;
  const a = g.agents[q.agent],
    x = g.contracts[a.id];
  if (
    q.peril === undefined ||
    !incidents[q.line]?.[q.peril] ||
    // One-off incidents file confirmed losses only. Their public event
    // would reveal the answer before the interview began.
    (q.hazard !== undefined && q.hazard < 0) ||
    a.owner !== 0 ||
    !a.count ||
    a.joined > q.day ||
    x.settles ||
    (x.wait && q.day - a.joined < g.p.waiting)
  )
    return false;

  const pick = (key: number) => roll(g.seed, q, key);
  const experienced = skill(g, 2) >= 4;
  const feature = selectCase(cases, q, a.segment, pick);
  const story = makeStory(cases, q, pick, experienced, feature);
  const { questions } = story;
  // Order the prompts without using the hidden finding as a sort key.
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(pick(10 + i) * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  const town = republic(g.seed).sites[a.site].name;
  const event =
    q.hazard === undefined
      ? undefined
      : g.impact.current.hazards[q.hazard]?.name;
  cases.unshift({
    claim: q,
    town,
    event,
    joined: a.joined,
    renewed: a.renewed,
    segment: a.segment,
    terms: structuredClone(x),
    loss,
    ...story,
    asked: [],
    screened: !fraudDown(g),
    reviewDay: q.day + 14 + Math.floor(pick(2) * 8),
    appeal: pick(3) < 0.75,
  });
  return true;
}

export function availableQuestions(c: Interview) {
  if (c.refusal || c.result || c.asked.length >= questionLimit) return [];
  return c.questions.filter(
    (q) => !c.asked.includes(q.id) && (!q.after || c.asked.includes(q.after)),
  );
}

export function evidenceLabel(c: Interview, source: string) {
  return (
    (c.trail === undefined ? "Incident disputed" : "Already paid") +
    " · " +
    source
  );
}

export function refusalReasons(c: Interview) {
  const reasons = [
    { id: "discrepancy", label: "Unresolved discrepancy · " + c.discrepancy },
  ];
  if (c.terms.proof && !c.asked.includes("proof"))
    reasons.push({
      id: "proof",
      label: "Required receipt or valuation missing",
    });
  for (const q of c.questions)
    if (q.after && c.asked.includes(q.id))
      reasons.push({ id: q.id, label: evidenceLabel(c, q.source) });
  return reasons;
}
