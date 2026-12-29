import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { tick } from "../src/engine/tick";
import { renewalDays } from "../src/engine/partnerDeals";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { Screen } from "../src/lib/screens";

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
  store.game.offers[0].arrives = 1;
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
  // An anniversary pauses a running browser clock until the player views
  // or dismisses the proposal. No automatic decision is made for them.
  store.dispatch({ kind: "accept", id: 0 });
  store.dispatch({ kind: "staff", team: 1, delta: 2 });
  const g = store.game;
  while (g.day < 367 && !g.ending) tick(g);
  g.marketNews.readDay = g.day;
  now += 420;
  advance();
  assert.equal(g.day, 368);
  assert.equal(store.opportunity, 0);
  now += 500;
  advance();
  assert.equal(g.day, 368);
  store.closeOpportunity(true);
  assert.equal(store.screen, Screen.Partners);
  assert.equal(store.partnerFocus, 0);
  assert.equal(store.speed, 0);
  assert.ok(g.offers[0].deal.renewal);

  const deadline = g.day + renewalDays;
  while (g.day < deadline - 1 && !g.ending) tick(g);
  g.marketNews.readDay = g.day;
  store.changeSpeed(4);
  now += 1000;
  advance();
  assert.equal(g.day, deadline);
  assert.deepEqual(store.missedPartnerRenewals(g), [0]);
  assert.ok(store.newsDue(deserializeGame(serializeGame(g))));
  now += 1000;
  advance();
  assert.equal(g.day, deadline);
  store.dismissPaper();
  assert.equal(store.newsDue(g), false);
  assert.deepEqual(
    store.missedPartnerRenewals(deserializeGame(serializeGame(g))),
    [],
  );
});
