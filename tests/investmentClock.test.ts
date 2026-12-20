import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { allocationDays, lockedDays } from "../src/engine/model";
import { Screen } from "../src/lib/screens";

test("investment changes pause the clock so ranked orders share a trading day", async (t) => {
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
  await store.launch({ mode: "ranked", years: 5, name: "Test" });
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  g.marketNews.headlines = [];
  const day = g.day;
  const amount = g.p.investUnit;
  store.changeSpeed(4);
  store.go(Screen.Investments);
  assert.equal(store.speed, 4);

  store.dispatch({ kind: "trade", sector: 0, amount });
  assert.equal(store.speed, 0);
  assert.ok(g.stocks[0].units > 0);
  now += 1000;
  advance();
  assert.equal(g.day, day);
  store.dispatch({ kind: "trade", sector: 1, amount });
  assert.ok(g.stocks[1].units > 0);

  store.changeSpeed(4);
  store.dispatch({ kind: "short", sector: 2, amount });
  assert.ok(g.stocks[2].short);
  assert.equal(store.speed, 0);
  store.changeSpeed(4);
  store.dispatch({ kind: "short", sector: 2, amount: -amount });
  assert.equal(g.stocks[2].short, undefined);
  assert.equal(store.speed, 0);
  store.changeSpeed(4);
  store.dispatch({ kind: "rule", key: "inside", value: 1 });
  assert.equal(store.speed, 0);
  assert.equal(lockedDays(g), 0);

  store.changeSpeed(4);
  now += 411;
  advance();
  assert.equal(g.day, day + 1);
  assert.equal(lockedDays(g), allocationDays - 1);
  store.dispatch({ kind: "trade", sector: 0, amount: -amount });
  assert.equal(store.speed, 4);
});
