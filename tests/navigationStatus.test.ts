import test from "node:test";
import assert from "node:assert/strict";
import {
  claimsStatus,
  partnerStatus,
  reinsuranceStatus,
  researchStatus,
  underwritingStatus,
  workforceStatus,
} from "../src/app/navigationStatus";
import { recordComplaint } from "../src/engine/audit";
import { create, standard, longWaitDays } from "../src/engine/model";
import { filters, manualThreshold } from "../src/engine/underwriting";
import { setLanguage } from "../src/lib/i18n";

test("workforce warnings follow live staffed teams and the service notice", () => {
  const g = create(123);
  const team = g.teams[1];
  team.count = 1;
  team.load = g.p.load;
  team.sick = 0.1;
  for (let i = 0; i < 10; i++) recordComplaint(g, "service");
  assert.deepEqual(workforceStatus(g).warnings, {});
  team.load += 0.1;
  team.sick += 0.01;
  recordComplaint(g, "service");
  g.marketNews.readDay = g.day++;
  assert.deepEqual(workforceStatus(g).warnings, {
    workload: "High workload in Claims",
    sick: "Sick leave above 10% in Claims",
    service: "Customer service unstaffed, 11 complaints",
  });
  team.count = 0;
  g.teams[4].count = 1;
  assert.deepEqual(workforceStatus(g).warnings, {});
});

test("a routine queue keeps its count and only late claims trigger warnings", () => {
  const g = create(123);
  const claim = {
    id: 1,
    agent: 0,
    area: 0,
    line: 0,
    day: 1,
    amount: 500,
    score: 0,
    status: "Open",
    fraud: "",
    shop: 0,
  };
  g.queue.push(claim);
  g.day = claim.day + g.p.late;
  assert.deepEqual(claimsStatus(g), { count: 1, warnings: {} });
  g.day = claim.day + longWaitDays;
  assert.deepEqual(claimsStatus(g).warnings, { overdue: "Overdue claims (1)" });
  g.queue.push({ ...claim, id: 2, day: g.day });
  g.day++;
  assert.deepEqual(claimsStatus(g), {
    count: 2,
    warnings: {
      overdue: "Overdue claims (1)",
      longWait: "Waiting over 30 days (1)",
    },
  });
  g.queue.shift();
  assert.deepEqual(claimsStatus(g), { count: 1, warnings: {} });
});

test("flagged applications warn only while unchecked acceptance is possible", () => {
  const g = create(123);
  const warns = () => !!underwritingStatus(g).warnings?.flagged;
  assert.deepEqual(underwritingStatus(g).warnings, {
    unstaffed: "No underwriter on staff",
  });
  assert.equal(warns(), false);
  g.products[0] = standard(g.p, 0);
  assert.equal(warns(), true);
  g.policies = manualThreshold;
  assert.equal(warns(), false);
  assert.ok(underwritingStatus(g).warnings?.unstaffed);
  g.teams[0].count = 1;
  assert.deepEqual(underwritingStatus(g).warnings, {});
  assert.equal(warns(), false);
  g.rules.skipConditions = 1;
  assert.equal(warns(), true);
  g.rules.reviewAll = 1;
  assert.equal(warns(), false);
  g.rules.reviewAll = 0;
  for (const [key] of filters) g.rules[key] = 2;
  assert.equal(warns(), false);
});

test("each ICT incident stays visible through recovery and translates on render", (t) => {
  const g = create(123);
  const systems = g.rd.systems;
  const incident = { start: 1, end: 15, helped: true };
  systems[2].outage = { ...incident, kind: "breach" };
  systems[1].outage = { ...incident, kind: "fraud" };
  g.day = 10;
  assert.equal(researchStatus(g).count, 2);
  systems[1].outage = null;
  assert.deepEqual(researchStatus(g).warnings, {
    "breach-1": "Data breach — Customer records stolen",
  });
  t.after(() => setLanguage("en"));
  setLanguage("nl");
  assert.deepEqual(researchStatus(g).warnings, {
    "breach-1": "Datalek — Klantgegevens gestolen",
  });
  systems[2].outage = null;
  assert.deepEqual(researchStatus(g).warnings, {});
});

test("offer deadlines and the January reminder clear when resolved", () => {
  const g = create(123);
  g.day = 340;
  g.annual = 100;
  const offer = g.offers[0];
  offer.arrives = g.day - Math.round(g.p.offerValid) + 3;
  assert.equal(Object.keys(partnerStatus(g).warnings!).length, 1);
  offer.state = "lapsed";
  assert.deepEqual(partnerStatus(g).warnings, {});
  assert.equal(reinsuranceStatus(g).count, 1);
  g.reinsurance.next.xl = 3;
  assert.equal(reinsuranceStatus(g).count, undefined);
});
