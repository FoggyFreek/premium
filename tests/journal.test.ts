import test from "node:test";
import assert from "node:assert/strict";
import { create, standard, type Action } from "../src/engine/model";
import { buckets, logDecision, recordDay } from "../src/engine/journal";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { logKey, saveKey, deserializeGame } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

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

test("the last accepted setting survives interleaved edits, autosave, reload and the next tick", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  window.setInterval = () => 1;
  let store = await import("../src/stores/game");
  store.restart(537);
  const send = (a: Action) => assert.ok(store.dispatch(a), JSON.stringify(a));
  const run = (): Playtest => JSON.parse(store.telemetry());
  const decisions = () =>
    run()
      .logs.filter((e) => e.kind === "decision")
      .map((e) => e.action);
  const training = (value: number): Action => ({
    kind: "rule",
    key: "training",
    value,
  });
  const office = { kind: "office", city: 0 } as const;
  const hire = { kind: "staff", team: 1, delta: 1 } as const;
  send(office);
  for (let value = 1000; value <= 30000; value += 1000) send(training(value));
  send(hire);
  send(hire);
  store.changeSpeed(0);
  send({ kind: "sprintCapacity", value: 60 });
  send({ kind: "backlog", projects: ["tickets"] });
  send({ kind: "sprintCapacity", value: 80 });
  send({ kind: "backlog", projects: [] });
  assert.equal(store.dispatch({ kind: "sprintCapacity", value: 0 }), false);
  const expected = [
    office,
    training(30000),
    hire,
    hire,
    { kind: "sprintCapacity", value: 80 },
    { kind: "backlog", projects: [] },
  ];
  assert.deepEqual(decisions(), expected);
  window.dispatchEvent(new window.Event("pagehide"));
  const saved = deserializeGame(localStorage.getItem(saveKey)!);
  assert.equal(saved.journal!.entries.length, expected.length);
  assert.match(saved.journal!.entries.at(-2)!.label, /80%/);
  assert.deepEqual(
    JSON.parse(localStorage.getItem(logKey)!),
    run().logs.slice(0, -1),
  );

  store = await import(
    new URL("../src/stores/game.ts?reload", import.meta.url).href
  );
  send(training(7000));
  const g = store.game;
  tick(g);
  recordDay(g);
  send(training(9000));
  send(training(12000));
  const [first, second] = buckets(g, "day");
  assert.equal(first.entries.length, expected.length);
  assert.match(first.entries.at(-1)!.label, /training → 7000$/);
  assert.equal(second.entries.length, 1);
  assert.match(second.entries[0].label, /training → 12000$/);
  assert.deepEqual(decisions(), [
    office,
    ...expected.slice(2),
    training(7000),
    training(12000),
  ]);
  assert.deepEqual(buckets(g, "month")[0].entries, [
    ...first.entries,
    ...second.entries,
  ]);
  const played = replay(run(), { strict: true });
  assert.deepEqual(played.teams, g.teams);
  assert.deepEqual(played.y, g.y);
  assert.deepEqual(played.rules, g.rules);
  assert.deepEqual(played.rd.backlog, g.rd.backlog);
  assert.equal(played.rd.sprintCapacity, g.rd.sprintCapacity);

  // These edits have immediate effects, even when the final value is unchanged.
  const terms = standard(g.p, 0);
  send({ kind: "product", line: 0, value: terms });
  send({
    kind: "product",
    line: 0,
    value: { ...terms, base: terms.base + 10 },
  });
  store.rule("inside", 1);
  store.rule("inside", 0);
  assert.equal(buckets(g, "day")[1].entries.length, 3);
  const after = replay(run(), { strict: true });
  assert.deepEqual(after.newsArchive, g.newsArchive);
  assert.equal(after.insideUsed, true);
  assert.deepEqual(after.audit.evidence, g.audit.evidence);
  assert.deepEqual(after.rules, g.rules);
});
