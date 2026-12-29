import test from "node:test";
import assert from "node:assert/strict";
import { create, defaults, type Claim } from "../src/engine/model";
import { act, complain, settle } from "../src/engine/actions";
import { regulatorNews } from "../src/engine/marketNews";
import {
  auditChance,
  complaintFinding,
  complaintPressure,
  inspectRecords,
  recentComplaints,
} from "../src/engine/audit";
import { report, tick } from "../src/engine/tick";
import { replay } from "../src/engine/replay";

test("complaints below the threshold raise audit odds without a finding", () => {
  const g = create(22);
  const calm = auditChance(g);
  g.step = 1;
  assert.ok(auditChance(g) > calm);
  const watched = auditChance(g);
  g.ethics = 15;
  g.complaints = 99;
  assert.ok(auditChance(g) > watched);
  g.step = 0;
  g.p.investigate = 1;
  g.day = 31;
  assert.equal(inspectRecords(g), "Clear");
  assert.equal(g.step, 0);
  assert.equal(g.audit.pending, false);
});

test("100 unreviewed complaints force a daily audit even during cooldown", () => {
  const g = create(22, { ...defaults, investigate: 0 });
  act(g, { kind: "office", city: 0 });
  const rng = g.audit.rng;
  g.complaints = 99;
  tick(g);
  assert.equal(g.audit.reports.length, 0);
  complain(g, "claims");
  tick(g);
  const warning = regulatorNews(g)?.audit;
  assert.equal(warning?.day, 2);
  assert.equal(warning?.outcome, "Warning");
  assert.equal(warning?.evidence.complaints, 100);
  assert.equal(g.audit.pending, true);
  assert.ok(act(g, { kind: "closeAudit" }));
  g.complaints += 99;
  tick(g);
  assert.equal(g.audit.reports.length, 1);
  assert.equal(g.audit.pending, false);
  complain(g, "partners");
  complain(g, "cyber");
  tick(g);
  assert.equal(g.audit.reports.length, 2);
  assert.equal(g.audit.reports[1].evidence.complaints, 101);
  assert.equal(g.ending, "Licence revoked");
  assert.equal(g.reports[0].ending, g.ending);
  assert.equal(g.audit.rng, rng);
});

test("complaints trigger just one audit at month end and at the final close", () => {
  const g = create(22, { ...defaults, years: 1, investigate: 0 });
  act(g, { kind: "office", city: 0 });
  const rng = g.audit.rng;
  for (let day = 1; day <= 30; day++) tick(g);
  g.complaints = 100;
  tick(g);
  assert.notEqual(g.audit.rng, rng);
  assert.equal(g.audit.reports.length, 1);
  assert.equal(g.audit.reports[0].outcome, "Warning");
  for (let day = 32; day <= 364; day++) tick(g);
  g.complaints += 100;
  tick(g);
  assert.equal(g.audit.reports.length, 2);
  assert.ok(g.audit.reports[1].final);
  assert.equal(g.audit.reports[1].evidence.complaints, 100);
  assert.equal(g.audit.pending, false);
  assert.equal(g.ending, "Licence revoked");
});

test("a clear audit resets the complaint count but preserves a prior warning", () => {
  const g = create(22);
  g.p.investigate = 10;
  g.day = 31;
  g.complaints = 100;
  assert.equal(complaintFinding(g).excessive, true);
  assert.equal(inspectRecords(g), "Warning");
  assert.equal(g.audit.pending, true);
  assert.equal(g.step, 1);
  assert.equal(g.audit.reports[0].evidence.complaints, 100);
  assert.equal(complaintFinding(g).count, 0);
  assert.equal(complaintPressure(g), 3);
  g.day += 200;
  g.complaints += 99;
  assert.equal(inspectRecords(g), "Clear");
  assert.equal(g.ending, "");
  g.day = 365;
  g.complaints += 120;
  assert.equal(inspectRecords(g), "Licence revoked");
  assert.equal(g.audit.reports.at(-1)!.evidence.complaints, 120);
  assert.equal(g.ending, "Licence revoked");
});

test("complaints fade from regulatory risk over the following year", () => {
  const g = create(22);
  const close = (complaints: number) => {
    g.complaints = complaints;
    g.reports.push(report(g));
    g.period++;
    g.day = g.period * 365;
  };
  g.complaints = 80;
  g.day = 200;
  assert.equal(recentComplaints(g), 80);
  close(100);
  // The annual close itself changes nothing.
  assert.equal(recentComplaints(g), 100);
  assert.equal(complaintFinding(g).excessive, true);
  assert.equal(complaintPressure(g), 1 + 100 / g.p.complaints);
  g.day += 73;
  assert.ok(Math.abs(recentComplaints(g) - 80) < 1e-9);
  assert.equal(complaintFinding(g).excessive, false);
  g.complaints += 10;
  assert.ok(Math.abs(recentComplaints(g) - 90) < 1e-9);
  close(110);
  assert.equal(recentComplaints(g), 10);
  close(110);
  assert.equal(recentComplaints(g), 0);
  assert.equal(complaintPressure(g), 1);
  assert.equal(g.complaints, 110);
  g.complaints += 10_000;
  assert.equal(complaintPressure(g), 3);
});

test("a failed company keeps its recent complaints on screen", () => {
  const g = create(22);
  g.day = 100;
  g.complaints = 40;
  g.ending = "Bankrupt";
  g.reports.push(report(g));
  assert.equal(recentComplaints(g), 40);
});

test("an audit catches wrongful refusals after a rule is disabled and never counts a case twice", () => {
  const g = create(2);
  act(g, { kind: "office", city: 1 });
  g.p.denial = 1;
  g.p.investigate = 10;
  const claim: Claim = {
    id: 1,
    agent: 0,
    area: 0,
    line: 0,
    amount: 500,
    score: 0,
    day: 1,
    status: "Pending",
    fraud: "",
    shop: 0,
  };
  g.rules.deny = 1;
  settle(g, { ...claim, fraud: "Staged" });
  assert.equal(g.audit.evidence.refused, 0);
  settle(g, claim);
  assert.equal(g.audit.complaintStats?.counts.conduct, 1);
  assert.equal(g.audit.complaintStats?.unstaffed, 0);
  g.rules.deny = 0;
  g.day = 31;
  assert.equal(inspectRecords(g), "Warning");
  assert.equal(g.step, 1);
  assert.equal(g.audit.pending, true);
  assert.equal(g.audit.reports[0].evidence.refused, 1);
  g.day += 30;
  assert.equal(inspectRecords(g), undefined);
  g.day += 200;
  assert.equal(inspectRecords(g), "Clear");
  assert.equal(g.ending, "");
  g.rules.deny = 1;
  settle(g, { ...claim, id: 2 });
  g.day += 200;
  assert.equal(inspectRecords(g), "Licence revoked");
  assert.equal(g.step, 5);
  assert.equal(g.ending, "Licence revoked");
  const day = g.day;
  tick(g);
  assert.equal(g.day, day);
});

test("closing audit ignores cooldown and books a day of paused access exactly once", () => {
  const g = create(22, {...defaults, years: 1, investigate: 0});
  act(g, {kind:"office", city: 0});
  for (let i=0; i<364; i++) tick(g);
  g.p.investigate = 10;
  assert.equal(inspectRecords(g), "Clear");
  g.p.investigate = 0;
  for (const value of [1,0,1,0]) act(g,{kind:"rule", key:"inside",value});
  tick(g);
  const review = g.audit.reports.at(-1)!;
  assert.equal(review.outcome, "Warning");
  assert.equal(review.final!.insiderDays, 1);
  assert.equal(g.last.items.fines, review.final!.fine);
  assert.ok(Math.abs((g.cash+review.final!.fine)*0.01-review.final!.fine)<0.001);
  assert.equal(g.audit.pending,false);
  assert.equal(g.reports[0].costs, g.last.costs);
});

test("closing audit counts earlier insider findings even with no new evidence", () => {
  const g = create(22, {...defaults, years:1, investigate:0});
  act(g,{kind:"office",city:0});
  for(let i=0;i<334;i++) tick(g);
  act(g,{kind:"rule",key:"inside",value:1});
  for(let i=0;i<30;i++) tick(g);
  act(g,{kind:"rule",key:"inside",value:0});
  g.p.investigate = 10;
  assert.equal(inspectRecords(g), "Warning");
  assert.equal(g.audit.reports.at(-1)!.evidence.insider,30);
  tick(g);
  assert.equal(g.ending,"Licence revoked");
  assert.equal(g.audit.reports.at(-1)!.final!.insiderDays,30);
  assert.equal(g.audit.reports.at(-1)!.evidence.insider,0);
  assert.equal(g.reports[0].ending,"Licence revoked");
});

test("replay reproduces the independent monthly audit stream", () => {
  const initial = { ...defaults, investigate: 10 };
  const run = {
    seed: 77,
    initial,
    day: 32,
    logs: [
      {
        kind: "decision",
        day: 0,
        action: { kind: "office" as const, city: 1 },
      },
    ],
  };
  const copy = replay(run);
  assert.equal(copy.audit.reports.length, 1);
  assert.deepEqual(copy.audit, replay(run).audit);
});
