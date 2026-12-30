import { test } from "node:test";
import assert from "node:assert/strict";
import {
  capitalRequirements,
  create,
  cumulativeCombined,
  standard,
  incurred,
  unearnedPremium,
  world,
  type Game,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { closeAccounts } from "../src/engine/accounts";
import { report, tick } from "../src/engine/tick";
import { statement, technicalAccount, type Row } from "../src/engine/statement";

function company() {
  const g = create(7);
  act(g, { kind: "office", city: 1 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  act(g, { kind: "staff", team: 1, delta: 3 });
  act(g, { kind: "staff", team: 2, delta: 1 });
  g.offers[0].arrives = 1;
  tick(g);
  act(g, { kind: "accept", id: 0 });
  return g;
}
const advance = (g: Game, day: number) => {
  while (g.day < day && !g.ending) tick(g);
};
const sum = (rows: Row[]) => rows.reduce((s, r) => s + r.value, 0);
const close = (a: number, b: number, what: string) =>
  assert.ok(Math.abs(a - b) < 1e-4, what + ": " + a + " != " + b);
function reconciles(s: ReturnType<typeof statement>) {
  close(sum(s.premium), s.totals.premium, "premium");
  close(sum(s.incurred), s.totals.incurred, "incurred");
  close(sum(s.costs), s.totals.costs, "costs");
  for (const r of [...s.premium, ...s.incurred, ...s.costs])
    if (r.children?.length) close(sum(r.children), r.value, r.key);
}

test("statement itemises premium, incurred and costs without a remainder", () => {
  const g = company();
  advance(g, 200);
  const s = statement(g);
  close(s.totals.incurred, incurred(g.y), "open-year incurred");
  reconciles(s);
  const keys = [...s.premium, ...s.incurred, ...s.costs].map((r) => r.key);
  assert.ok(!keys.some((k) => k.endsWith(".rest")), keys.join());
  // The partner's book shows inside its line, next to your own book.
  const liability = s.premium.find((r) => r.key === "premium.line7")!;
  assert.deepEqual(
    liability.children!.map((r) => r.key),
    ["premium.own7", "premium.partner0"],
  );
  const staff = s.costs.find((r) => r.label === "Staff")!;
  assert.ok(staff.children!.some((r) => r.label === "Claims salaries"));
  const distribution = s.costs.find((r) => r.label === "Distribution")!;
  const commission = distribution.children!.find(
    (r) => r.key === "costs.partners",
  )!;
  assert.equal(commission.label, "Partner commission");
  assert.ok(Math.abs(sum(commission.children!) - commission.value) < 0.05);
  assert.ok(distribution.children!.some((r) => r.key === "costs.acquisition"));
});
test("closed years keep their own breakdown", () => {
  const g = company();
  advance(g, 400);
  const year = g.lineHistory[0];
  assert.ok(year.items);
  const s = statement(g, year);
  close(s.totals.incurred, g.reports[0].claims, "report incurred");
  reconciles(s);
  assert.ok(!s.costs.some((r) => r.key === "costs.rest"));
});

test("unearned premium equals what today's contracts still earn until they expire", () => {
  const g = company();
  advance(g, 200);
  const expected = unearnedPremium(g);
  const held = g.book
    .filter((id) => g.contracts[id])
    .map((id) => {
      const a = g.agents[id];
      return { id, contract: g.contracts[id], annual: a.count * a.premium };
    });
  close(
    held.reduce((n, x) => n + x.annual, 0),
    g.annual,
    "annual premium",
  );
  let earned = 0;
  while (g.day < 565 && !g.ending) {
    tick(g);
    for (const x of held)
      if (g.contracts[x.id] === x.contract) earned += x.annual / 365;
  }
  assert.equal(g.day, 565);
  assert.ok(expected > 0);
  close(earned, expected, "future earnings");
});
test("the technical account runs from written premium to net profit", () => {
  const g = company();
  advance(g, 500);
  assert.equal(g.day, 500);
  const reports = [...g.reports, report(g)];
  const [first, second] = reports.map((_, i) =>
    technicalAccount(g, reports, i),
  );
  close(first.written!, first.earned + reports[0].unearned!, "first written");
  close(
    first.unearnedChange! + second.unearnedChange!,
    unearnedPremium(g),
    "closing unearned premium",
  );
  // Includes a claim held in an interview, outside both queues.
  const open = capitalRequirements(g);
  close(
    first.reserveChange + second.reserveChange,
    open.claims + open.partnerClaims,
    "closing claim reserve",
  );
  for (const [i, a] of [first, second].entries()) {
    close(a.written! - a.unearnedChange!, a.earned, "earned");
    close(a.paid + a.reserveChange, a.incurred, "incurred");
    close(
      a.earned - a.incurred - a.costs,
      a.beforeReinsurance,
      "before reinsurance",
    );
    close(a.afterReinsurance + a.investments, a.profit, "profit");
    close(a.profit, reports[i].profit, "reported profit");
  }
});
test("cumulative COR weights each year by earned premium and counts a partial final year once", () => {
  const g = create(36489);
  assert.equal(cumulativeCombined(g), null);
  Object.assign(g.y, {
    premium: 1000,
    claims: 800,
    reserveChange: 100,
    costs: 400,
    items: { rent: 200, xlPremium: 250, stopRecovery: -100, trading: 50 },
    investments: 300,
  });
  assert.equal(cumulativeCombined(g), 110);
  g.day = 365;
  closeAccounts(g, 364);
  assert.equal(cumulativeCombined(g), 110);
  Object.assign(g.y, {
    premium: 3000,
    claims: 2000,
    reserveChange: -100,
    costs: 500,
    items: { rent: 500, stopPremium: 100, xlRecovery: -120, shortBorrow: 20 },
    investments: -500,
  });
  assert.equal(cumulativeCombined(g, 1), 110);
  assert.equal(cumulativeCombined(g), 87.5);
  g.day = 500;
  g.ending = "Licence revoked";
  closeAccounts(g, 134);
  assert.equal(g.reports.length, 2);
  assert.equal(cumulativeCombined(g), 87.5);
});

test("investment fees and reinsurance stay out of operating costs", () => {
  const g = company();
  advance(g, 100);
  const base = technicalAccount(g, [report(g)], 0);
  for (const [item, value] of [
    ["trading", 300],
    ["xlPremium", 900],
    ["stopRecovery", -400],
  ] as const) {
    g.y.costs += value;
    g.y.items[item] = (g.y.items[item] ?? 0) + value;
  }
  g.y.investments += 1300;
  const a = technicalAccount(g, [report(g)], 0);
  close(a.costs, base.costs, "operating costs");
  close(a.combined!, base.combined!, "combined ratio");
  close(a.reinsurance - base.reinsurance, 500, "reinsurance");
  close(a.investments - base.investments, 1000, "investment result after fees");
  const s = statement(g);
  reconciles(s);
  close(s.totals.costs, a.costs, "statement costs");
  close(sum(s.investing), 300, "fees");
});
test("years closed without unearned premium leave out written premium", () => {
  const g = company();
  advance(g, 400);
  delete g.reports[0].unearned;
  const reports = [...g.reports, report(g)];
  const [old, live] = reports.map((_, i) => technicalAccount(g, reports, i));
  assert.equal(old.written, undefined);
  close(old.afterReinsurance + old.investments, old.profit, "old profit");
  assert.equal(live.written, undefined);
});
