import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import { processClaimQueue } from "../src/engine/claims";
import { create, defaults, standard } from "../src/engine/model";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";

// Hold the date and IDs fixed so every scenario uses the same complaint draws.
function waiting(daysLate: number, load = 0) {
  const g = create(42, { ...defaults, samples: 500, late: 9 });
  g.day = 100;
  Object.assign(g.teams[4], { count: Number(load > 0), skill: 3, load });
  g.queue = Array.from({ length: 10_000 }, (_, i) => ({
    id: i + 1,
    day: g.day - g.p.late - daysLate,
    incidentDay: 0,
    agent: 0,
    area: 0,
    line: 0,
    amount: 500,
    score: 0,
    shop: 0,
    status: "Pending",
    fraud: "",
  }));
  processClaimQueue(g);
  return g;
}

test("complaints start after the report deadline and rise even with full service", () => {
  const onTime = waiting(0);
  assert.equal(onTime.complaints, 0);
  const first = waiting(1, 1);
  assert.ok(first.complaints > 0);
  assert.equal(first.impact.current.waitRep, 0);
  assert.ok(
    Math.abs(
      first.impact.current.claimRep - first.complaints * first.p.complaint,
    ) < 1e-9,
  );
  const month = waiting(30, 1);
  assert.ok(first.complaints < month.complaints);
  assert.ok(month.complaints < waiting(90, 1).complaints);
  assert.ok(month.complaints < waiting(30, 2).complaints);
  const unstaffed = waiting(30);
  assert.equal(unstaffed.complaints, 102);
  assert.equal(month.complaints, 51);
  assert.equal(
    unstaffed.audit.complaintStats?.counts.claims,
    unstaffed.complaints,
  );
  assert.equal(unstaffed.audit.complaintStats?.unstaffed, 0);
  assert.equal(unstaffed.rng, onTime.rng);
  assert.equal(unstaffed.queue.length, 10_000);
  unstaffed.queue = [];
  unstaffed.day++;
  processClaimQueue(unstaffed);
  assert.equal(unstaffed.complaints, 102);
});

test("a staffed company with no handlers replays complaints across a save", () => {
  const g = create(42);
  const logs: Playtest["logs"] = [
    { day: 0, kind: "decision", action: { kind: "office", city: 0 } },
    { day: 0, kind: "decision", action: { kind: "staff", team: 4, delta: 1 } },
    {
      day: 0,
      kind: "decision",
      action: { kind: "product", line: 0, value: standard(g.p, 0) },
    },
  ];
  for (const entry of logs) assert.ok(act(g, entry.action!));
  for (let day = 0; day < 120; day++) tick(g);
  const saved = deserializeGame(serializeGame(g));
  const before = g.audit.complaintStats?.counts.claims ?? 0;
  for (const game of [g, saved])
    for (let day = 120; day < 180; day++) tick(game);
  assert.equal(g.day, 180);
  assert.ok(g.audit.complaintStats!.counts.claims > before);
  assert.ok(g.teams[4].count);
  for (const copy of [
    saved,
    replay({ seed: g.seed, logs, day: g.day }, { strict: true }),
  ]) {
    assert.deepEqual(copy.audit.complaintStats, g.audit.complaintStats);
    assert.equal(copy.rep, g.rep);
    assert.equal(copy.rng, g.rng);
  }
});
