import { incidents, paperwork } from "../config/interviewScenes";
import type { Claim } from "./model";
import type { Interview, Question } from "./interviews";

const documents = [
  [
    "I only have a photo of the receipt. The total is cut off.",
    "Can you get a copy of the receipt?",
    "Issuer’s archive",
    "A duplicate receipt matches the amount. The photograph cut off the bottom line.",
    "receipt",
  ],
  [
    "I sent the estimate, but the receipt went missing.",
    "Who put a value on the loss?",
    "Valuer",
    "The assessor supplies a signed valuation for the amount claimed.",
    "valuation",
  ],
  [
    "The amount on my claim form includes tax.",
    "Does the amount include the same tax twice?",
    "Itemised receipt",
    "The total includes one tax entry. The second figure is a subtotal.",
    "receipt",
  ],
  [
    "The valuer posted the report to my old address.",
    "Can you retrieve the valuation report?",
    "Mail register",
    "The redirected letter contains a dated valuation report for the stated sum.",
    "valuation",
  ],
  [
    "I mixed up the pages of the quote and the receipt.",
    "Which page carries the final amount?",
    "Account copy",
    "Page two is a receipt for the reported loss. The first page is a quotation.",
    "receipt",
  ],
  [
    "I used my full name on the claim form, but the receipt only shows initials.",
    "Whose name is on the receipt?",
    "Accounts office",
    "The receipt uses the customer’s initials. The account and amount both agree.",
    "receipt",
  ],
] as const;
const extras = [
  [
    "Did you submit the claim form more than once?",
    "I lost the confirmation screen. Both copies have the same submission number.",
  ],
  [
    "Did anyone help with the wording?",
    "My neighbour typed while I was on the phone. I corrected the street name afterwards.",
  ],
  [
    "Did you photograph any of the documents?",
    "I took a photo of the claim form. The date on my copy is when I sent it to myself.",
  ],
  [
    "When did you call us?",
    "I tried after lunch. The line dropped while I was spelling my name.",
  ],
  [
    "How did you sign the claim form?",
    "I signed the first copy on a phone. The paper one is mine too.",
  ],
];

function clock(minutes: number) {
  return (
    String(Math.floor(minutes / 60)).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0")
  );
}

// A claimant can tell us either half of the story. A follow-up checks the
// other half independently. Only the relationship between the records depends
// on the finding. Wording, source names and order use independent keys.
export function makeStory(
  history: Interview[],
  q: Claim,
  pick: (key: number) => number,
  experienced: boolean,
) {
  const scene = incidents[q.line][q.peril!];
  const last = history.find(
    (c) => c.claim.line === q.line && c.claim.peril === q.peril,
  );
  const alternate = last ? last.title === scene.primary[0] : pick(5) < 0.35;
  const [title, statement, detail, reply] = alternate
    ? scene.alternate
    : scene.primary;
  // Rotate paperwork questions across the whole company, including specialists.
  const recent = history.slice(0, 4).map((c) => c.trail);
  const pool = paperwork.map((_, i) => i).filter((i) => !recent.includes(i));
  const trail = alternate ? pool[Math.floor(pick(6) * pool.length)] : undefined;
  const t = trail === undefined ? scene.trail : paperwork[trail];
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
  const render = (s: string) =>
    s.replace(/\{(\w+)\}/g, (_, key: string) => values[key]);
  // Only emphasize identifiers already spoken or printed in this answer.
  const references = (s: string) =>
    Array.from(s.matchAll(/\{(\w+)\}/g), (m) => values[m[1]]);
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
  const doc = documents[Math.floor(pick(4) * documents.length)];
  const questions: Question[] = [
    {
      id: "proof",
      prompt: doc[1],
      source: doc[2],
      answer: doc[3],
      attachment: { kind: doc[4] },
    },
    { id: "detail", prompt: detail, source: "Customer", answer: reply },
  ];
  if (pick(30) < 0.6) {
    const [prompt, answer] = extras[Math.floor(pick(31) * extras.length)];
    questions.push({ id: "context", prompt, source: "Customer", answer });
  }
  for (const [id, question, check] of [
    ["timeline", t.link, t.trace],
    ["witness", t.trace, t.link],
  ] as const) {
    questions.push(
      {
        id,
        prompt: render(question[0]),
        answer: render(question[1]),
        references: references(question[1]),
        source: "Customer",
      },
      {
        id: id + "Check",
        prompt: check[2],
        source: check[3],
        answer: render(check[4]),
        references: references(check[4]),
        after: id,
        attachment:
          id === "timeline"
            ? {
                kind: "register",
                entries: t.entries.map(([value, detail, symbol]) => [
                  render(value),
                  render(detail),
                  symbol,
                ]),
              }
            : { kind: "identity", label: t.field, value: values.mine },
      },
    );
  }
  const route = pick(32) < 0.5 ? t.link : t.trace;
  return {
    title,
    // The superseded number on the submitted form is neither of the
    // current registrations. It cannot identify either bike in the log.
    serviceCard: t.serviceCard ? prefix + "40" : undefined,
    statement: statement + " " + doc[0],
    discrepancy: render(t.note),
    questions,
    lead: experienced
      ? "Try “" +
        route[0] +
        "” and compare the reply with the independent record."
      : "",
    trail,
    conclusion: t.conclusion[Number(!!q.fraud)],
  };
}
