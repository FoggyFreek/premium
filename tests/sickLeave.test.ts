import test from "node:test";
import assert from "node:assert/strict";
import { createChartWindow } from "./chartWindow";
import { Screen } from "../src/lib/screens";

test("sick leave pauses fast play once per crossing and resets for a new company", async (t) => {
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
  store.toggleSickLeaveAlerts();
  assert.equal(store.sickLeaveAlerts, false);
  store.restart(173);
  assert.equal(store.sickLeaveAlerts, true);
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  for (const team of [0, 1, 2])
    if (!g.teams[team].count) store.dispatch({ kind: "staff", team, delta: 1 });
  Object.assign(g.p, { load: -1, weeks: 0, sick: 0.02 });
  g.teams[6].count = 0;
  g.teams[0].sick = 0.1;
  g.teams[1].sick = 0.09;
  g.teams[2].sick = 0.08;
  g.day = 6;
  function second() {
    now += 1000;
    advance();
  }
  store.changeSpeed(4);
  second();
  assert.equal(g.day, 7);
  assert.equal(g.teams[2].sick, 0.1);
  assert.deepEqual(store.sickLeaveTeams, [0, 1]);
  second();
  assert.equal(g.day, 7);
  store.dismissWorkforceAlert();
  g.day = 13;
  second();
  assert.deepEqual(store.sickLeaveTeams, [2]);
  store.dismissWorkforceAlert(true);
  assert.equal(store.screen, Screen.Workforce);
  assert.equal(store.speed, 0);
  store.toggleSickLeaveAlerts();
  g.teams[0].sick = 0.1;
  if (store.opportunity >= 0) store.closeOpportunity();
  g.cards = []; // Isolate the alert from the flood emergency on day 14.
  g.day = 20;
  store.changeSpeed(4);
  second();

  assert.ok(g.teams[0].sick > 0.1);
  assert.deepEqual(store.sickLeaveTeams, []);
});
