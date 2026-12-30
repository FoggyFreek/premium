import test from "node:test";
import assert from "node:assert/strict";
import { act, adjustBook, underwrite } from "../src/engine/actions";
import {
  baseFrequency,
  create,
  standard,
  type Game,
  type Claim,
} from "../src/engine/model";
import {
  claimValueFactor,
  fraudMultiplier,
} from "../src/engine/applicationRisk";
import { brokerCostFactor, supportCapacity } from "../src/engine/hr";
import { tick } from "../src/engine/tick";
import {
  buyer,
  opportunity,
  competition,
  expire,
  readyRequests,
  renewalPreview,
  weeklyChecks,
  type Request,
} from "../src/engine/underwriting";
import { changeReserve } from "../src/engine/performance";
import { processClaimQueue } from "../src/engine/claims";
import { advanceWorkforce } from "../src/engine/workforce";
import { baseDetection } from "../src/engine/state";
import { serializeGame, deserializeGame } from "../src/stores/save";

function book() {
  const g = create(537);
  act(g, { kind: "office", city: 0 });
  g.day = 1;
  g.p.turnover = 0;
  return g;
}
function request(g: Game, id = 0): Request {
  const a = g.agents[id];
  Object.assign(a, { verified: true, prior: 2, missed: 2, value: 1.25 });
  const terms = standard(g.p, a.line);
  act(g, { kind: "product", line: a.line, value: terms });
  return {
    id: ++g.desk.serial,
    agent: id,
    count: 7,
    day: g.day,
    premium: 400,
    terms,
    claims: 2,
    verified: true,
    reason: "",
    renewal: false,
    decision: "Pending",
  };
}
test("a weekly batch gives seven full days after release and ignores early and late clicks", () => {
  const g = book();
  g.policies = 5000;
  const q = request(g),
    r = request(g, 1);
  for (const x of [q, r])
    assert.equal(underwrite(g, g.agents[x.agent], x, false), false);
  const approve = {
    kind: "decide",
    id: q.id,
    accept: true,
    condition: true,
  } as const;
  act(g, approve);
  assert.equal(readyRequests(g).length, 0);
  assert.equal(g.book.length, 0);
  g.day = 7;
  assert.deepEqual(readyRequests(g), [q, r]);
  g.day = 13;
  expire(g);
  act(g, approve);
  act(g, approve);
  assert.equal(g.y.items.checks, 84);
  assert.equal(g.y.items.arrears, undefined);
  assert.ok(g.contracts[0].screening?.condition);
  assert.equal(
    baseFrequency(g.p, g.agents[0], g.contracts[0]),
    baseFrequency(g.p, g.agents[0], q.terms),
  );
  g.day = 14;
  expire(g);
  act(g, { ...approve, id: r.id });
  assert.equal(g.desk.expired, 7);
  assert.equal(g.book.length, 1);
});
test("unconditional flags affect their own risks and unpaid premiums leave with the book", () => {
  const g = book(),
    q = request(g),
    a = g.agents[0];
  assert.ok(underwrite(g, a, q, false));
  const x = g.contracts[0];
  assert.ok(
    Math.abs(baseFrequency(g.p, a, x) / baseFrequency(g.p, a, q.terms) - 1.2) <
      1e-10,
  );
  assert.equal(claimValueFactor(x.screening), 1.15);
  assert.equal(fraudMultiplier(a, x.screening), 2);
  assert.equal(g.feeSplit.unpaid, 700);
  assert.equal(g.y.items.arrears, 175);
  tick(g);
  assert.ok((g.y.items.unpaid ?? 0) >= 700 / 365);
  adjustBook(g, a, -1);
  assert.ok((g.feeSplit.unpaid ?? 0) < 700);
});
test("automatic checks cap weekly volume, preserve rules, and survive saving", () => {
  const g = book();
  act(g, { kind: "staff", team: 0, delta: 1 });
  const q = request(g),
    a = g.agents[0];
  q.count = weeklyChecks(g);
  assert.ok(underwrite(g, a, q, false));
  const x = g.contracts[0];
  assert.equal(g.y.items.checks, 4 * q.count);
  assert.equal(claimValueFactor(x.screening), 1);
  assert.equal(fraudMultiplier(a, x.screening), 1);
  assert.equal(baseFrequency(g.p, a, x), 0.9 * baseFrequency(g.p, a, q.terms));
  assert.equal(g.feeSplit.unpaid, undefined);
  const r = request(g, 1);
  assert.equal(underwrite(g, g.agents[1], r, false), false);
  assert.equal(r.reviewDay, 7);
  const restored = deserializeGame(serializeGame(g));
  assert.deepEqual(restored.desk.checks, g.desk.checks);
  assert.deepEqual(restored.contracts[0].screening, x.screening);
  g.day = 8;
  const next = request(g, 2);
  g.rules.repeated = 2;
  assert.equal(underwrite(g, g.agents[2], next, false), false);
  assert.equal(next.decision, "Declined");
  g.rules.repeated = 0;
  assert.ok(underwrite(g, g.agents[3], request(g, 3), false));
});
test("hiring immediately takes weekly overflow but preserves explicit reviews", () => {
  const g = book();
  g.policies = 5000;
  const manual = request(g, 20),
    queued = request(g, 21);
  g.rules.repeated = 1;
  underwrite(g, g.agents[20], manual, false);
  g.rules.repeated = 0;
  underwrite(g, g.agents[21], queued, false);
  assert.ok(act(g, { kind: "staff", team: 0, delta: 1 }));
  assert.deepEqual(g.desk.pending, [manual]);
  assert.deepEqual(readyRequests(g), [manual]);
  assert.equal(queued.automated, true);
  assert.equal(g.agents[21].joined, 2);
  assert.equal(g.y.items.checks, 28);
  assert.equal(g.desk.checks?.used, 7);
});

test("suspension blocks pickup and enabling checks resumes the queue immediately", () => {
  const g = book();
  g.policies = 5000;
  const q = request(g, 20);
  underwrite(g, g.agents[20], q, false);
  g.suspended = 7;
  act(g, { kind: "staff", team: 0, delta: 1 });
  assert.equal(q.decision, "Pending");
  assert.equal(g.desk.checks, undefined);
  act(g, { kind: "rule", key: "skipConditions", value: 1 });
  g.day = 7;
  assert.deepEqual(readyRequests(g), [q]);
  act(g, { kind: "rule", key: "skipConditions", value: 0 });
  assert.equal(q.decision, "Accepted");
  assert.equal(g.desk.pending.length, 0);
  assert.equal(g.y.items.checks, 28);
});

test("weekly checks go to oldest fitting overflow before new business after restore", () => {
  const g = book();
  g.day = 6;
  act(g, { kind: "staff", team: 0, delta: 1 });
  const capacity = weeklyChecks(g);
  g.desk.checks = { week: 7, used: capacity };
  for (const id of [30, 29, 28]) {
    const q = request(g, id);
    q.count = id === 30 ? capacity * 2 : capacity;
    underwrite(g, g.agents[id], q, false);
  }
  g.day = 7;
  const saved = deserializeGame(serializeGame(g));
  for (const game of [g, saved]) {
    assert.deepEqual(readyRequests(game), []);
    assert.equal(
      act(game, { kind: "decide", id: game.desk.pending[1].id, accept: true }),
      false,
    );
    tick(game);
    assert.equal(game.agents[29].joined, 8);
    assert.ok(game.contracts[29].screening?.condition);
    assert.deepEqual(
      game.desk.pending.slice(0, 2).map((q) => q.agent),
      [30, 28],
    );
    assert.equal(game.desk.checks?.week, 14);
  }
});

test("direct renewals and previews use current service capacity even before the next tick", () => {
  const g = book(),
    a = g.agents[0],
    x = request(g).terms;
  Object.assign(a, { owner: 0, count: 7 });
  a.owns[a.line] = true;
  g.policies = 2 * supportCapacity;
  const team = g.teams[4];
  const market = competition(g, a.line);
  const chance = () => buyer(g, a, x, market).probability(x.base);
  const empty = chance();
  const check = (penalty: number) => {
    assert.ok(Math.abs(chance() - (empty + 0.04 - penalty)) < 1e-9);
    const preview = renewalPreview(g, a.line, [0])!;
    assert.ok(Math.abs(preview[0] - chance()) < 1e-9);
  };
  assert.ok(empty > 0);
  act(g, { kind: "staff", team: 4, delta: 1 });
  Object.assign(team, { skill: 3, onboarding: [0] });
  check(0.01); // One experienced employee for 16,000 policies.
  assert.equal(
    buyer(g, a, x, market).review(chance(), chance()),
    "poorService",
  );
  act(g, { kind: "staff", team: 4, delta: 1 });
  team.skill = 3;
  assert.ok(chance() < empty + 0.04); // The second hire is still onboarding.
  team.onboarding = [0, 0];
  check(0);
  team.sick = 0.2;
  check(0.0016);
  Object.assign(team, { sick: 0, skill: 2 });
  check(0.04 * g.p.productivity ** 2);
  g.policies = supportCapacity / 2;
  check(0);
  a.owner = 1;
  const prospect = chance();
  act(g, { kind: "staff", team: 4, delta: -2 });
  assert.equal(chance(), prospect);
  a.owner = 0;
  check(0.02);
});
test("fast growth overloads solo teams unless skills and systems keep up", (t) => {
  const teams = [0, 1, 4, 2];
  function grow(training: boolean, projects: boolean) {
    const g = book();
    for (const team of teams) {
      act(g, { kind: "staff", team, delta: 1 });
      Object.assign(g.teams[team], { skill: 3, onboarding: [0] });
    }
    if (projects) g.rd.done = { stp: 0, tickets: 0, ai: 0 };
    if (training) g.rules.training = 30000;
    // Hold growth and mix fixed so worse service cannot slow sales.
    for (g.day = 1; g.day <= 365; g.day++) {
      g.policies = 2500 + 20 * g.day;
      g.exposure = g.policies * 0.06;
      advanceWorkforce(g);
    }
    const loads = teams.map((i) => Math.round(g.teams[i].load * 100));
    t.diagnostic(
      `training=${training} projects=${projects} workload % = ${loads.join(", ")}`,
    );
    return g;
  }
  const basic = grow(false, false);
  const trained = grow(true, false);
  const upgraded = grow(false, true);
  const both = grow(true, true);
  for (const i of teams) {
    const team = basic.teams[i];
    assert.ok(team.load > 1.5 && team.over > 90 && team.sick > 0);
    for (const partial of [trained, upgraded]) {
      assert.ok(partial.teams[i].load < team.load);
      assert.ok(both.teams[i].load < partial.teams[i].load);
    }
    assert.ok(both.teams[i].load < both.p.load);
    assert.equal(both.teams[i].sick, 0);
  }
  assert.ok(weeklyChecks(basic) < weeklyChecks(both));
  assert.ok(brokerCostFactor(basic) > brokerCostFactor(both));
  assert.ok(baseDetection(basic) < baseDetection(both));
});

test("healthy support capacity lets a sick team recover without extra hiring", () => {
  const g = book();
  act(g, { kind: "staff", team: 4, delta: 1 });
  const t = g.teams[4];
  t.skill = 3;
  t.onboarding = [0];
  t.sick = 0.2;
  t.over = 90;
  g.policies = supportCapacity * 0.9;
  g.day = 6;
  g.p.load = 1;
  tick(g);
  assert.ok(t.load > 1);
  assert.equal(t.over, 0);
  assert.ok(t.sick < 0.2);
});
test("Fraud screens on visible score and amount, including honest files, and releases reserves once", () => {
  const g = book(),
    a = g.agents[0];
  act(g, { kind: "staff", team: 2, delta: 1 });
  const queue = (id: number, score: number, amount: number, fraud: string) => {
    const q: Claim = {
      id,
      score,
      amount,
      fraud,
      line: a.line,
      agent: a.id,
      day: g.day,
      area: a.area,
      status: "",
      shop: 0,
    };
    g.queue.push(q);
    changeReserve(g, a, amount);
    return q;
  };
  const low = queue(1, 69, 2500, "fraud"),
    small = queue(2, 89, 999, "fraud"),
    honest = queue(3, 70, 1000, "");
  g.rules.skipInvestigations = 1;
  processClaimQueue(g);
  assert.equal(g.queue.length, 3);
  g.rules.skipInvestigations = 0;
  processClaimQueue(g);
  processClaimQueue(g);
  assert.deepEqual(g.queue, [low, small]);
  assert.ok(honest.investigated);
  assert.equal(honest.paid, 1000);
  assert.equal(g.y.reserveChange, 3499);
  assert.equal(g.y.items.investigations, g.p.audit);
});

test("underwriters verify existing conditions at renewal and never reprice the risk midterm", () => {
  const g = book(),
    a = g.agents[0],
    q = request(g);
  act(g, { kind: "staff", team: 0, delta: 1 });
  assert.ok(underwrite(g, a, q, false));
  const ordinary = baseFrequency(g.p, a, q.terms);
  act(g, { kind: "staff", team: 0, delta: -1 });
  assert.equal(baseFrequency(g.p, a, g.contracts[0]), ordinary * 0.9);
  for (const staffed of [false, true]) {
    if (staffed) act(g, { kind: "staff", team: 0, delta: 1 });
    const prior = g.contracts[0].screening!;
    adjustBook(g, a, -1);
    const renewal = {
      ...request(g),
      renewal: true,
      condition: prior.condition,
    };
    assert.ok(underwrite(g, a, renewal, true));
    assert.equal(
      baseFrequency(g.p, a, g.contracts[0]),
      ordinary * (staffed ? 0.9 : 1),
    );
    assert.equal(g.contracts[0].screening?.condition, true);
    assert.equal(g.y.items.checks, 4 * q.count);
  }
});
test("Customer service reduces broker administration in both forecasts and the daily ledger", () => {
  const g = book(),
    q = request(g),
    a = g.agents[0];
  a.channel = 1;
  const before = opportunity(g, a.line, q.terms);
  act(g, { kind: "staff", team: 4, delta: 1 });
  const t = g.teams[4];
  Object.assign(t, { skill: 3, sick: 0, load: 0 });
  assert.equal(brokerCostFactor(g), 0.6);
  const after = opportunity(g, a.line, q.terms);
  assert.ok(after.expectedDirectCosts < before.expectedDirectCosts);
  assert.equal(after.expectedPremium, before.expectedPremium);
  t.load = 2;
  assert.equal(brokerCostFactor(g), 0.8);
  t.load = 0;
  assert.ok(underwrite(g, a, q, false));
  tick(g);
  const { devices, partners, unpaid = 0 } = g.feeSplit;
  const gross = g.fees - devices - partners - unpaid;
  assert.ok(gross > 0);
  assert.ok(Math.abs(g.y.items.brokers - (gross * 0.6) / 365) < 1e-8);
  assert.ok(Math.abs(g.y.items.unpaid - unpaid / 365) < 1e-8);
  assert.ok(
    Math.abs(g.y.costs - Object.values(g.y.items).reduce((a, b) => a + b, 0)) <
      1e-6,
  );
});
