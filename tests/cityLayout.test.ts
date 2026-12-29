import test from "node:test";
import assert from "node:assert/strict";
import { cityLayout } from "../src/features/map/cityLayout";

test("the same city gains both houses and high buildings with a larger launch census", () => {
  const counts = (pop: number) => {
    const [towers, back, front] = cityLayout({ id: 0, pop });
    return { houses: back.length + front.length, towers: towers.length };
  };
  assert.deepEqual(counts(160_000), { houses: 9, towers: 0 });
  assert.deepEqual(counts(300_000), { houses: 12, towers: 2 });
  assert.deepEqual(counts(550_000), { houses: 17, towers: 4 });
  assert.deepEqual(counts(950_000), { houses: 25, towers: 9 });
});

test("city engravings repeat and fit the sprite including roof overhangs", () => {
  for (const id of [0, 1, 2, 3]) {
    for (const pop of [150_000, 250_000, 500_000, 1_100_000, 2_000_000]) {
      const city = Object.freeze({ id, pop });
      const rows = cityLayout(city);
      assert.deepEqual(cityLayout(city), rows);
      for (const { x, y, w, h } of rows.flat()) {
        assert.ok(w > 0 && x > 1 && x + w + 1 < 140);
        assert.ok(h > 0 && y - h - 5 > 0 && y < 80);
      }
    }
  }
});
