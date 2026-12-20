import test from "node:test";
import assert from "node:assert/strict";
import { createChartWindow } from "./chartWindow";

test("workload alerts stop fast play on day 14 only and start disabled", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  let advance!: () => void;
  window.setInterval = (callback: () => void) => {
    advance = callback;
    return 1;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const store = await import("../src/stores/game");
  store.restart(173);
  store.toggleWorkloadAlerts();
  store.restart(173);
  assert.equal(store.workloadAlerts, false);
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  for (const team of [0, 1, 2])
    if (!g.teams[team].count) store.dispatch({ kind: "staff", team, delta: 1 });
  Object.assign(g.p, { load: -1, weeks: 0, sick: 0.02 });
  g.teams[0].over = 13;
  g.teams[1].over = 11;
  g.teams[2].over = 11;
  g.teams[6].count = 0;
  g.teams[6].over = 14;
  g.teams[1].sick = 0.1;
  g.day = 4;
  function second() {
    now += 1000;
    advance();
  }
  store.changeSpeed(2);
  second();
  assert.equal(g.teams[0].over, 14);
  assert.equal(store.workforceAlertDue(), false);
  store.toggleWorkloadAlerts();
  store.changeSpeed(4);
  second();
  assert.equal(g.day, 7);
  assert.deepEqual(store.workloadTeams, [1, 2]);
  assert.deepEqual(store.sickLeaveTeams, [1]);
  second();
  assert.equal(g.day, 7);
  store.dismissWorkforceAlert();
  second();
  assert.ok(g.day > 7);
  assert.equal(store.workforceAlertDue(), false);
  g.p.load = 100;
  second();
  assert.equal(g.teams[1].over, 0);
});
