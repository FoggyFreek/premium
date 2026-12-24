import test from "node:test";
import assert from "node:assert/strict";
import { historySeed } from "../src/engine/eras";
import { createMarketNews } from "../src/engine/marketNews";
import { random } from "../src/engine/model";

// Reference states from the original independent generators. Replaying a
// run twice with the same new generator would miss a change to both runs.
test("game, history and market streams keep their original sequence and sign", () => {
  const state = { rng: 42 };
  for (const expected of [11355432, 2836018348, 476557059]) {
    assert.equal(random(state), expected / 2 ** 32);
    assert.equal(state.rng, expected);
  }
  assert.equal(historySeed(0xdeadbeef, "storms", 30), 2270779910);
  const { leader, next, rng } = createMarketNews(42);
  assert.deepEqual([leader, next, rng], [4, 20, -631835628]);
});
