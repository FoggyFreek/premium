import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

test("the default clock advances one day in 1.644s, 822ms or 411ms", async (t) => {
  const { window } = new JSDOM("", { url: "http://localhost/" });
  t.after(() => window.close());
  Object.assign(globalThis, {
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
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
  store.game.marketNews.headlines = [];
  for (const [speed, ms] of [
    [1, 1644],
    [2, 822],
    [4, 411],
  ]) {
    const day = store.game.day;
    store.changeSpeed(speed);
    for (let remaining = ms - 1; remaining > 0; remaining -= 100) {
      now += Math.min(100, remaining);
      advance();
    }
    assert.equal(store.game.day, day);
    now++;
    advance();
    assert.equal(store.game.day, day + 1);
    if (store.opportunity >= 0) store.closeOpportunity();
  }
});
