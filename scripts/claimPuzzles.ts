import { act } from "../src/engine/actions";
import { schedule } from "../src/engine/coverage";
import { create } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { caseJudgement, decisiveCheck } from "../src/engine/interviewImpact";
import type { Interview } from "../src/engine/interviews";
import { tones } from "../src/engine/interviewStory";

// Replay the interviews of unattended companies under different ways of
// playing. Each style only acts on what its questions reveal.
const option = (name: string, fallback: number) => {
  const i = process.argv.indexOf("--" + name);
  return i < 0 ? fallback : Number(process.argv[i + 1]);
};
const first = option("seed", 1),
  runs = option("runs", 24),
  years = option("years", 8);

type Play = { asked: string[]; reject: boolean; citation: string };
const styles: Record<string, (c: Interview) => Play> = {
  "always pay": () => ({ asked: [], reject: false, citation: "" }),
  "one route": (c) => ({
    asked: ["timeline", "timelineCheck"],
    // A lie on this route matches the record beside it.
    reject: !!c.claim.fraud && c.bluff !== "timeline",
    citation: "timelineCheck",
  }),
  "read the customer": (c) => {
    const guarded = (id: string) => {
      const tone = c.questions.find((q) => q.id === id)?.tone;
      return tone && (tones.guarded as readonly string[]).includes(tone);
    };
    const reply = c.questions.find((q) => q.id === "timeline")!;
    const changed = reply.tone && guarded("timeline") !== guarded("detail");
    return changed
      ? {
          asked: ["detail", "timeline", "witnessCheck"],
          reject: c.bluff === "timeline",
          citation: "witnessCheck",
        }
      : {
          asked: ["detail", "timeline", "timelineCheck"],
          reject: !!c.claim.fraud,
          citation: "timelineCheck",
        };
  },
  "buy a turn": (c) => ({
    asked: ["detail", "timeline", "timelineCheck", "witnessCheck"],
    reject: !!c.claim.fraud,
    citation: decisiveCheck(c),
  }),
};

const cases: Interview[] = [];
const closed: Interview[] = [];
let days = 0;
let sheets = 0,
  due = 0,
  filed = 0;
for (let seed = first; seed < first + runs; seed++) {
  const g = create(seed);
  act(g, { kind: "office", city: seed % 4 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  act(g, { kind: "staff", team: 1, delta: 2 });
  for (let line = 0; line < 8; line++)
    act(g, { kind: "product", line, value: schedule(g.p, line) });
  while (g.day < 365 * years && !g.ending) tick(g);
  days += g.day;
  for (const c of g.interviews ?? []) {
    if (c.result) closed.push(c);
    const d = c.assessment;
    if (!d) cases.push(c);
    else if (d.sheet === "bill" && d.reason === "pay") {
      sheets++;
      for (const row of d.lines) {
        filed += row.filed;
        due += row.options[row.answer].value;
      }
    }
  }
}
const share = (n: number, of: number) => ((100 * n) / of).toFixed(1) + "%";
console.table(
  [false, true].map((assessment) => {
    const files = closed.filter((c) => !!c.assessment === assessment);
    return {
      type: assessment ? "Coverage" : "Interview",
      closed: files.length,
      "per year": ((365 * files.length) / days).toFixed(2),
      "mean absolute reputation change": files.length
        ? (
            files.reduce((sum, c) => sum + Math.abs(c.result!.reputation), 0) /
            files.length
          ).toFixed(2)
        : "—",
    };
  }),
);
console.log(
  `${cases.length} interviews, ${share(cases.filter((c) => c.claim.fraud).length, cases.length)} fraud. ${sheets} payable bills, ${share(filed - due, filed)} overbilled.`,
);
console.table(
  Object.entries(styles).map(([style, play]) => {
    let right = 0,
      earned = 0;
    for (const c of cases) {
      const { asked, reject, citation } = play(c);
      const known = asked.filter((id) => c.questions.some((q) => q.id === id));
      const grade = caseJudgement({
        ...c,
        asked: known,
        refusal: reject ? { ...c.refusal!, citation } : undefined,
        result: c.result ?? ({} as NonNullable<Interview["result"]>),
      })!.grade;
      if (reject === !!c.claim.fraud) right++;
      if (grade === "supported") earned++;
    }
    return {
      style,
      right: share(right, cases.length),
      "well investigated": share(earned, cases.length),
    };
  }),
);
