import { incidents, type RecordEntry } from "../config/interviewScenes";
import { makeStory } from "./interviewStory";
import { claimStories } from "../config/claimStories";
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
  claim: Claim;
  town: string;
  event?: string;
  trail?: number;
  conclusion?: string;
  segment: number;
  joined: number;
  renewed: number;
  terms: Product;
  loss: number;
  title: string;
  statement: string;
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
    q.amount < 3 * g.p["sev" + q.line] ||
    roll(g.seed, q, 1) >= 0.2
  )
    return false;
  const a = g.agents[q.agent],
    x = g.contracts[a.id],
    classic = g.day < g.storyStart;
  if (
    q.peril === undefined ||
    !incidents[q.line]?.[q.peril] ||
    (classic && claimStories[q.line].peril !== q.peril) ||
    // One-off incidents file confirmed losses only. Their public event
    // would reveal the answer before the interview began.
    (!classic && q.hazard !== undefined && q.hazard < 0) ||
    a.owner !== 0 ||
    !a.count ||
    a.joined > q.day ||
    x.settles ||
    (x.wait && q.day - a.joined < g.p.waiting)
  )
    return false;

  const pick = (key: number) => roll(g.seed, q, key);
  const experienced = skill(g, 2) >= 4;
  const story = classic
    ? classicStory(q, pick, experienced)
    : makeStory(cases, q, pick, experienced);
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

// Kept for older telemetry and ongoing ranked campaigns.
function classicStory(
  q: Claim,
  pick: (key: number) => number,
  experienced: boolean,
) {
  const story = claimStories[q.line];
  const proof = pick(4) < 0.5 ? "valuation report" : "duplicate receipt";
  const missing =
    proof === "valuation report"
      ? "I can’t find the receipt."
      : "The original receipt is unreadable.";
  const prefix =
    String.fromCharCode(65 + Math.floor(26 * pick(7))) +
    "-" +
    (1 + Math.floor(9 * pick(8)));
  const render = (text: string) =>
    text
      .replaceAll("{oldFrame}", prefix + "18")
      .replaceAll("{newFrame}", prefix + "81");
  const questions: Question[] = [
    {
      id: "proof",
      prompt: "Can you document the amount?",
      source: "Supporting documents",
      answer:
        "The customer supplies a " +
        proof +
        " matching the reported value. It does not establish how the loss happened.",
    },
    {
      id: "detail",
      prompt: story.detail[0],
      source: "Customer",
      answer: story.detail[1],
    },
  ];
  // Some files hinge on a second copy of the paperwork. The same account
  // can be an innocent resubmission or an attempt to collect twice.
  const duplicate = pick(5) < 0.35;
  const ref = "V-" + (10000 + Math.floor(pick(6) * 90000));
  const leads = duplicate
    ? [
        {
          ask: "Who filed the first copy?",
          answer: "The broker sent a draft. They said it hadn’t gone through.",
          check: "Trace the broker’s submission",
          source: "Broker log",
          findings: [
            "The draft was never submitted. A field inspection independently confirms this loss.",
            "The broker already secured full payment for the same loss from another insurer. The customer signed for it.",
          ],
        },
        {
          ask: "Which account received the transfer?",
          answer: "My everyday account. That credit was a returned deposit.",
          check: "Verify the transfer reference",
          source: "Bank record",
          findings: [
            "The credit was a returned deposit. The adjuster confirms the reported loss remains unpaid.",
            "The credit was full compensation for this exact loss. The bank matched the transfer to the earlier file.",
          ],
        },
      ]
    : story.leads;
  for (const [i, l] of leads.entries()) {
    const id = i ? "witness" : "timeline";
    questions.push(
      { id, prompt: render(l.ask), source: "Customer", answer: l.answer },
      {
        id: id + "Check",
        prompt: l.check,
        source: l.source,
        after: id,
        answer: render(l.findings[Number(!!q.fraud)]),
      },
    );
  }
  return {
    title: duplicate ? "The duplicate file" : story.title,
    statement: story.statement + " " + missing,
    discrepancy: duplicate
      ? "Two copies of file " +
        ref +
        " appear in the broker’s register. A credit from the broker reached the customer that day. Was it compensation for this loss?"
      : render(story.discrepancy),
    questions,
    lead: experienced
      ? "Follow up with the " +
        leads[0].source.toLowerCase() +
        " after asking “" +
        render(leads[0].ask) +
        "”"
      : "",
  };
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
