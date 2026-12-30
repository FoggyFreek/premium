import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  standard,
  required,
  type Game,
  type Claim,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { damageFactor, tick } from "../src/engine/tick";
import {
  bind,
  notifyClaim,
  quoteTreaty,
  renewalAdjustments,
} from "../src/engine/reinsurance";
import { changeReserve } from "../src/engine/performance";
import { statement, technicalAccount } from "../src/engine/statement";

function company() {
  const g = create(70);
  act(g, { kind: "office", city: 1 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  return g;
}
function covered() {
  const g = company();
  g.annual = 100000;
  act(g, { kind: "reinsurance", year: 0, choice: { xl: 6, stop: 95 } });
  bind(g);
  return g;
}
function file(g: Game, amount: number, hazard?: number, year = g.period) {
  const q: Claim = {
    agent: 0,
    id: ++g.serial,
    line: g.agents[0].line,
    area: 0,
    day: g.day,
    amount,
    shop: 0,
    fraud: "",
    score: 0,
    status: "Pending",
    hazard,
  };
  changeReserve(g, g.agents[0], amount);
  notifyClaim(g, q, year);
  g.queue.push(q);
  return q;
}
function pay(g: Game, q: Claim) {
  act(g, { kind: "claim", id: q.id, choice: "Pay" });
}
function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 0.00001, a + " != " + b);
}

test("annual elections lock at inception, expire, and reconcile with the statement", () => {
  const g = company();
  act(g, { kind: "staff", team: 1, delta: 4 });
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  while (g.day < 200 && !g.ending) tick(g);
  assert.ok(g.annual > 0);
  const choose = (year: number, xl: number, stop: number) =>
    act(g, { kind: "reinsurance", year, choice: { xl, stop } });
  choose(1, 6, 95);
  choose(1, 7, 85);
  choose(0, 12, 105);
  assert.deepEqual(g.reinsurance.next, { xl: 6, stop: 95 });
  while (g.day < 365 && !g.ending) tick(g);
  assert.equal(g.y.items.xlPremium, undefined);
  const base = g.annual;
  tick(g);
  const t = g.reinsurance.years[1];
  assert.equal(t.base, base);
  near(g.y.items.stopPremium, t.stopPremium / 365);
  choose(1, 0, 0);
  assert.equal(t.stop, 95);
  while (g.day < 730 && !g.ending) tick(g);
  near(g.last.items.xlPremium, t.xlPremium);
  near(g.last.items.stopPremium, t.stopPremium);
  const s = statement(g, g.lineHistory[1]);
  near(
    s.reinsurance.reduce((x, r) => x + r.value, 0),
    t.xlPremium + t.stopPremium,
  );
  const account = technicalAccount(g, g.reports, 1);
  near(account.reinsurance, t.xlPremium + t.stopPremium);
  near(account.costs, s.totals.costs);
  near(account.combined!, g.reports[1].combined!);
  near(
    account.combined!,
    (100 * (account.incurred + account.costs)) / account.earned,
  );
  near(
    s.costs.reduce((x, r) => x + r.value, 0),
    s.totals.costs,
  );
  tick(g);
  assert.equal(g.reinsurance.years[2], undefined);
  assert.equal(g.y.items.stopPremium, undefined);
});
test("XL aggregates separately by hazard, replaces reserve credit on payment and leaves claims gross", () => {
  const g = covered(),
    cash = g.cash,
    before = required(g);
  const first = file(g, 5000, 0),
    other = file(g, 5000, 1),
    more = file(g, 4000, 0);
  near(required(g) - before, 11000);
  near(g.cash, cash);
  pay(g, more);
  pay(g, other);
  pay(g, first);
  near(g.reinsurance.credit, 0);
  near(cash - g.cash, 11000);
  near(g.y.claims, 14000);
  near(g.y.items.xlRecovery, -3000);
  pay(g, file(g, 60000, 2));
  near(g.y.items.xlRecovery, -30000);
});
test("aggregate layer pays 90% after XL, capped, including settlements after expiry", () => {
  const g = covered();
  pay(g, file(g, 36000, 0));
  const q = file(g, 99000);
  near(g.reinsurance.credit, 9000);
  g.period++;
  const saved = JSON.parse(JSON.stringify(g)) as Game;
  pay(saved, q);
  near(saved.y.items.stopRecovery, -9000);
  pay(saved, file(saved, 50000, undefined, 0));
  near(saved.y.items.stopRecovery, -31500);
  near(saved.reinsurance.credit, 0);
});
test("growth dilutes cover at notification and refused claims reverse the credit", () => {
  const g = covered();
  g.annual *= 2;
  const q = file(g, 20000, 0);
  near(g.reinsurance.credit, 4000);
  g.annual /= 2;
  q.fraud = "Staged";
  act(g, { kind: "claim", id: q.id, choice: "Investigate" });
  near(g.reinsurance.credit, 0);
  near(g.reinsurance.years[0].paid.xl, 0);
});
test("weather tail and retention pricing are bounded", () => {
  assert.equal(damageFactor(1.6, 7), 1);
  near(damageFactor(2.5, 7), 8);
  assert.equal(damageFactor(3, 0), 1);
  const a = quoteTreaty(1e6, { xl: 3, stop: 85 }),
    b = quoteTreaty(1e6, { xl: 12, stop: 105 });
  assert.ok(a.xlPremium > b.xlPremium && a.stopPremium > b.stopPremium);
});

function renew(g: Game, xl = 6, stop = 95) {
  g.period++;
  g.day = g.period * 365;
  assert.ok(
    act(g, { kind: "reinsurance", year: g.period, choice: { xl, stop } }),
  );
  bind(g);
  return g.reinsurance.years[g.period];
}

test("only recoverable losses change the affected cover, including outstanding credit", () => {
  const g = covered();
  file(g, 5000, 0);
  assert.deepEqual(renewalAdjustments(g.reinsurance, 1), {
    xl: -10,
    stop: -10,
  });
  const pending = file(g, 4000, 0);
  const before = JSON.stringify(g);
  const adjustments = renewalAdjustments(g.reinsurance, 1);
  assert.deepEqual(adjustments, { xl: 20, stop: -10 });
  const quote = quoteTreaty(g.annual, { xl: 12, stop: 95 }, adjustments);
  assert.equal(JSON.stringify(g), before);
  const t = renew(g, 12);
  near(t.xlPremium, 1800);
  near(t.stopPremium, 427.5);
  near(t.xlPremium, quote.xlPremium);
  near(t.stopPremium, quote.stopPremium);
  near(t.xlRetention, 12000);
  pay(g, pending);
  near(t.xlPremium, 1800);
  pay(g, file(g, 100000));
  assert.deepEqual(renewalAdjustments(g.reinsurance, 2), { xl: 10, stop: 10 });
  const next = renew(g, 0);
  near(next.stopPremium, 1045);
  near(next.xlPremium, 0);
  assert.deepEqual(renewalAdjustments(g.reinsurance, 3), { xl: 0, stop: 0 });
});

test("renewal steps accumulate within the caps and a coverage gap resets the rate", () => {
  const g = covered();
  for (let i = 1; i <= 6; i++) {
    const t = renew(g);
    near(t.xlPremium, 2800 * (1 - Math.min(i, 5) / 10));
    near(t.stopPremium, 475 * (1 - Math.min(i, 5) / 10));
  }
  for (let i = 1; i <= 6; i++) {
    pay(g, file(g, 10000, i));
    const t = renew(g);
    near(t.xlPremium, 2800 * Math.min(1.5, 0.5 + 0.2 * i));
    near(t.stopPremium, 237.5);
  }
  renew(g, 0, 0);
  const t = renew(g);
  near(t.xlPremium, 2800);
  near(t.stopPremium, 475);
});
