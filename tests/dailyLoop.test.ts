import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import { isMonthEnd } from "../src/engine/calendar";
import { partnerCostFactor } from "../src/engine/hr";
import { annualSalary, consultantTeam } from "../src/engine/markets";
import { create, defaults, totals, world } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";

function company() {
  const game = create(173, { ...defaults, samples: 500, turnover: 0 });
  assert.ok(act(game, { kind: "office", city: 0 }));
  return game;
}

test("the regulator reviews twelve months in each year, including the final day", () => {
  const ends = [31, 61, 92, 122, 153, 183, 213, 244, 274, 305, 335, 365];
  for (const year of [0, 1, 4, 9, 19]) {
    const days = Array.from({ length: 365 }, (_, i) => year * 365 + i + 1);
    assert.deepEqual(
      days.filter(isMonthEnd),
      ends.map((d) => year * 365 + d),
    );
  }
});

test("mutating one company leaves another company on the same seed unchanged", () => {
  const first = company();
  const other = company();
  const before = serializeGame(other);
  assert.ok(act(first, { kind: "staff", team: consultantTeam, delta: 1 }));
  assert.ok(act(first, { kind: "trade", sector: 0, amount: 10000 }));
  for (let day = 0; day < 31; day++) tick(first);
  assert.equal(serializeGame(other), before);
});

test("claims use the remaining staff, while payroll and commission use the opening staff", () => {
  const g = company();
  for (const team of [1, 5])
    assert.ok(act(g, { kind: "staff", team, delta: 1 }));
  // Both the handler and the compliance officer will resign today.
  g.p.turnover = 10000;
  g.p.normalDays = 0;
  g.p.capacity = 10;
  g.queue.push({
    id: ++g.serial,
    agent: 0,
    area: 0,
    line: 0,
    day: 0,
    amount: 500,
    score: 0,
    shop: 0,
    status: "Pending",
    fraud: "",
  });
  g.fees = g.feeSplit.partners = g.partnerFees[0] = 36500;
  const commission = (g.partnerFees[0] * partnerCostFactor(g)) / 365;
  const salary = annualSalary(g, 1) / 365;

  tick(g);
  assert.equal(g.teams[1].count, 0);
  assert.equal(g.teams[5].count, 0);
  assert.equal(g.queue.length, 1);
  assert.equal(g.y.items.salary1, salary);
  assert.equal(g.y.items.partners, commission);
  assert.equal(g.lines[world.partners[0].line].commission, commission);
  tick(g);
  assert.equal(g.y.items.salary1, salary);
  assert.equal(g.y.items.partners, commission + 100);
});

test("reducing staff after a save keeps each remaining consultant's records together", () => {
  const g = company();
  for (let i = 0; i < 3; i++) {
    assert.ok(act(g, { kind: "staff", team: consultantTeam, delta: 1 }));
    tick(g);
  }
  const restored = deserializeGame(serializeGame(g));
  assert.ok(act(restored, { kind: "staff", team: consultantTeam, delta: -1 }));
  const team = restored.teams[consultantTeam];
  assert.equal(team.count, 2);
  assert.deepEqual(team.hired, [0, 1]);
  assert.deepEqual(
    team.onboarding,
    g.teams[consultantTeam].onboarding.slice(0, 2),
  );
  assert.deepEqual(restored.consultantDays, [3, 2]);
  assert.deepEqual(g.consultantDays, [3, 2, 1]);
});

test("failure closes a full year once, leaves a partial ledger open and prevents new offices opening", () => {
  for (const day of [364, 365]) {
    const g = company();
    g.solvencyReview = {
      initial: 90,
      checkA: 91,
      checkB: 182,
      day: 182,
      value: 105,
      outcome: "recovered",
    };
    g.day = day - 1;
    g.cash = 0;
    g.offices[1].opens = day;
    const ledger = g.y;
    tick(g);
    assert.equal(g.ending, "Licence revoked");
    assert.equal(g.solvencyReview.outcome, "relapse");
    assert.equal(g.offices[1].level, 0);
    assert.equal(g.reports.length, 1);
    assert.equal(g.period, day === 365 ? 1 : 0);
    assert.equal(day === 365 ? g.last : g.y, ledger);
    assert.ok(ledger.costs > 0);
    assert.equal(g.reports[0].costs, ledger.costs);
    assert.equal(totals(g).costs, ledger.costs);
    tick(g);
    assert.equal(g.reports.length, 1);
  }
});
