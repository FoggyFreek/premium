import { test } from "node:test";
import assert from "node:assert/strict";
import { create, standard, incurred, type Game } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { opportunity } from "../src/engine/underwriting";
import { dailyReputationLoss, longWaitDays, overdueClaims } from "../src/engine/model";
import {
  lineResults,
  policyYear,
  restoreAccounting,
} from "../src/engine/performance";

function start() {
  const g = create(1);
  act(g, { kind: "office", city: 1 });
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  return g;
}
function advance(g: Game, day: number) {
  while (g.day < day && !g.ending) tick(g);
  assert.equal(g.day, day);
}
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-5, a + " != " + b);
test("outstanding losses cross year end once, manual payments use the open ledger", () => {
  const g = start();
  advance(g, 365);
  const q = g.queue[0];
  assert.ok(q);
  const opening = g.queue.reduce((s, c) => s + c.amount, 0);
  const report = structuredClone(g.reports[0]);
  close(report.claims, report.paid! + opening);
  close(
    report.combined!,
    (100 * (report.claims + report.costs)) / report.premium,
  );
  act(g, { kind: "rule", key: "hide", value: 1 });
  const cash = g.cash;
  act(g, { kind: "claim", id: q.id, choice: "Pay" });
  const paid = Math.round(q.amount * (1 - g.p.exclusion) * 100) / 100;
  assert.ok(paid < q.amount);
  assert.equal(g.recent[0].paid, paid);
  close(cash - g.cash, paid);
  const a = g.agents[q.agent];
  assert.equal(a.lossYear, 1);
  assert.equal(policyYear(g, a).paid, paid);
  close(incurred(g.y), paid - q.amount);
  close(lineResults(g)[q.line].incurred, paid - q.amount);
  assert.deepEqual(g.reports[0], report);
  advance(g, 380);
  close(
    incurred(g.y),
    g.y.claims + g.queue.reduce((s, c) => s + c.amount, 0) - opening,
  );
});
test("refusal closes the reserve and records zero payout", () => {
  const g = start();
  advance(g, 220);
  const q = g.queue[0];
  q.fraud = "Staged";
  const before = incurred(g.y);
  act(g, { kind: "claim", id: q.id, choice: "Investigate" });
  assert.equal(g.recent[0].paid, 0);
  assert.equal(incurred(g.y), before - q.amount);
});
test("catalog edits leave claims on existing contracts unchanged until renewal", () => {
  const g = start();
  advance(g, 200);
  g.suspended = 365;
  const control = structuredClone(g);
  g.unlocked.push("proof-0");
  const changed = { ...standard(g.p, 0), cover: 0.6, excess: 200, proof: true, measures: ["proof-0"] };
  act(g, { kind: "product", line: 0, value: changed });
  const before = g.serial;
  advance(g, 364);
  advance(control, 364);
  assert.ok(g.queue.some((q) => q.id > before));
  assert.deepEqual(g.queue, control.queue);
  advance(g, 480);
  const renewed = g.book.find(
    (id) => g.agents[id].years > 1 && g.agents[id].line === 0,
  );
  assert.ok(renewed !== undefined);
  assert.deepEqual(g.contracts[renewed], changed);
});
test("policy and product ledgers reconcile after renewals, lapses, partner books, migration and retirement", () => {
  const g = start();
  advance(g, 1);
  act(g, { kind: "accept", id: 0 });
  act(g, { kind: "staff", team: 1, delta: 3 });
  const veritas = g.offers[3];
  advance(g, veritas.arrives);
  act(g, { kind: "accept", id: 3 });
  assert.equal(veritas.state, "signed");
  advance(g, veritas.arrives + 370);
  // A year on, the bought car book has moved to your own car product.
  assert.ok(!g.book.some((id) => g.contracts[id].partner === 3));
  act(g, { kind: "product", line: 0, value: null });
  const rows = lineResults(g);
  assert.ok(rows[0].earned > 0 && rows[0].active === 0);
  // Partner books are inside the lines, and so is their commission.
  const direct = rows.reduce((s, r) => s + r.earned, 0);
  close(direct, g.y.premium);
  assert.ok(rows[7].commission > 0);
  assert.ok(rows[7].costs > rows[7].commission);
  close(
    rows.reduce((s, r) => s + r.costs, 0),
    g.y.costs,
  );
  rows.forEach((r, i) => {
    const policies = g.agents
      .filter((a) => a.line === i)
      .map((a) => policyYear(g, a));
    for (const k of ["earned", "paid", "policyDays", "incurred"] as const)
      close(
        policies.reduce((s, p) => s + p[k], 0),
        r[k],
      );
    if (r.earned) close(r.combined!, (100 * (r.incurred + r.costs)) / r.earned);
  });
});
test("save migration reconstructs open reserves once without double counting", () => {
  const g = start();
  advance(g, 200);
  const expected = incurred(g.y);
  assert.ok(expected > 0);
  Reflect.deleteProperty(g, "contracts");
  restoreAccounting(g, g.agents);
  restoreAccounting(g, g.agents);
  assert.equal(incurred(g.y), expected);
  assert.equal(g.estimatedLines, true);
  assert.deepEqual(
    g.contracts[g.book[0]],
    g.products[g.agents[g.book[0]].line],
  );
});

test("only direct claims still open past the deadline incur daily follow-up costs", () => {
  const g = create(7);
  act(g, { kind: "office", city: 1 });
  const claim = {
    id: 1,
    agent: 0,
    line: 0,
    area: 0,
    day: 0,
    amount: 500,
    score: 0,
    shop: 0,
    fraud: "",
    status: "Pending",
  };
  g.queue.push(claim);
  advance(g, g.p.late);
  assert.equal(g.y.items.followUp, undefined);
  tick(g);
  assert.equal(g.y.items.followUp, g.p.lateCaseCost);
  tick(g);
  assert.equal(g.y.items.followUp, 2 * g.p.lateCaseCost);
  act(g, { kind: "claim", id: claim.id, choice: "Pay" });
  tick(g);
  assert.equal(g.y.items.followUp, 2 * g.p.lateCaseCost);
});

test("open claims hurt reputation after day 30 and reduce sales until service recovers", () => {
  const g = create(7);
  act(g, { kind: "office", city: 1 });
  const a = g.agents[0];
  g.queue.push({
    id: ++g.serial,
    agent: a.id,
    line: a.line,
    area: a.area,
    day: 0,
    amount: 500,
    score: 0,
    shop: 0,
    fraud: "",
    status: "Pending",
  });
  advance(g, longWaitDays);
  assert.equal(overdueClaims(g, longWaitDays), 0);
  // Isolate queue penalties from automatic responses to storm notices.
  g.cards = [];
  const before = g.rep;
  tick(g);
  assert.equal(overdueClaims(g, longWaitDays), 1);
  close(g.rep, before - dailyReputationLoss(1));
  assert.ok(dailyReputationLoss(10) > dailyReputationLoss(1));
  assert.equal(dailyReputationLoss(10000), 0.5);
  const product = standard(g.p, 0);
  const after = opportunity(g, 0, product);
  const withoutDelay = opportunity({ ...g, rep: before }, 0, product);
  assert.ok(after.expectedPolicies < withoutDelay.expectedPolicies);
  assert.equal(
    after.demandAt(product.base * 1.3),
    withoutDelay.demandAt(product.base * 1.3),
  );
  tick(g);
  close(g.rep, before - 2 * dailyReputationLoss(1));
  act(g, { kind: "claim", id: g.queue[0].id, choice: "Pay" });
  const settled = g.rep;
  tick(g);
  close(g.rep, settled);
  assert.equal(overdueClaims(g, longWaitDays), 0);
});
