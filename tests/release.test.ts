import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { balance } from "../src/engine/model";
import { result } from "../src/engine/campaign";
import { deserializeGame, saveKey } from "../src/stores/save";

test("ranked starts, resumed tabs and the final day require the live balance", async (t) => {
  const { window } = new JSDOM("", { url: "http://localhost/" });
  t.after(() => window.close());
  Object.assign(globalThis, {
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
  let tick!: () => void, poll!: () => void;
  window.setInterval = (callback: () => void, ms?: number) => {
    if (ms === 100) tick = callback;
    if (ms === 60000) poll = callback;
    return 1;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  let live: string | null = balance.version;
  let calls = 0;
  t.mock.method(
    globalThis,
    "fetch",
    async (path: string, options: RequestInit) => {
      assert.equal(path, "/api/scores?release");
      assert.equal(options.cache, "no-store");
      calls++;
      return live
        ? Response.json({ version: live })
        : new Response(null, { status: 503 });
    },
  );
  const store = await import("../src/stores/game");
  const stop = store.watchRelease();
  t.after(stop);
  const setup = { mode: "ranked", years: 3, name: "Example" } as const;
  await store.launch(setup);
  assert.equal(calls, 1);
  const g = store.game;
  store.dispatch({ kind: "office", city: 0 });
  g.marketNews.headlines = [];
  live = "9.0.0";
  window.dispatchEvent(new window.Event("focus"));
  assert.equal(calls, 2);
  await store.checkRelease();
  assert.equal(store.releaseNotice(), "stale");
  assert.equal(store.speed, 0);
  assert.equal(deserializeGame(localStorage.getItem(saveKey)!).office, 0);
  store.changeSpeed(4);
  assert.equal(store.speed, 0);
  assert.equal(
    store.dispatch({ kind: "trade", sector: 0, amount: g.p.investUnit }),
    false,
  );
  await assert.rejects(store.launch(setup), /Reload/);
  assert.equal(store.game, g);
  assert.ok(!g.ending);
  live = null;
  await store.checkRelease();
  assert.equal(store.releaseNotice(), "stale");
  live = balance.version;
  poll();
  await store.checkRelease();
  assert.equal(store.releaseNotice(), undefined);
  live = null;
  await store.checkRelease();
  assert.equal(store.releaseNotice(), "offline");
  live = balance.version;
  await store.checkRelease();
  g.day = 365 * 3 - 1;
  g.marketNews.readDay = g.day;
  store.changeSpeed(4);
  live = "9.0.0";
  now += 1000;
  const before = calls;
  tick();
  assert.equal(calls, before + 1);
  await store.checkRelease();
  assert.equal(g.day, 1094);
  assert.equal(store.releaseNotice(), "stale");
  live = balance.version;
  await store.checkRelease();
  g.balanceVersion = "0.88.0";
  assert.equal(store.releaseNotice(), "old");
  store.changeSpeed(4);
  assert.equal(store.speed, 0);
  store.continueUnranked();
  store.changeSpeed(4);
  assert.equal(store.speed, 4);
  assert.equal(g.campaign?.mode, "ranked");
  assert.equal(result(g).eligible, false);
  assert.equal(store.releaseNotice(), undefined);
});
