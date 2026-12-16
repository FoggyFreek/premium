import test from "node:test";
import assert from "node:assert/strict";
import { create, defaults, type Claim } from "../src/engine/model";
import { act, settle } from "../src/engine/actions";
import { auditChance, inspectRecords } from "../src/engine/audit";
import { tick } from "../src/engine/tick";
import { replay } from "../src/engine/replay";

test("scrutiny raises audit odds but complaints alone cannot prove wrongdoing", () => {
  const g = create(22);
  const calm = auditChance(g);
  g.step = 1;
  assert.ok(auditChance(g) > calm);
  const watched = auditChance(g);
  g.ethics = 15;
  g.complaints = 120;
  assert.ok(auditChance(g) > watched);
  g.step = 0;
  g.p.investigate = 1;
  g.day = 31;
  assert.equal(inspectRecords(g), "Clear");
  assert.equal(g.step, 0);
  assert.equal(g.audit.pending, false);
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

test("only new telemetry enables the independent monthly audit stream", () => {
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
  const legacy = replay(run);
  const updated = replay({ ...run, auditStart: 0 });
  assert.equal(legacy.audit.reports.length, 0);
  assert.equal(updated.audit.reports.length, 1);
  assert.equal(legacy.rng, updated.rng);
});
