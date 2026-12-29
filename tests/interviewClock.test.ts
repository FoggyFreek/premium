import test from "node:test";
import assert from "node:assert/strict";
import { createChartWindow } from "./chartWindow";
import { defaultRuling } from "../src/engine/assessment";
import { schedule } from "../src/engine/coverage";
import type { Interview } from "../src/engine/interviews";
import { tick } from "../src/engine/tick";

test("final decisions auto-close and resume play, while later findings wait for dismissal", async (t) => {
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
  store.restart(1);
  store.dispatch({ kind: "office", city: 1 });
  store.dispatch({ kind: "staff", team: 0, delta: 1 });
  store.dispatch({ kind: "staff", team: 1, delta: 8 });
  const g = store.game;
  for (let line = 0; line < 8; line++)
    store.dispatch({ kind: "product", line, value: schedule(g.p, line) });

  // Play a copy ahead to find the day a wanted case arrives. Unattended play
  // settles the cases in between, just as arrive does.
  function caseDay(wanted: (c: Interview) => boolean) {
    const ahead = structuredClone(g);
    const known = new Set(ahead.interviews!.map((c) => c.claim.id));
    while (!ahead.ending) {
      tick(ahead);
      const c = ahead.interviews![0];
      if (c && !c.result && !known.has(c.claim.id) && wanted(c))
        return ahead.day;
    }
    throw Error("No such case");
  }
  // Skip quiet days, then let the browser clock encounter each interruption.
  function arrive(day: number, speed: number) {
    while (g.day < day - 1 && !g.ending) tick(g);
    if (store.opportunity >= 0) store.closeOpportunity();
    if (store.newsDue(g)) store.dismissPaper();
    store.changeSpeed(speed);
    now += 1000;
    advance();
    assert.equal(g.day, day);
    assert.equal(store.speed, 0);
    const file = g.interviews![0];
    store.reviewInterview(file.claim.id);
    return file;
  }

  const coverage = arrive(
    caseDay((c) => !!c.assessment),
    4,
  );
  assert.ok(coverage.assessment);
  const id = coverage.claim.id;
  store.closeInterviewFile();
  assert.equal(store.speed, 0);
  store.reviewInterview(id);
  assert.equal(store.interviewFocus, id);
  assert.equal(store.speed, 0);
  store.dispatch({
    kind: "assess",
    id,
    ruling: defaultRuling(coverage.assessment),
  });
  assert.ok(coverage.assessment.signed);
  assert.equal(store.interviewFocus, undefined);
  assert.equal(store.speed, 4);
  // An offer can arrive on the same day and independently block the clock.
  if (store.opportunity >= 0) store.closeOpportunity();
  now += 411;
  advance();
  assert.equal(g.day, coverage.claim.day + 1);

  assert.equal(arrive(coverage.reviewDay, 2), coverage);
  assert.ok(coverage.result);
  assert.equal(store.interviewFocus, id);
  assert.equal(store.speed, 0);
  store.closeInterviewFile();
  assert.equal(store.speed, 2);

  const fraud = arrive(
    caseDay((c) => !c.assessment),
    4,
  );
  assert.equal(fraud.assessment, undefined);
  // A refusal without a citation leaves the decision open.
  assert.equal(
    store.dispatch({
      kind: "decideClaim",
      id: fraud.claim.id,
      verdict: "reject",
    }),
    false,
  );
  assert.equal(store.interviewFocus, fraud.claim.id);
  assert.equal(store.speed, 0);
  store.dispatch({ kind: "decideClaim", id: fraud.claim.id, verdict: "grant" });
  assert.ok(fraud.result);
  assert.equal(store.interviewFocus, undefined);
  assert.equal(store.speed, 4);

  store.changeSpeed(0);
  store.reviewInterview(id);
  store.closeInterviewFile();
  assert.equal(store.speed, 0);
});
