import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../src/engine/model";
import { buckets, logDecision, recordDay } from "../src/engine/journal";

test("the timeline groups decisions by displayed date and retains day-end stats across saves", () => {
  const g = create(123);
  g.day = 30;
  logDecision(g, { kind: "staff", team: 0, delta: 2 });
  logDecision(g, { kind: "trade", sector: 1, amount: 5000 });
  g.day++;
  g.policies = 124;
  recordDay(g);
  logDecision(g, { kind: "staff", team: 0, delta: -1 });
  g.policies = 140;
  const rows = buckets(JSON.parse(JSON.stringify(g)), "month");
  assert.deepEqual(
    rows.map((r) => r.entries.length),
    [2, 1],
  );
  assert.deepEqual(
    rows.map((r) => r.values?.[3]),
    [124, 140],
  );
  assert.equal(buckets(g, "day")[0].values, undefined);
  g.day = 365;
  g.ending = "The quiet survivor";
  assert.equal(buckets(g, "month").length, 12);
  assert.equal(buckets(g, "year").length, 1);
  assert.equal(buckets(g, "day").length, 365);
  assert.equal(create(124).journal, undefined);
});
