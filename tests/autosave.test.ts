import test, { after } from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { createChartWindow } from "./chartWindow";
import { startCompany } from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { standard } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { monthHistory } from "../src/stores/monthHistory";
import {
  deserializeGame,
  monthsKey,
  saveKey,
  serializeGame,
} from "../src/stores/save";

const window = createChartWindow();
const { localStorage: storage } = window;
const pause = () => new Promise((resolve) => setTimeout(resolve, 450));

// Hold each compression until the test releases it, like a slow computer.
const jobs: { raw: string; finish: () => void }[] = [];
let crash = () => {};
class SlowWorker {
  onmessage?: (event: { data: { compressed: string } }) => void;
  onerror?: () => void;
  constructor() {
    crash = () => this.onerror?.();
  }
  postMessage({ raw }: { raw: string }) {
    jobs.push({
      raw,
      finish: () =>
        this.onmessage?.({ data: { compressed: LZ.compressToUTF16(raw) } }),
    });
  }
}
Object.assign(globalThis, { Worker: SlowWorker });

const own = startCompany(
  { mode: "sandbox", name: "Slow", years: 5 },
  70,
  "slow",
);
act(own, { kind: "office", city: 0 });
act(own, { kind: "product", line: 0, value: standard(own.p, 0) });
for (let i = 0; i < 70; i++) tick(own);
// Saves made before months were stored separately still load.
storage.setItem(saveKey, serializeGame(own));
const store = await import("../src/stores/game");

const setItem = window.Storage.prototype.setItem;
const limitStorage = () => {
  window.Storage.prototype.setItem = function (key, value) {
    if (key === saveKey && !value.startsWith("lz:"))
      throw new window.DOMException("Quota", "QuotaExceededError");
    setItem.call(this, key, value);
  };
};
const stored = () =>
  deserializeGame(storage.getItem(saveKey)!, storage.getItem(monthsKey));
async function edit(repeated: number) {
  store.dispatch({ kind: "rule", key: "repeated", value: repeated });
  await pause();
}

test("autosaves store closed months separately", async () => {
  assert.equal(store.game.months.length, 2);
  await edit(1);
  assert.deepEqual(JSON.parse(storage.getItem(saveKey)!).months, []);
  assert.equal(storage.getItem(monthsKey), monthHistory(store.game).text);
  assert.equal(serializeGame(stored()), serializeGame(store.game));
});

test("every finished compression is saved, then only the newest waiting save", async (t) => {
  t.after(() => {
    window.Storage.prototype.setItem = setItem;
  });
  limitStorage();
  await edit(2);
  await edit(0);
  await edit(1);
  assert.equal(jobs.length, 1);
  jobs[0].finish();
  assert.equal(stored().rules.repeated, 2);
  assert.equal(jobs.length, 2);
  jobs[1].finish();
  assert.equal(stored().rules.repeated, 1);
  assert.equal(jobs.length, 2);

  // A crashed worker must not block the next autosave.
  await edit(2);
  crash();
  await edit(0);
  assert.equal(jobs.length, 4);
  // Leaving the page saves at once. The older result arrives too late.
  store.dispatch({ kind: "rule", key: "repeated", value: 1 });
  window.dispatchEvent(new window.Event("pagehide"));
  assert.equal(stored().rules.repeated, 1);
  jobs[3].finish();
  assert.equal(stored().rules.repeated, 1);
});

test("a new company clears the previous month history", () => {
  storage.setItem(monthsKey, monthHistory(store.game).text);
  store.game.campaign = null;
  store.restart(42);
  assert.equal(storage.getItem(monthsKey), null);
  assert.equal(stored().seed, 42);
});
after(() => window.close());
