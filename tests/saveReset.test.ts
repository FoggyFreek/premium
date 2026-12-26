import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { createChartWindow } from "./chartWindow";
import { act } from "../src/engine/actions";
import { startCompany } from "../src/engine/campaign";
import {
  deserializeGame,
  serializeGame,
  saveKey,
  logKey,
} from "../src/stores/save";

test("the reset retires prior autosaves and logs, then saves the new company", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { localStorage: storage, sessionStorage } = window;
  const previous = startCompany(
    { mode: "sandbox", name: "Before", years: 5 },
    70,
    "before",
  );
  act(previous, { kind: "office", city: 0 });
  const old = JSON.parse(serializeGame(previous));
  delete old.saveVersion;
  const raw = JSON.stringify(old);
  storage.setItem("premium:save:6", raw);
  storage.setItem("premium:save:7", "lz:" + LZ.compressToUTF16(raw));
  storage.setItem("premium:log:7", '[{"kind":"decision","day":0}]');
  storage.setItem(
    "premium:save:15",
    JSON.stringify({ ...old, saveVersion: 15 }),
  );
  storage.setItem("premium:log:15", '[{"kind":"decision","day":0}]');
  storage.setItem("premium:preferences", "keep");
  sessionStorage.setItem("premium:panel", "10");
  const store = await import("../src/stores/game");
  assert.equal(store.game.campaign?.id, undefined);
  assert.equal(store.game.office, -1);
  assert.equal(store.game.day, 0);
  assert.equal(sessionStorage.getItem("premium:panel"), null);
  for (const key of [
    "premium:save:6",
    "premium:save:7",
    "premium:log:7",
    "premium:save:15",
    "premium:log:15",
  ])
    assert.equal(storage.getItem(key), null);
  assert.equal(storage.getItem("premium:preferences"), "keep");
  assert.equal(
    JSON.parse(store.telemetry()).logs.some(
      (e: { kind: string }) => e.kind === "decision",
    ),
    false,
  );
  store.restart(42);
  store.dispatch({ kind: "office", city: 1 });
  window.dispatchEvent(new window.Event("pagehide"));
  const resumed = deserializeGame(storage.getItem(saveKey)!);
  assert.equal(resumed.campaign?.id, store.game.campaign?.id);
  assert.equal(resumed.office, 1);
  assert.equal(resumed.seed, 42);
  assert.equal(
    JSON.parse(storage.getItem(logKey)!).filter(
      (e: { kind: string }) => e.kind === "decision",
    ).length,
    1,
  );
});
