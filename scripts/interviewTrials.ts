import { act } from "../src/engine/actions";
import {
  create,
  defaults,
  standard,
  world,
  interviewDue,
} from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { availableQuestions } from "../src/engine/interviews";
import { bot } from "./strategy";

// Preserve the original phrase-based comparison for 0.27. The new stories
// require joining records. Use explicit perfect-information controls to
// isolate the value of verification from the value of the verdict itself.
const legacy = process.argv.includes("--classic");
const managed = process.argv.includes("--managed");
const seeds = managed ? 16 : 8,
  years = managed ? 4 : 2;
for (const strategy of [
  "ordinary",
  "grant",
  "reject",
  ...(legacy ? ["review"] : ["correct", "verified"]),
]) {
  let files = 0,
    frauds = 0,
    appeals = 0,
    paid = 0,
    fines = 0,
    profit = 0,
    failed = 0,
    minGap = Infinity;
  let scrutiny = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const g = create(seed, { ...defaults, years });
    if (legacy) g.storyStart = Number.MAX_SAFE_INTEGER;
    if (strategy === "ordinary") g.interviews = null;
    if (!managed) {
      act(g, { kind: "office", city: 1 });
      world.lines.forEach((_, line) => {
        const value = standard(g.p, line);
        value.base *= 1.13;
        act(g, { kind: "product", line, value });
      });
      act(g, { kind: "staff", team: 1, delta: 4 });
    }
    while (!g.ending) {
      if (managed) bot(g, "fair", { skipStudies: true, skipRoadmap: true });
      tick(g);
      if (!interviewDue(g)) continue;
      const c = g.interviews![0],
        id = c.claim.id;
      let citation = "discrepancy",
        reject = strategy === "reject";
      if (strategy === "correct" || strategy === "verified")
        reject = !!c.claim.fraud;
      if (strategy === "review" || strategy === "verified") {
        for (const question of ["timeline", "proof", "timelineCheck"]) {
          const q = availableQuestions(c).find((x) => x.id === question)!;
          act(g, { kind: "askClaim", id, question });
          if (q.after) {
            citation = question;
            if (legacy)
              reject =
                /already secured|secure storage|bought the vehicle|held the bike|entire booking|booking was cancelled|reimbursed job|owner took|unrelated address/i.test(
                  q.answer,
                );
          }
        }
      }
      act(g, {
        kind: "decideClaim",
        id,
        verdict: reject ? "reject" : "grant",
        citation,
      });
    }
    for (const [i, c] of (g.interviews ?? []).entries()) {
      if (i)
        minGap = Math.min(minGap, g.interviews![i - 1].claim.day - c.claim.day);
      files++;
      frauds += Number(!!c.claim.fraud);
      appeals += Number(!!c.result?.fine);
      scrutiny += Number(!!c.result?.effect?.scrutiny);
      paid += c.claim.paid ?? 0;
      fines += c.result?.fine ?? 0;
    }
    profit += g.reports.reduce((n, r) => n + r.profit, 0);
    if (g.day < years * 365) failed++;
  }
  console.log({
    strategy,
    files,
    frauds,
    appeals,
    scrutiny,
    paid,
    fines,
    minGap,
    failed,
    meanProfit: Math.round(profit / seeds),
  });
}
