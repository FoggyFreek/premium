import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { auditFine, inspectRecords } from "../src/engine/audit";
import { rankedSeed, startCompany } from "../src/engine/campaign";
import { misleadingSale, wordOfMouth } from "../src/engine/conduct";
import { schedule } from "../src/engine/coverage";
import { paperDue } from "../src/engine/marketNews";
import { world, type Claim } from "../src/engine/model";
import { auditCompany } from "../src/engine/regulation";
import { replay } from "../src/engine/replay";
import { payClaim } from "../src/engine/settlement";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";

function founder() {
  const g = startCompany(
    { name: "Atlas", mode: "ranked", years: 3 },
    rankedSeed(3),
    "test",
  );
  assert.ok(act(g, { kind: "office", city: 3 }));
  return g;
}

test("word of mouth hurts both ratings without inventing evidence or repeated editions", () => {
  const g = founder();
  g.day = 1;
  const { rep, ethics } = g;
  wordOfMouth(g, "sales");
  assert.ok(paperDue(g));
  assert.equal(g.rep, rep - 0.12);
  assert.equal(g.ethics, ethics - 0.2);
  assert.equal(g.complaints, 0);
  assert.ok(Object.values(g.audit.evidence).every((n) => !n));
  const restored = deserializeGame(serializeGame(g));
  assert.ok(paperDue(restored));
  assert.ok(act(restored, { kind: "readPaper" }));
  assert.ok(!paperDue(restored));
  restored.day += 89;
  wordOfMouth(restored, "exclusion");
  assert.ok(!paperDue(restored));
  restored.day++;
  wordOfMouth(restored, "refusal");
  assert.ok(paperDue(restored));
  assert.equal(restored.audit.rumours, 3);
  assert.equal(restored.audit.column?.topic, "refusal");
  assert.equal(
    restored.newsArchive.filter((n) => n.headline.startsWith("Rumour mill"))
      .length,
    2,
  );
});

test("sales reactions scale with grouped applications and leave other random streams alone", () => {
  const g = founder();
  const { rng } = g,
    auditRng = g.audit.rng;
  misleadingSale(g, 1, 20000);
  assert.equal(g.audit.evidence.misleading, 20000);
  assert.ok(g.complaints > 1);
  assert.equal(g.complaints, g.audit.complaintStats?.counts.conduct);
  assert.ok(g.audit.rumours! > 1);
  assert.equal(g.rng, rng);
  assert.equal(g.audit.rng, auditRng);
});

test("only real cuts to valid in-house payouts can trigger exclusion complaints", () => {
  const g = founder();
  act(g, { kind: "rule", key: "hide", value: 1 });
  const claim = (id: number): Claim => ({
    id,
    agent: 0,
    area: 0,
    line: 0,
    amount: 100,
    score: 0,
    day: g.day,
    status: "Pending",
    fraud: "",
    shop: 0,
  });
  for (let id = 1; id <= 300; id++) {
    payClaim(g, claim(id), false, world.partners[0]);
    payClaim(g, claim(id), false, null, "overturned");
    payClaim(g, claim(id), false, null, "grant");
    payClaim(g, { ...claim(id), fraud: "Staged" }, false, null);
    payClaim(g, { ...claim(id), amount: 0.01 }, false, null);
  }
  assert.equal(g.complaints, 0);
  assert.equal(g.audit.rumours, undefined);
  const { rng } = g;
  for (let id = 1; id <= 300; id++) {
    const q = claim(id);
    payClaim(g, q, false, null);
    assert.equal(q.paid, 95);
  }
  assert.ok(g.complaints > 0 && g.audit.rumours! > 0);
  assert.equal(g.complaints, g.audit.complaintStats?.counts.conduct);
  assert.equal(g.rng, rng);
});

test("first and closing findings charge fresh harm once, alongside the insider levy", () => {
  const g = founder();
  g.day = 100;
  g.complaints = 100;
  g.audit.evidence.refused = 2;
  const start = g.cash;
  assert.equal(inspectRecords(g, "daily"), "Warning");
  assert.equal(g.cash, start - 11000);
  assert.equal(g.y.items.fines, 11000);
  assert.equal(auditFine(g.audit.reports[0]), 11000);
  g.day = 1095;
  auditCompany(g, "monthly");
  assert.equal(g.audit.reports.at(-1)?.outcome, "Clear");
  assert.equal(g.cash, start - 11000);

  const closing = founder();
  closing.day = 1095;
  closing.audit.evidence.misleading = 1000;
  closing.audit.evidence.insider = 1;
  auditCompany(closing, "monthly");
  const report = closing.audit.reports[0];
  assert.equal(report.outcome, "Warning");
  assert.equal(report.penalty, 5000);
  assert.equal(auditFine(report), 5000 + report.final!.fine);
  assert.equal(closing.y.items.fines, auditFine(report));
  assert.equal(closing.month.c, auditFine(report));
  assert.equal(closing.cash, start - auditFine(report));
  auditCompany(closing, "monthly");
  assert.equal(closing.audit.reports.length, 1);
  assert.equal(closing.y.costs, auditFine(report));
});

test("Founder misconduct replays the same applications, rumours, claims and finances", () => {
  const g = founder();
  const logs = [
    { day: 0, kind: "decision", action: { kind: "office" as const, city: 3 } },
  ];
  const actions = [
    { kind: "product", line: 0, value: schedule(g.p, 0) },
    { kind: "rule", key: "mislead", value: 1 },
    { kind: "rule", key: "hide", value: 1 },
    { kind: "staff", team: 1, delta: 1 },
  ] as const;
  for (const a of actions) assert.ok(act(g, a));
  while (!g.ending && g.day < 180) tick(g);
  const copy = replay(
    {
      seed: g.seed,
      campaign: g.campaign!,
      day: g.day,
      logs: [
        ...logs,
        ...actions.map((action) => ({ day: 0, kind: "decision", action })),
      ],
    },
    { strict: true },
  );
  assert.ok(g.audit.rumours);
  assert.deepEqual(copy.audit, g.audit);
  assert.deepEqual(copy.newsArchive, g.newsArchive);
  assert.equal(copy.cash, g.cash);
  assert.equal(copy.ethics, g.ethics);
  assert.equal(copy.rep, g.rep);
});
