import test from "node:test";
import assert from "node:assert/strict";
import { random } from "../src/engine/model";
import { republic } from "../src/engine/republic";
import { setLanguage } from "../src/lib/i18n";

test("the atlas preserves the grain and caches only the last seed and language", async () => {
  let copies = 0;
  // Record raster copies while allowing the entire vector path to run without a GPU.
  const noop = () => {};
  Object.assign(globalThis, {
    Path2D: class {
      lineTo = noop;
      closePath = noop;
      moveTo = noop;
      arc = noop;
      ellipse = noop;
    },
    document: {
      createElement() {
        const canvas = { getContext: () => context };
        const context = new Proxy(
          {
            canvas,
            drawImage: () => copies++,
            createLinearGradient: () => ({ addColorStop: noop }),
            createRadialGradient: () => ({ addColorStop: noop }),
            getImageData: () => ({ data: new Uint8ClampedArray(4) }),
          },
          { get: (target, key) => Reflect.get(target, key) ?? noop },
        );
        return canvas;
      },
    },
  });
  const { printAtlas, preloadTerrain, terrainSource, addGrain, grainSeed } =
    await import("../src/features/map/atlas");
  assert.equal(terrainSource().rng, grainSeed);
  const original = Uint8ClampedArray.from({ length: 65536 }, (_, i) => i % 256);
  const expected = original.slice(),
    rng = { rng: grainSeed };
  for (let i = 0; i < expected.length; i += 4) {
    const n = (random(rng) - 0.5) * 28;
    for (let k = 0; k < 3; k++) expected[i + k] += n;
  }
  addGrain(original, grainSeed);
  assert.deepEqual(original, expected);

  class TerrainImage {
    naturalWidth = 3400;
    naturalHeight = 2200;
    static offline = true;
    async decode() {
      if (TerrainImage.offline) throw new Error("offline");
    }
  }
  Object.assign(globalThis, { Image: TerrainImage });
  assert.equal(await preloadTerrain(), false);
  const rep = republic(173);
  const fallback = printAtlas(rep);
  assert.equal(copies, 0);
  TerrainImage.offline = false;
  assert.equal(await preloadTerrain(), true);
  assert.equal(
    printAtlas(rep),
    fallback,
    "a late download must not repaint the map",
  );
  setLanguage("nl");
  const nl = printAtlas(rep);
  assert.notEqual(nl, fallback);
  assert.equal(printAtlas(rep), nl);
  assert.equal(copies, 1);
  assert.notEqual(printAtlas(republic(42)), nl);
  assert.notEqual(printAtlas(rep), nl);
  assert.equal(copies, 3);
});
