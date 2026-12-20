import test from "node:test";
import assert from "node:assert/strict";
import { createChartWindow } from "./chartWindow";

test("year-end stops fast ticks until close and respects the final year", async (t) => {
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
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  g.p.years = 3;
  function second() {
    now += 1000;
    advance();
  }
  for (const [year, speed] of [
    [1, 4],
    [2, 2],
    [3, 4],
  ]) {
    g.day = year * 365 - 1;
    store.changeSpeed(speed);
    second();
    assert.equal(g.day, year * 365);
    assert.equal(g.reports.at(-1)?.year, year);
    assert.equal(store.speed, 0);
    assert.notEqual(store.annualReportPause, undefined);
    store.changeSpeed(1);
    second();
    assert.equal(store.speed, 0);
    assert.equal(g.day, year * 365);
    store.closeAnnualReport();
    assert.equal(store.annualReportPause, undefined);
    assert.equal(store.speed, year === 3 ? 0 : speed);
    if (store.opportunity >= 0) store.closeOpportunity();
    if (store.newsDue(g)) store.dismissPaper();
    second();
    assert.equal(
      g.day,
      year * 365 + (year === 3 ? 0 : Math.floor(speed / 1.644)),
    );
  }
});
