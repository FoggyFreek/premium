import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { republic, type Site } from "../src/engine/republic";
import { sitePhoto } from "../src/features/map/sitePhoto";

test("town photos stay unique across seeds and every settlement has responsive assets", () => {
  const towns = new Map<string, string>();
  const photos = new Set<string>();
  for (const seed of [91, 52, 123]) {
    for (const site of republic(seed).sites) {
      const photo = sitePhoto(site, false);
      const capital = ["aurel", "brennick", "highfold", "saltmere"][site.area];
      assert.equal(sitePhoto(site, true), capital);
      if (site.kind === "city") assert.equal(photo, capital);
      else assert.match(photo, /^towns\//);
      if (site.kind === "town") {
        if (towns.has(site.name)) assert.equal(photo, towns.get(site.name));
        towns.set(site.name, photo);
      }
      photos.add(photo);
    }
  }
  assert.equal(towns.size, 15);
  assert.equal(new Set(towns.values()).size, towns.size);
  assert.equal(photos.size, 24);
  for (const photo of photos) {
    for (const width of ["-480", "", "-1536"]) {
      const path = `public/valdoria/${photo}${width}.webp`;
      assert.ok(existsSync(path), path);
    }
  }
});

test("village photos follow local water, woods and relief within each province", () => {
  const village = republic(91).sites.find((s) => s.kind === "village")!;
  const view = (area: number, local: Partial<Site>) =>
    sitePhoto(
      {
        ...village,
        area,
        name: "Vale",
        coast: 100,
        riverDistance: 100,
        forest: 0,
        elevation: 0.06,
        ...local,
      },
      false,
    );
  assert.equal(view(0, { riverDistance: 4 }), "towns/bellford");
  assert.equal(view(0, { coast: 3 }), "towns/easton");
  assert.equal(view(1, { coast: 9 }), "towns/lorn");
  assert.equal(view(1, { riverDistance: 8 }), "towns/river-village");
  assert.equal(view(1, { elevation: 0.5 }), "towns/halden");
  assert.equal(view(2, { forest: 0.6 }), "towns/eldwick");
  assert.equal(view(2, { riverDistance: 3 }), "towns/mill-village");
  assert.equal(view(3, { coast: 2 }), "towns/lighthouse-village");
  assert.equal(view(3, { coast: 2, name: "Port Fal" }), "towns/port-vale");
  assert.equal(view(3, { forest: 0.5 }), "towns/linden");
});
