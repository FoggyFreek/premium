import assert from "node:assert/strict";
import test from "node:test";
import { marketDirection, marketPhase } from "../src/engine/marketOutlook";
import type { Game } from "../src/engine/model";
import { marketAccess } from "../src/engine/offices";
import { productLimit } from "../src/engine/productLicences";
import {
  bonds,
  equities,
  market,
  openInterview,
  overdueClaims,
  ratio,
  shorts,
  totals,
} from "../src/engine/state";
import { statement } from "../src/engine/statement";
import { bonus, operationsPaused } from "../src/engine/systemStatus";
import { opportunity } from "../src/engine/underwriting";
import { weatherForecast } from "../src/engine/weather";
import { openingSchedule } from "../src/features/products/openingSchedule";
import dutch from "../src/lib/locales/nl/tutorial.json";
import { lessons, type Lesson } from "../src/lib/tutorial/lessons";
import { metrics } from "../src/lib/tutorial/metrics";
import { play } from "../src/lib/tutorial/play";
import { City, Line, perform, runTo, Team } from "../src/lib/tutorial/scenario";

// These expectations describe what the player should see. Review them against
// the lesson when balance changes, independently of regenerating the charts.
function scenario(lesson: Lesson) {
  const g = lesson.build();
  const first = g.day;
  let unattended: Game | undefined;
  let step = 0;
  assert.equal(g.ending, "");

  // Stop between steps even when several decisions happen on the same day.
  function advance(count = 1) {
    const steps = lesson.steps.slice(step, step + count);
    assert.equal(steps.length, count);
    const result = play({ ...lesson, steps }, g, true);
    assert.equal(result.refused, "");
    assert.ok(result.finished, steps[result.step]?.title);
    assert.equal(g.ending, "");
    step += count;
  }

  return {
    g,
    lesson,
    advance,
    finish: () => advance(lesson.steps.length - step),
    elapsed: () => g.day - first,
    // Use the same seed and elapsed time, including any analyst wait.
    idle(expectedEnding = "") {
      unattended ??= lesson.build();
      assert.ok(unattended.office >= 0);
      runTo(unattended, g.day);
      assert.equal(unattended.ending, expectedEnding, "unattended company");
      return unattended;
    },
    forecast(days: number) {
      assert.ok(first + days >= g.day);
      runTo(g, first + days);
      assert.equal(g.ending, "");
    },
    assertComplete: () => assert.equal(step, lesson.steps.length),
  };
}

function range(label: string, value: number, low: number, high: number) {
  assert.ok(
    value >= low && value <= high,
    `${label} was ${value}, expected ${low}–${high}`,
  );
}

function queueBriefing(lesson: Lesson, g: Game, count: number) {
  assert.equal(g.queue.length, count);
  const problem = lesson.problem!;
  const number = new RegExp(`\\b${count}\\b`);
  assert.match(problem, number);
  assert.match(dutch[problem as keyof typeof dutch], number);
}

function localPolicies(g: Game, area: number) {
  return g.book.reduce((n, id) => {
    const a = g.agents[id];
    return n + (a.area === area ? a.count : 0);
  }, 0);
}

const checks: Record<string, (s: ReturnType<typeof scenario>) => void> = {
  home({ g, advance, finish, elapsed }) {
    assert.equal(g.office, -1);
    assert.equal(g.cash, 5_100_000);
    advance(2);
    assert.equal(g.office, City.Aurel);
    assert.equal(g.cash, 3_900_000);
    assert.deepEqual(
      g.offices.map((_, i) => marketAccess(g, i)),
      [1, 0.35, 0.35, 0.35],
    );
    const cash = g.cash;
    finish();
    assert.equal(elapsed(), 5);
    assert.ok(g.y.items.rent > 0 && g.cash < cash);
    assert.equal(g.policies, 0);
  },

  launch({ g, advance, finish, elapsed }) {
    assert.equal(productLimit(g), 2);
    assert.equal(g.products.filter(Boolean).length, 0);
    assert.equal(g.policies, 0);
    advance(4);
    assert.equal(g.products.filter(Boolean).length, 0);
    assert.equal(marketPhase(g, Line.Car), "Soft");
    assert.equal(marketPhase(g, Line.Travel), "Hard");
    assert.equal(marketDirection(g, Line.Travel), "Falling");
    const car = openingSchedule(g, Line.Car);
    const travel = openingSchedule(g, Line.Travel);
    assert.ok(opportunity(g, Line.Car, car).contribution < 0);
    assert.ok(opportunity(g, Line.Travel, travel).contribution > 0);
    assert.ok(opportunity(g, Line.Car, { ...car, base: 800 }).contribution > 0);
    advance(2);
    assert.equal(g.products[Line.Car]?.base, 745);
    assert.equal(g.policies, 0);
    finish();
    assert.equal(elapsed(), 60);
    range("first policies", g.policies, 450, 650);
    assert.ok(g.y.premium > 0 && g.y.claimCount > 0);
  },

  price({ g, advance, finish, elapsed, idle, forecast }) {
    assert.equal(g.products[Line.Car]?.base, 484);
    assert.ok(totals(g).underwriting < 0);
    const policies = g.policies;
    advance();
    assert.equal(g.products[Line.Car]?.base, 745);
    assert.ok(Object.values(g.contracts).every((c) => c.base === 484));
    advance();
    assert.equal(elapsed(), 31);
    assert.ok(g.policies < policies);
    finish();
    assert.equal(elapsed(), 180);
    assert.ok(Object.values(g.contracts).some((c) => c.base === 745));
    assert.ok(totals(g).underwriting > totals(idle()).underwriting);
    forecast(450);
    assert.ok(ratio(g) > 100);
    idle("Licence revoked");
  },

  cover({ g, advance, finish, idle }) {
    assert.equal(g.products[Line.Contents]?.excess, 0);
    advance(2);
    assert.equal(g.products[Line.Contents]?.excess, 250);
    assert.ok(Object.values(g.contracts).every((c) => c.excess === 0));
    finish();
    const terms = Object.values(g.contracts);
    assert.ok(
      terms.some((c) => c.excess === 250) && terms.some((c) => c.excess === 0),
    );
    const unchanged = idle();
    assert.ok(totals(g).claims < totals(unchanged).claims);
    assert.ok(g.policies < unchanged.policies);
  },

  partner({ g, advance, finish, elapsed }) {
    const offer = g.offers.find(
      (o) => o.state === "pending" && o.arrives <= g.day,
    )!;
    assert.equal(g.policies, 4128);
    assert.ok(!offer.estimate);
    advance();
    assert.ok(offer.analysis > 0);
    advance();
    range("analysis days", elapsed(), 1, 30);
    range("estimated loss ratio", offer.estimate!, 0.35, 0.45);
    const before = g.policies,
      cash = g.cash;
    advance();
    assert.equal(offer.state, "signed");
    assert.equal(g.policies - before, offer.policies);
    assert.ok(g.cash <= cash - offer.price);
    const signed = g.policies;
    finish();
    assert.ok(g.y.items.partners > 0);
    assert.ok(g.policies > signed);
  },

  underwriters({ g, advance, finish, idle }) {
    assert.equal(g.desk.pending.length, 3);
    assert.equal(g.teams[Team.Underwriting].count, 0);
    const lost = g.desk.expired,
      policies = g.policies;
    advance(2);
    assert.equal(g.teams[Team.Underwriting].count, 2);
    assert.equal(g.desk.pending.length, 0);
    assert.ok(g.policies > policies);
    finish();
    assert.equal(g.desk.expired, lost);
    assert.ok(g.teams[Team.Underwriting].load <= g.p.load);
    assert.ok(idle().desk.expired > lost + 400);
  },

  acceptance({ g, advance, finish, elapsed }) {
    assert.equal(g.desk.pending.length, 0);
    assert.equal(g.rules.fraudRecord ?? 0, 0);
    assert.equal(g.rules.repeated ?? 0, 0);
    advance(2);
    assert.equal(g.rules.fraudRecord, 2);
    assert.equal(g.rules.repeated, 1);
    advance();
    range("days to repeat claim file", elapsed(), 1, 35);
    const file = g.desk.pending.find((q) =>
      q.reason.includes("Repeat claims"),
    )!;
    const policies = g.policies;
    finish();
    const decision = g.desk.recent.find((q) => q.id === file.id)!;
    assert.equal(decision.decision, "Accepted");
    assert.equal(decision.condition, true);
    assert.equal(g.policies - policies, file.count);
  },

  handlers({ g, lesson, advance, finish, idle }) {
    queueBriefing(lesson, g, 121);
    assert.equal(g.teams[Team.Claims].count, 0);
    assert.ok(overdueClaims(g) > 0);
    const complaints = metrics.complaints.value(g);
    advance(2);
    assert.equal(g.teams[Team.Claims].count, 5);
    assert.equal(g.queue.length, 121);
    finish();
    assert.ok(g.queue.length < 20);
    assert.equal(overdueClaims(g), 0);
    assert.ok(metrics.complaints.value(g) > complaints);
    assert.ok(g.rep > idle().rep);
  },

  triage({ g, advance, finish }) {
    assert.equal(g.queue.length, 21);
    const fraud = metrics.fraud.value(g);
    const costs = metrics.investigations.value(g);
    const sorted = [...g.queue].sort((a, b) => a.score - b.score);
    const high = sorted.at(-1)!,
      low = sorted[0];
    assert.ok(high.score > 90 && low.score < 40);
    advance();
    assert.equal(g.recent[0].id, high.id);
    assert.equal(g.recent[0].status, "Fraud caught");
    advance();
    assert.equal(g.recent[0].id, low.id);
    assert.equal(g.recent[0].status, "Paid");
    assert.equal(g.queue.length, 19);
    finish();
    assert.equal(g.teams[Team.Claims].count, 2);
    assert.ok(metrics.investigations.value(g) > costs);
    assert.ok(metrics.fraud.value(g) - fraud >= high.amount);
    assert.ok(g.queue.length < 10);
    assert.equal(overdueClaims(g), 0);
  },

  interview({ g, lesson, advance, finish }) {
    const file = openInterview(g)!;
    const cash = g.cash;
    assert.equal(file.claim.amount, 4063);
    assert.equal(file.asked.length, 0);
    advance();
    // The question and verdict share a step. Inspect the file between them.
    const [question, verdict] = lesson.steps[1].solve!(g);
    perform(g, [question]);
    assert.deepEqual(file.asked, ["proof"]);
    assert.equal(file.claim.status, "Pending");
    assert.equal(g.cash, cash);
    perform(g, [verdict]);
    finish();
    assert.equal(openInterview(g), undefined);
    assert.equal(file.claim.status, "Paid");
    assert.equal(file.claim.paid, file.claim.amount);
    assert.equal(cash - g.cash, file.claim.amount);
  },

  service({ g, advance, finish, idle }) {
    assert.ok(g.policies > 30000);
    assert.equal(g.teams[Team.Claims].count, 5);
    assert.equal(g.teams[Team.Service].count, 0);
    const complaints = metrics.complaints.value(g),
      rep = g.rep;
    assert.equal(rep, 30);
    assert.equal(complaints, 20);
    assert.equal(g.audit.complaintStats?.counts.service, complaints);
    const solo = structuredClone(g);
    perform(solo, [{ kind: "staff", team: Team.Service, delta: 1 }]);
    advance(3);
    assert.equal(g.teams[Team.Service].count, 5);
    assert.equal(metrics.complaints.value(g), complaints);
    finish();
    const unattended = idle();
    assert.ok(metrics.complaints.value(g) < complaints);
    assert.ok(metrics.complaints.value(unattended) > complaints);
    assert.ok(g.rep > rep && g.policies > unattended.policies);
    runTo(solo, g.day);
    const renewals = (company: Game) =>
      [
        ...company.lineHistory.flatMap((year) => year.lines),
        ...company.lines,
      ].reduce((sum, line) => sum + line.renewals, 0);
    assert.ok(renewals(unattended) < renewals(solo));
    assert.ok(renewals(solo) < renewals(g));
  },

  team({ g, advance, finish }) {
    assert.equal(g.rules.training, 0);
    assert.equal(g.teams[Team.HR].count, 0);
    range("initial skill", metrics.skill.value(g), 2, 2.15);
    const workload = metrics.workload.value(g);
    assert.equal(workload, 100 * g.teams[Team.Claims].load);
    assert.ok(workload > 100);
    advance();
    assert.equal(g.teams[Team.Claims].count, 7);
    // Workforce recalculates load on the next day, not while paused.
    assert.equal(metrics.workload.value(g), workload);
    advance(2);
    assert.equal(g.teams[Team.HR].count, 2);
    assert.equal(g.rules.training, 12000);
    const skill = metrics.skill.value(g);
    finish();
    assert.ok(metrics.skill.value(g) > skill);
    assert.equal(metrics.workload.value(g), 100 * g.teams[Team.Claims].load);
    assert.equal(overdueClaims(g), 0);
    for (const team of [Team.Claims, Team.HR]) {
      assert.ok(g.teams[team].load <= g.p.load);
      assert.equal(g.teams[team].sick, 0);
    }
  },

  legal({ g, advance, finish, idle }) {
    assert.equal(g.rules.legal ?? 0, 0);
    assert.equal(g.legal.internal, 0);
    const external = g.legal.external;
    assert.ok(external > 0);
    advance(2);
    assert.equal(g.teams[Team.Jurists].count, 1);
    assert.equal(g.rules.legal, 1);
    finish();
    const outsourced = idle();
    assert.ok(g.legal.internal > 0 && g.legal.external > external);
    assert.ok(g.legal.external < outsourced.legal.external);
    assert.ok(totals(g).underwriting > totals(outsourced).underwriting);
  },

  reputation({ g, lesson, advance, finish, elapsed }) {
    queueBriefing(lesson, g, 187);
    assert.equal(g.rep, 0);
    advance(2);
    assert.equal(g.teams[Team.Claims].count, 9);
    range("days to clear backlog", elapsed(), 1, 75);
    assert.ok(g.queue.length < 40);
    assert.equal(overdueClaims(g), 0);
    assert.equal(g.prevention.length, 0);
    const policies = g.policies,
      rep = g.rep;
    advance();
    assert.equal(g.prevention[0].key, "local");
    finish();
    assert.ok(g.prevention[0].spent > 0);
    assert.ok(g.rep > rep && g.policies > policies);
    assert.equal(overdueClaims(g), 0);
  },

  conduct({ g, advance, finish, idle, forecast }) {
    const practices = () => [g.rules.deny, g.rules.mislead, g.rules.hide];
    assert.deepEqual(practices(), [1, 1, 1]);
    const complaints = metrics.complaints.value(g),
      ethics = g.ethics;
    assert.equal(complaints, 54);
    assert.equal(g.audit.rumours, 88);
    assert.equal(g.step, 0);
    advance(2);
    assert.deepEqual(practices(), [0, 0, 0]);
    assert.equal(g.teams[Team.Compliance].count, 1);
    assert.equal(metrics.complaints.value(g), complaints);
    finish();
    assert.ok(g.ethics > ethics && g.rep > 50);
    idle("Licence revoked");
    forecast(480);
    assert.ok(metrics.complaints.value(g) < complaints);
  },

  events({ g, advance, finish, elapsed }) {
    assert.equal(g.cards.length, 1);
    assert.ok(g.cards[0].type < 9);
    const cash = g.cash,
      rep = g.rep;
    advance();
    const cost = cash - g.cash,
      gain = g.rep - rep;
    assert.equal(cost, 5000);
    assert.ok(gain > 0);
    advance();
    range("days to emergency", elapsed(), 1, 120);
    assert.ok(g.cards.some((c) => c.type === 9));
    const before = g.cash,
      trust = g.rep;
    finish();
    assert.ok(!g.cards.some((c) => c.type === 9));
    assert.equal(before - g.cash, 3 * cost);
    range("relative trust gain", (g.rep - trust) / gain, 2.9, 3.1);
  },

  measure({ g, advance, finish, idle, elapsed }) {
    assert.ok(totals(g).underwriting < -1_000_000);
    assert.equal(g.products[Line.Bike]?.frame, false);
    assert.equal(g.unlocked.length, 0);
    advance(2);
    assert.equal(g.studies[0].metric, "frequency");
    assert.equal(g.studies[0].focus.line, Line.Bike);
    advance();
    range("study days", elapsed(), 1, 45);
    const report = g.studies[0].result!;
    assert.equal(report.next?.peril, 0);
    range("frequency vs expected", report.ratio!, 1.6, 2);
    assert.ok(g.unlocked.includes("bike-frame"));
    advance(3);
    assert.equal(g.products[Line.Bike]?.frame, true);
    assert.ok(Object.values(g.contracts).every((c) => !c.frame));
    finish();
    assert.ok(Object.values(g.contracts).some((c) => c.frame));
    const unchanged = idle();
    assert.ok(totals(g).claims < totals(unchanged).claims);
    assert.ok(totals(g).underwriting > totals(unchanged).underwriting);
  },

  prevention({ g, advance, finish, idle }) {
    assert.equal(g.prevention.length, 0);
    assert.ok(g.policies > 20000 && totals(g).claims > 1_500_000);
    advance(2);
    assert.deepEqual(
      g.prevention.map((r) => r.key),
      ["double", "lose"],
    );
    finish();
    assert.ok(g.prevention[0].grants > 0);
    assert.ok(g.prevention.every((r) => r.finished && r.saved > r.spent));
    const untreated = idle();
    const spent = g.prevention.reduce((sum, r) => sum + r.spent, 0);
    assert.ok(totals(untreated).claims - totals(g).claims > spent);
    assert.ok(totals(g).underwriting > totals(untreated).underwriting);
  },

  weather({ g, advance, finish, idle }) {
    const watch = weatherForecast(g).find((w) => w.kind === "storm")!;
    assert.equal(watch.name, "Storm Piet");
    assert.equal(watch.to - g.day, 3);
    assert.ok(watch.areas.includes(City.Saltmere));
    assert.ok(localPolicies(g, City.Saltmere) > 44000);
    const claims = totals(g).claims;
    advance();
    const alert = g.prevention[0];
    assert.equal(alert.key, "stormAlert");
    assert.equal(alert.area, City.Saltmere);
    assert.ok(alert.start <= watch.from && alert.end >= watch.to);
    finish();
    assert.ok(alert.saved > alert.spent && alert.spent > 0);
    assert.ok(totals(g).claims - claims > 5_000_000);
    assert.ok(totals(idle()).claims - totals(g).claims >= 30_000);
  },

  regions({ g, advance, finish, idle, elapsed }) {
    assert.equal(g.products[Line.Contents]?.base, 117);
    assert.equal(g.products[Line.Contents]?.regions, undefined);
    assert.equal(g.unlocked.length, 0);
    advance(3);
    range("study days", elapsed(), 1, 45);
    assert.ok(g.unlocked.includes("regional-pricing"));
    assert.match(g.studies[0].result!.text, /higher in Aurel than in Brennick/);
    advance(3);
    assert.deepEqual(g.products[Line.Contents]?.regions, [1.2, 1, 1, 1]);
    assert.ok(Object.values(g.contracts).every((c) => !c.regions));
    finish();
    assert.ok(
      Object.values(g.contracts).some((c) => c.regions?.[City.Aurel] === 1.2),
    );
    assert.ok(totals(g).underwriting > totals(idle()).underwriting);
  },

  inflation({ g, advance, finish, idle, forecast }) {
    assert.equal(g.products[Line.Car]?.base, 708);
    const initial = totals(g).underwriting;
    const target = Math.round(market(g, Line.Car));
    range("current market premium", target, 780, 820);
    advance();
    assert.equal(g.products[Line.Car]?.base, target);
    assert.ok(Object.values(g.contracts).every((c) => c.base === 708));
    finish();
    assert.ok(Object.values(g.contracts).some((c) => c.base === target));
    assert.ok(
      totals(g).underwriting > initial && totals(idle()).underwriting < initial,
    );
    forecast(400);
    assert.ok(
      totals(g).underwriting > initial && totals(idle()).underwriting < initial,
    );
  },

  awareness({ g, advance, finish, idle }) {
    assert.equal(g.prevention.length, 0);
    range("starting contents policies", g.policies, 2500, 3500);
    advance();
    const campaign = g.prevention[0];
    assert.equal(campaign.key, "firstCover");
    assert.equal(campaign.line, Line.Contents);
    assert.equal(campaign.weeks, 16);
    finish();
    assert.ok(campaign.spent > 0 && campaign.responded > 0);
    const unchanged = idle();
    assert.ok(g.policies > unchanged.policies + 100);
    assert.ok(g.cash < unchanged.cash);
  },

  storm({ g, advance, finish, idle, forecast }) {
    assert.ok(localPolicies(g, City.Saltmere) > 44000);
    assert.equal(g.reinsurance.next.xl, 0);
    assert.equal(g.cash, 5_500_000);
    advance();
    assert.equal(g.reinsurance.next.xl, 6);
    finish();
    const treaty = g.reinsurance.years[1];
    assert.equal(treaty.xl, 6);
    assert.ok(treaty.paid.xl > 4_000_000);
    assert.equal(metrics.xlPaid.value(g), treaty.paid.xl);
    assert.ok(ratio(g) > 100 && ratio(idle()) < 100);
    forecast(160);
    const exposed = idle("Licence revoked");
    assert.equal(exposed.solvencyReview?.outcome, "failedA");
  },

  solvency({ g, advance, finish, idle, forecast }) {
    assert.equal(Math.round(ratio(g)), 137);
    assert.equal(g.products[Line.Car]?.base, 596);
    advance(2);
    range("higher premium", g.products[Line.Car]!.base, 830, 870);
    finish();
    const growing = idle();
    assert.ok(g.policies > 0 && g.policies < growing.policies);
    assert.ok(ratio(g) > 100 && ratio(g) > ratio(growing));
    assert.ok(ratio(growing) < 100);
    forecast(300);
    assert.ok(g.products[Line.Car] && ratio(g) > 100);
    idle("Licence revoked");
  },

  invest({ g, advance, finish, idle }) {
    assert.equal(bonds(g) + equities(g) + shorts(g), 0);
    assert.equal(totals(g).investments, 0);
    const solvency = ratio(g);
    advance();
    assert.equal(Math.round(bonds(g)), 2_000_000);
    advance();
    assert.equal(Math.round(equities(g)), 400_000);
    advance();
    assert.equal(Math.round(shorts(g)), 100_000);
    assert.ok(ratio(g) < solvency);
    finish();
    const cash = idle();
    assert.ok(totals(g).investments > 0);
    assert.equal(totals(cash).investments, 0);
    assert.ok(ratio(g) < ratio(cash));
  },

  systems({ g, advance, finish, elapsed, forecast }) {
    assert.equal(g.teams[Team.ICT].count, 0);
    const debt = metrics.debt.value(g);
    range("technical debt", debt, 20, 22);
    assert.equal(bonus(g, "correspondence"), 0);
    advance(2);
    assert.equal(g.teams[Team.ICT].count, 2);
    assert.deepEqual(g.rd.backlog, ["tickets"]);
    advance();
    range("delivery days", elapsed(), 30, 60);
    assert.equal(g.rd.done.tickets, g.day);
    assert.equal(bonus(g, "correspondence"), 0.7);
    const atDelivery = metrics.debt.value(g);
    finish();
    assert.equal(metrics.correspondence.value(g), 70);
    assert.ok(metrics.debt.value(g) < atDelivery);
    forecast(365);
    assert.ok(metrics.debt.value(g) < 1);
  },

  outage({ g, advance, finish, elapsed, idle, forecast }) {
    assert.ok(operationsPaused(g));
    assert.equal(metrics.outage.value(g), 21);
    const cash = g.cash,
      waiting = g.queue.length;
    advance();
    assert.equal(metrics.outage.value(g), 11);
    assert.ok(g.cash < cash && operationsPaused(g));
    advance();
    assert.equal(elapsed(), 11);
    assert.ok(!operationsPaused(g) && operationsPaused(idle()));
    const backlog = g.queue.length;
    assert.ok(backlog > waiting);
    finish();
    assert.ok(g.queue.length < backlog && g.rep > idle().rep + 10);
    forecast(60);
    assert.ok(g.queue.length < backlog && g.rep > idle().rep);
  },

  instant({ g, advance, finish, idle }) {
    assert.equal(g.rules.stp6, 0);
    assert.ok(!g.recent.some((q) => q.instant));
    const queue = g.queue.map((q) => q.id),
      work = metrics.workload.value(g);
    assert.equal(queue.length, 5);
    advance();
    assert.equal(g.rules.stp6, 2000);
    assert.deepEqual(
      g.queue.map((q) => q.id),
      queue,
    );
    finish();
    const instant = g.recent.filter((q) => q.instant);
    assert.ok(instant.length > 0);
    assert.ok(metrics.automated.value(g) > 0);
    assert.ok(instant.every((q) => q.amount <= 2000 && !queue.includes(q.id)));
    const manual = idle();
    assert.ok(metrics.workload.value(g) < work);
    assert.ok(metrics.workload.value(g) < metrics.workload.value(manual));
    assert.ok(g.queue.length < manual.queue.length);
  },

  branch({ g, advance, finish, idle, elapsed }) {
    assert.equal(marketAccess(g, City.Brennick), 0.35);
    const cash = g.cash;
    advance();
    assert.equal(cash - g.cash, 75000);
    assert.equal(g.offices[City.Brennick].opens - g.day, 60);
    assert.equal(marketAccess(g, City.Brennick), 0.35);
    finish();
    assert.equal(elapsed(), 180);
    assert.equal(marketAccess(g, City.Brennick), 0.7);
    assert.equal(metrics.brennick.value(g), localPolicies(g, City.Brennick));
    assert.ok(
      metrics.brennick.value(g) > localPolicies(idle(), City.Brennick) + 100,
    );
  },

  books({ g, advance, finish, elapsed }) {
    assert.equal(g.day, 400);
    assert.equal(g.reports.length, 1);
    advance();
    const year = statement(g, g.lineHistory.at(-1)!).totals;
    const loss = year.incurred + year.costs - year.premium;
    range("last year's underwriting loss", loss, 600000, 650000);
    advance();
    const combined = (100 * (year.incurred + year.costs)) / year.premium;
    assert.equal(Math.round(combined), 108);
    assert.equal(g.reports[0].combined, combined);
    finish();
    assert.equal(elapsed(), 0);
    assert.equal(metrics.combined.value(g), combined);
    assert.equal(Math.round(metrics.annualResult.value(g)), -Math.round(loss));
  },

  exam({ g, lesson, advance, finish, elapsed }) {
    queueBriefing(lesson, g, 53);
    assert.ok(g.rep < 40);
    assert.equal(g.teams[Team.Service].count, 0);
    assert.deepEqual(g.reinsurance.next, { xl: 0, stop: 0 });
    const teams = [
      Team.Claims,
      Team.Underwriting,
      Team.Service,
      Team.Compliance,
    ];
    const expired = g.desk.expired;
    advance(4);
    assert.deepEqual(
      teams.map((t) => g.teams[t].count),
      [7, 5, 5, 2],
    );
    advance();
    assert.ok(elapsed() > 0 && g.rep < 50);
    assert.equal(overdueClaims(g), 0);
    assert.ok(g.day < 365);
    advance(2);
    assert.equal(g.reinsurance.next.xl, 6);
    assert.equal(g.prevention[0].key, "local");
    finish();
    range("days to pass", elapsed(), 1, 400);
    for (const team of teams) assert.ok(g.teams[team].load <= g.p.load);
    assert.ok(g.desk.expired - expired < 150);
    assert.equal(g.reinsurance.years[1].xl, 6);
    assert.ok(g.prevention[0].spent > 0);
    assert.ok(g.queue.length < 20 && g.rep >= 50 && ratio(g) >= 150);
    assert.equal(overdueClaims(g), 0);
  },
};

test("every tutorial has independent balance checks", () => {
  assert.deepEqual(Object.keys(checks).sort(), lessons.map((l) => l.id).sort());
});

for (const lesson of lessons) {
  test(`tutorial ${lesson.id} — ${lesson.title}`, () => {
    const s = scenario(lesson);
    checks[lesson.id](s);
    s.assertComplete();
  });
}
