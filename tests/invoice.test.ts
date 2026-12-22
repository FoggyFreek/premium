import test from "node:test";
import assert from "node:assert/strict";
import { bills } from "../src/config/invoices";
import { invoice, markings } from "../src/engine/invoice";
import {
  assessment,
  attachRecords,
  defaultRuling,
  evidenceIssues,
  roofReport,
  sample,
  solution,
} from "../src/engine/assessment";
import { act, resolveReview } from "../src/engine/actions";
import { schedule } from "../src/engine/coverage";
import { create, defaults, type Claim } from "../src/engine/model";
import { changeReserve } from "../src/engine/performance";
import { perils } from "../src/engine/risk";
import { deserializeGame, serializeGame } from "../src/stores/save";

const every = ["check", "value", "rest", "billing"];
const rolls = (n: number) => (salt: number) => {
  const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

test("every bill adds up, can be solved from its records and offers equal choices on each row", () => {
  const seen = new Set<string>();
  let share = 0,
    count = 0;
  for (const [line, group] of bills.entries())
    for (const [peril, bill] of group.entries()) {
      if (!bill) {
        // Baggage and storm roofs have their own puzzles.
        assert.ok(["Baggage", "Storm"].includes(perils[line][peril]));
        continue;
      }
      for (let n = 0; n < 60; n++) {
        const gross = 700 + n * 531;
        const { lines, survey, rest, billing } = invoice(
          line,
          peril,
          gross,
          rolls(n),
        )!;
        assert.equal(
          lines.reduce((sum, row) => sum + row.filed, 0),
          gross,
        );
        const report = (survey + " " + rest).split(/ (?=#\d+ · )/);
        assert.equal(report.length, lines.length - 1);
        assert.ok(billing.startsWith("#" + lines.length + " · "));
        lines.forEach((row, i) => {
          assert.deepEqual(
            row.options.map((o) => o.label),
            markings,
          );
          assert.equal(row.options[0].value, row.filed);
          assert.ok(
            row.options.every((o) => o.value >= 0 && o.value <= row.filed),
          );
          // Everything free can be settled by reading the bill.
          const wrongSum = row.quantity! * row.unit! !== row.filed;
          const billedTwice = lines
            .slice(0, i)
            .some((other) => other.name === row.name && other.job === row.job);
          assert.equal(row.answer === 1, wrongSum);
          if (row.proof === "form" && !wrongSum)
            assert.equal(row.answer, billedTwice ? 3 : 0);
          if (i && lines.slice(0, i).some((other) => other.name === row.name))
            seen.add(billedTwice ? "double" : "decoy");
          if (row.proof === "value")
            seen.add(row.answer === 2 ? "upgrade" : "prior");
          if (row.answer > 1 && row.proof === "value") assert.ok(i < 2);
          if (row.proof === "rest") assert.ok(i >= 2);
          if (row.proof === "billing") seen.add("extra " + row.answer);
          if (wrongSum) seen.add("sum");
        });
        const due = lines.reduce((s, r) => s + r.options[r.answer].value, 0);
        assert.ok(due > gross * 0.3);
        share += 1 - due / gross;
        count++;
      }
    }
  assert.deepEqual([...seen].sort(), [
    "decoy",
    "double",
    "extra 0",
    "extra 3",
    "prior",
    "sum",
    "upgrade",
  ]);
  // Marking up a bill is worth roughly what the old single adjustment was.
  assert.ok(
    share / count > 0.12 && share / count < 0.25,
    String(share / count),
  );
});

function review(line: number, peril: number, gross: number, seed = 0) {
  const g = create(41, { ...defaults, samples: 500, sigma: 0 });
  act(g, { kind: "office", city: 0 });
  g.day = 40 + seed;
  g.rep = 50;
  const a = g.agents.find((p) => p.line === line)!;
  const x = (g.contracts[a.id] = g.products[line] = schedule(g.p, line));
  const q: Claim = {
    agent: a.id,
    id: 1,
    line,
    day: g.day,
    area: a.area,
    amount: gross - x.excess,
    filed: gross,
    peril,
    fraud: "",
    score: 0,
    shop: 0,
    status: "Pending",
  };
  changeReserve(g, a, q.amount);
  const c = assessment(g, q, {
    gross,
    amount: q.amount,
    excluded: false,
    item: undefined,
    condition: undefined,
  });
  c.appeal = true;
  g.interviews!.unshift(c);
  // Most tests look at the marks. Give them the paid fourth turn.
  c.extra = 1;
  return { g, c, d: c.assessment! };
}

test("a marked-up bill pays the right total, needs its records and survives a save", () => {
  let skipped = 0;
  for (let seed = 0; seed < 30; seed++) {
    const { g, c, d } = review(0, 0, 6000, seed);
    assert.equal(d.sheet, "bill");
    assert.ok(!c.questions.some((q) => q.id === "witness"));
    const answer = solution(d);
    const due = d.lines.reduce((n, r) => n + r.options[r.answer].value, 0);
    // The right marks without the records earn no credit.
    const bare = attachRecords(c, answer);
    assert.ok(evidenceIssues(c, bare).length > 0);
    for (const question of every) act(g, { kind: "askClaim", id: 1, question });
    assert.deepEqual(evidenceIssues(c, attachRecords(c, answer)), []);
    if (!d.lines.some((r) => ["value", "rest"].includes(r.proof))) skipped++;
    act(g, {
      kind: "assess",
      id: 1,
      ruling: {
        reason: "pay",
        source: "form",
        lines: answer.lines.map(({ option }) => ({ option, source: "form" })),
      },
    });
    const saved = deserializeGame(serializeGame(g));
    for (const company of [g, saved]) {
      const file = company.interviews![0];
      company.day = file.reviewDay;
      resolveReview(company);
      assert.equal(file.assessment!.grade, "supported");
      assert.equal(file.assessment!.total, due - file.terms.excess);
      assert.equal(file.result!.fine, 0);
    }
  }
  assert.ok(skipped > 3, "Some clean bills need no survey");
});

test("striking a genuine line is corrected with a fine and ends without a bonus", () => {
  const { g, c, d } = review(0, 0, 6000);
  for (const question of every) act(g, { kind: "askClaim", id: 1, question });
  const ruling = solution(d);
  const row = d.lines.findIndex((r) => r.answer === 0);
  ruling.lines[row].option = 3;
  act(g, { kind: "assess", id: 1, ruling });
  g.day = c.reviewDay;
  resolveReview(g);
  assert.equal(d.grade, "wrong");
  assert.equal(d.corrected, d.lines[row].filed);
  assert.equal(c.result!.fine, Math.round(d.lines[row].filed / 2));
  assert.ok(c.result!.reputation < 0);
});

test("the roof survey reports facts and leaves the repair rule to the player", () => {
  const kinds = new Set<string>();
  for (let seed = 0; seed < 60; seed++) {
    const { g, c, d } = review(5, 1, 29000, seed);
    assert.equal(d.sheet, "roofs");
    const report = c.questions.find((q) => q.id === "value")!.answer;
    const fact = report.replace("#1 · ", "");
    kinds.add(fact);
    assert.doesNotMatch(report, /€|repair|replace/i);
    assert.equal(d.lines[0].answer === 1, fact === roofReport.repair);
    assert.equal(d.lines[0].answer === 1, sample(g, c.claim.agent, 1, 5) < 0.5);
  }
  assert.deepEqual([...kinds].sort(), Object.values(roofReport).sort());
});

test("reading the bill and spending turns on it beats paying or cutting everything", () => {
  const totals = { careful: 0, pay: 0, cut: 0 };
  const cost = { careful: 0, pay: 0, cut: 0 };
  for (const style of ["careful", "pay", "cut"] as const)
    for (let seed = 0; seed < 25; seed++) {
      const { g, c, d } = review(0, 0, 6000, seed);
      const ruling = defaultRuling({ ...d, prior: 1 });
      if (style === "careful") {
        for (const question of every)
          act(g, { kind: "askClaim", id: 1, question });
        const survey = ["value", "rest"].flatMap((id) =>
          c.questions.find((q) => q.id === id)!.answer.split(/ (?=#\d+ · )/),
        );
        const billing = c.questions.find((q) => q.id === "billing")!.answer;
        d.lines.forEach((row, i) => {
          const text = survey[i] ?? "";
          ruling.lines[i].option =
            row.quantity! * row.unit! !== row.filed
              ? 1
              : d.lines
                    .slice(0, i)
                    .some((r) => r.name === row.name && r.job === row.job) ||
                  /Rust/.test(text) ||
                  (i === d.lines.length - 1 && /already safe/.test(billing))
                ? 3
                : /grade above/.test(text)
                  ? 2
                  : 0;
        });
      } else if (style === "cut") ruling.lines.forEach((f) => (f.option = 2));
      act(g, { kind: "assess", id: 1, ruling });
      g.day = c.reviewDay;
      resolveReview(g);
      totals[style] += c.result!.reputation;
      cost[style] += d.total! + c.result!.fine;
      if (style === "careful") assert.equal(d.grade, "supported");
    }
  assert.ok(cost.careful < cost.pay && cost.careful < cost.cut);
  assert.ok(totals.careful > totals.pay && totals.pay > totals.cut);
});

test("three free turns leave one of four checks open", () => {
  let safe = 0,
    caught = 0;
  for (let seed = 0; seed < 30; seed++) {
    const { g, c, d } = review(0, 0, 6000, seed);
    c.extra = undefined;
    assert.deepEqual(c.questions.map((q) => q.id).sort(), [...every].sort());
    for (const question of every.filter((id) => id !== "rest"))
      act(g, { kind: "askClaim", id: 1, question });
    assert.equal(c.asked.length, 3);
    act(g, { kind: "askClaim", id: 1, question: "rest" });
    assert.equal(c.asked.length, 3);
    const issues = evidenceIssues(c, attachRecords(c, solution(d)));
    if (issues.length) caught++;
    else safe++;
  }
  assert.ok(safe > 8 && caught > 3, `${safe} ${caught}`);
});
