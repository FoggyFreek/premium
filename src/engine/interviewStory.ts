import { incidents, paperwork } from "../config/interviewScenes";
import type { Claim } from "./model";
import type { Interview, Question } from "./interviews";

const documents = [
  [
    "I’ve still got a photo of the receipt, but I cut off the bottom where it shows the total.",
    "Can you get a copy of the receipt?",
    "Issuer’s archive",
    "A duplicate receipt matches the amount. The photograph cut off the bottom line.",
    "receipt",
  ],
  [
    "I sent you the estimate. I’ve looked everywhere for the receipt.",
    "Can the assessor confirm the amount?",
    "Valuer",
    "The assessor supplies a signed valuation for the amount claimed.",
    "valuation",
  ],
  [
    "There are two amounts listed in the tax section of my receipt. I’m not sure what they both mean.",
    "Was tax charged twice?",
    "Itemised receipt",
    "The receipt shows a subtotal before tax and a final total including tax. Tax was charged only once.",
    "receipt",
  ],
  [
    "I wondered why the valuation report hadn’t arrived. Turns out they’d sent it to my old address.",
    "Can you retrieve the valuation report?",
    "Valuer’s office",
    "The redirected letter contains a dated valuation report for the stated sum.",
    "valuation",
  ],
  [
    "I sent you the quote and the receipt together. I think I got the pages mixed up.",
    "Which page shows what you actually paid?",
    "Account copy",
    "Page one is a quote. The receipt on page two confirms the amount paid.",
    "receipt",
  ],
  [
    "I put my full name on the form, but they only printed my initials on the receipt.",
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
    "Did you photograph any of the documents?",
    "Just the claim form. The date on that photo is when I took it.",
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
  // Older saves can still have the original title of “The broken seal”.
  const alternate = last
    ? last.title === scene.primary[0] || last.title === "The numbered padlock"
    : pick(5) < 0.35;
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
