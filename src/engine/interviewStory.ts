import { incidents, paperwork, type Evidence } from "../config/interviewScenes";
import { bear, casebook } from "../config/casebook";
import type { Claim } from "./model";
import type { Interview, Question } from "./interviews";

const documents = [
  [
    "The receipt photo cuts off the total.",
    "Can you get a copy of the receipt?",
    "Issuer’s archive",
    "A duplicate receipt matches the amount. The photograph cut off the bottom line.",
    "receipt",
  ],
  [
    "The file contains an estimate but no receipt.",
    "Can the assessor confirm the amount?",
    "Valuer",
    "The assessor supplies a signed valuation for the amount claimed.",
    "valuation",
  ],
  [
    "The receipt shows two amounts in the tax section.",
    "Was tax charged twice?",
    "Itemised receipt",
    "The receipt shows a subtotal before tax and a final total including tax. Tax was charged only once.",
    "receipt",
  ],
  [
    "The valuation report went to the customer’s previous address.",
    "Can you retrieve the valuation report?",
    "Valuer’s office",
    "The redirected letter contains a dated valuation report for the stated sum.",
    "valuation",
  ],
  [
    "The file contains a quote and a receipt. Check which amount the customer paid.",
    "Which page shows what you actually paid?",
    "Account copy",
    "Page one is a quote. The receipt on page two confirms the amount paid.",
    "receipt",
  ],
  [
    "The receipt shows initials only. The claim gives a full name.",
    "Can we check whose account the receipt belongs to?",
    "Accounts office",
    "The initials match the customer’s account. The receipt total matches the amount claimed.",
    "receipt",
  ],
] as const;
const extras = [
  [
    "Did you submit the claim form more than once?",
    "No, just once. I downloaded the confirmation twice, though. Both copies have the same number.",
  ],
  [
    "Did anyone help with the wording?",
    "My neighbour typed while I was on the phone. I read it through before sending it.",
  ],
  [
    "Did you keep a photo of the claim form?",
    "Yes, I took one on my phone before I sent it in.",
  ],
  [
    "When did you call us?",
    "I tried after lunch. The line dropped while I was spelling my name.",
  ],
  [
    "How did you sign the claim form?",
    "I signed on my phone and printed a copy.",
  ],
];

// Small talk sets the customer's normal manner. Someone who is lying
// departs from it, whether they were relaxed or guarded to begin with.
// Truthful customers get flustered now and then, so a change is a reason
// to check the answer and never proof.
export const tones = {
  open: [
    "Answers straight away.",
    "Talks freely, without checking any notes.",
    "Answers before you finish the question.",
  ],
  guarded: [
    "Thinks for a while before answering.",
    "Asks you to repeat the question first.",
    "Chooses every word with care.",
  ],
} as const;

function clock(minutes: number) {
  return (
    String(Math.floor(minutes / 60)).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0")
  );
}

export function selectCase(
  history: Interview[],
  q: Claim,
  segment: number,
  pick: (key: number) => number,
) {
  // The bear can appear only once per company. Its own roll never
  // changes the normal rotation or reveals whether the claim is genuine.
  if (
    q.line === 0 &&
    (q.peril === 0 || q.peril === 1) &&
    pick(35) < 0.05 &&
    !history.some((c) => c.illustration === bear.illustration)
  )
    return bear;
  const extra = casebook[q.line];
  if (
    extra.peril !== q.peril ||
    (extra.segments && !extra.segments.includes(segment))
  )
    return;
  // Draw without replacement alongside the two original openings.
  const recent = history
    .filter(
      (c) =>
        c.claim.line === q.line &&
        c.claim.peril === q.peril &&
        c.illustration !== bear.illustration &&
        (!extra.segments || extra.segments.includes(c.segment)),
    )
    .slice(0, 2);
  if (
    !recent.some((c) => c.illustration === extra.illustration) &&
    pick(34) < 1 / (3 - recent.length)
  )
    return extra;
}

// A route starts with a customer reply or a record, then checks the other
// half independently. Only the relationship between the records depends
// on the finding. Wording, source names and order use independent keys.
export function makeStory(
  history: Interview[],
  q: Claim,
  pick: (key: number) => number,
  experienced: boolean,
  feature?: ReturnType<typeof selectCase>,
) {
  const scene = incidents[q.line][q.peril!];
  const last = history.find(
    (c) =>
      c.claim.line === q.line && c.claim.peril === q.peril && !c.illustration,
  );
  const alternate = last ? last.title === scene.primary[0] : pick(5) < 0.35;
  const [title, statement, detail, reply, context] = feature
    ? feature.opening
    : alternate
      ? scene.alternate
      : scene.primary;
  // Rotate paperwork questions across the whole company, including specialists.
  const papers = history.slice(0, 4).map((c) => c.trail);
  const pool = paperwork.map((_, i) => i).filter((i) => !papers.includes(i));
  const trail =
    !feature && alternate ? pool[Math.floor(pick(6) * pool.length)] : undefined;
  const t =
    feature?.trail ?? (trail === undefined ? scene.trail : paperwork[trail]);
  const prefix =
    String.fromCharCode(65 + Math.floor(pick(7) * 26)) +
    "-" +
    (1 + Math.floor(pick(8) * 9));
  const ahead = pick(9) < 0.5;
  const middle =
    t.timing === "cheque"
      ? 720 + (ahead ? 60 : -60)
      : 600 + Math.floor(pick(21) * 24) * 10;
  const ref = 1000 + Math.floor(pick(22) * 8800);
  const values: Record<string, string> = {
    oldFrame: prefix + "18",
    newFrame: prefix + "81",
    ref: String(ref),
    ref2: String(ref + Math.floor(pick(23) * 90) + 1),
    morning: "morning",
    evening: "evening",
    red: pick(24) < 0.5 ? "red" : "green",
    blue: pick(25) < 0.5 ? "blue" : "white",
    mid: clock(middle),
    later: clock(middle + 15 + Math.floor(pick(26) * 35)),
    earlier: clock(middle - 15 - Math.floor(pick(27) * 35)),
    offset: ahead ? "an hour ahead of" : "an hour behind",
  };
  const render = (s: string, facts = values) =>
    s.replace(/\{(\w+)\}/g, (_, key: string) => facts[key]);
  // Only emphasize identifiers already spoken or printed in this answer.
  const references = (s: string, facts = values) =>
    Array.from(s.matchAll(/\{(\w+)\}/g), (m) => facts[m[1]]);
  const hit = t.timing ? 0 : Number(pick(20) < 0.5);
  values.hit = render(t.marks[hit]);
  values.safe = render(t.marks[1 - hit]);
  // Some records use different naming systems. Shuffle the correspondence
  // independently of both the damaged item and the customer's identity.
  const labels = t.labels ?? t.marks;
  const swap = t.labels && pick(33) < 0.5 ? 1 : 0;
  values.first = render(t.marks[swap]);
  values.second = render(t.marks[1 - swap]);
  values.mine = render(labels[hit ^ swap ^ Number(!!q.fraud)]);
  values.camera = clock(14 * 60 + 20 + hit * 10);
  // Most fraudsters cover the weak point in one of their two key answers.
  // Records never lie. Clock puzzles can only hide the customer's own time.
  const spoken = t.link.length > 3 && t.trace.length > 3;
  const safeRoute = t.timing || pick(32) >= 0.5 ? "witness" : "timeline";
  const bluff =
    q.fraud && spoken && pick(36) < 0.7
      ? safeRoute === "witness"
        ? ("timeline" as const)
        : ("witness" as const)
      : undefined;
  const alibi: Record<string, string> = {
    ...values,
    mine: render(labels[hit ^ swap]),
    hit: values.safe,
    safe: values.hit,
    camera: clock(14 * 60 + 20 + (1 - hit) * 10),
  };
  const guarded = pick(37) < 0.45;
  const flustered =
    spoken && !bluff && pick(42) < 0.25
      ? pick(43) < 0.5
        ? "timeline"
        : "witness"
      : undefined;
  const tone = (key: number, lying = false) => {
    const pool = tones[guarded !== lying ? "guarded" : "open"];
    return pool[Math.floor(pick(key) * pool.length)];
  };
  const doc = documents[Math.floor(pick(4) * documents.length)];
  const questions: Question[] = [
    {
      id: "proof",
      prompt: doc[1],
      source: doc[2],
      answer: doc[3],
      attachment: { kind: doc[4] },
    },
    {
      id: "detail",
      prompt: detail,
      source: "Customer",
      answer: reply,
      tone: tone(38),
    },
  ];
  if (pick(30) < 0.6) {
    const [prompt, answer] = extras[Math.floor(pick(31) * extras.length)];
    questions.push({
      id: "context",
      prompt,
      source: "Customer",
      answer,
      tone: tone(39),
    });
  }
  const record = (evidence: Evidence): Omit<Question, "id"> => {
    const [prompt, source, answer] = evidence.slice(-3);
    return {
      prompt,
      source,
      answer: render(answer),
      references: references(answer),
      attachment:
        evidence === t.link
          ? { kind: "identity", label: t.field, value: values.mine }
          : {
              kind: "register",
              entries: t.entries.map(([value, detail, symbol]) => [
                render(value),
                render(detail),
                symbol,
              ]),
            },
    };
  };
  for (const [id, question, check, other, key] of [
    ["timeline", t.link, t.trace, "witness", 40],
    ["witness", t.trace, t.link, "timeline", 41],
  ] as const) {
    const facts = bluff === id ? alibi : values;
    questions.push(
      question.length === 3
        ? { id, ...record(question) }
        : {
            id,
            prompt: render(question[0]),
            answer: render(question[1], facts),
            references: references(question[1], facts),
            source: "Customer",
            tone: tone(key, id === (bluff ?? flustered)),
          },
      {
        id: id + "Check",
        ...record(check),
        after: id,
        ...(spoken && { also: other }),
      },
    );
  }
  // A trained investigator recommends the answer that can be trusted.
  const route = safeRoute === "timeline" ? t.link : t.trace;
  return {
    title,
    illustration: feature?.illustration,
    // The superseded number on the submitted form is neither of the
    // current registrations. It cannot identify either bike in the log.
    serviceCard: t.serviceCard ? prefix + "40" : undefined,
    statement,
    proofNote: doc[0],
    discrepancy: context ? context + " " + render(t.note) : render(t.note),
    questions,
    lead: !experienced
      ? ""
      : route.length === 3
        ? "Check both records. Only the row with this claim’s payment ID matters."
        : "Try “" +
          route[0] +
          "” and compare the reply with the independent record.",
    trail,
    bluff,
    conclusion: render(t.conclusion[Number(!!q.fraud)]),
  };
}
