import test from "node:test";
import assert from "node:assert/strict";
import { rivers } from "../src/engine/geo";
import { republic } from "../src/engine/republic";
import {
  flight,
  floodedReach,
  pileupRoad,
  route,
} from "../src/features/map/disasterRoutes";
import { disasterView } from "../src/features/map/mapLayout";
import { disasterScene, disasterScenes } from "../src/features/map/disasters";

test("overlapping disasters form and clear independently in map seconds", () => {
  const update = disasterScenes(republic(173));
  const storm = { kind: "storm", sites: [0], area: 0, end: 5 };
  const fire = { kind: "fire", sites: [1], area: 1, end: 6 };
  assert.equal(update([storm], 0).get(storm)?.strength, 0);
  assert.equal(update([storm], 0.8).get(storm)?.strength, 0.5);
  assert.equal(update([storm], 1.6).get(storm)?.strength, 1);
  assert.equal(update([storm, fire], 40).get(storm)?.strength, 1);
  assert.equal(update([fire], 41).get(storm)?.strength, 1);
  const both = update([fire], 41.7);
  assert.ok(Math.abs(both.get(storm)!.strength - 0.5) < 1e-8);
  assert.equal(both.get(fire)?.strength, 1);
  assert.equal(update([fire], 42.5).has(storm), false);
  assert.equal(update([], 43).size, 1);
  assert.equal(update([], 45).size, 0);
});

test("fast-forward during formation fades from the partial scene without a flash", () => {
  const update = disasterScenes(republic(173));
  const event = { kind: "storm", sites: [0], area: 0, end: 5 };
  update([event], 0);
  const partial = update([event], 0.4).get(event)!.strength;
  assert.ok(partial > 0 && partial < 0.25);
  assert.equal(update([], 0.4).get(event)?.strength, partial);
  const fading = update([], 1).get(event)!.strength;
  assert.ok(fading > 0 && fading < partial);
  assert.equal(update([], 2).size, 0);
});

test("planes face along their path until the stop, and only reset while invisible", () => {
  const cities = republic(173).sites.filter((s) => s.kind === "city");
  for (const [i, city] of cities.entries()) {
    const arc = flight(city, cities[(i + 1) % cities.length]);
    let moving = 0;
    for (let n = 0; n < 499; n++) {
      const a = arc.plane(n / 100),
        b = arc.plane((n + 1) / 100);
      const dx = b.x - a.x,
        dy = b.y - a.y;
      if (dx === 0 && dy === 0) continue;
      moving++;
      const forward = dx * Math.cos(a.angle) + dy * Math.sin(a.angle);
      assert.ok(forward > 0.999 * Math.hypot(dx, dy), city.name);
      assert.equal(Math.sign(dx), Math.sign(arc.destination.x - city.x));
    }
    assert.ok(moving > 400);
    assert.equal(arc.plane(4.4).x, arc.plane(4.9).x);
    assert.equal(arc.plane(5).alpha, 0);
    assert.deepEqual(arc.plane(5), arc.plane(0));
  }
});

test("the crash and camera use the same local trunk road without disturbing the atlas", () => {
  for (const seed of [1, 42, 173]) {
    const rep = republic(seed);
    const roads = structuredClone(rep.roads);
    for (let area = 0; area < 4; area++) {
      const sites = rep.sites.filter((s) => s.area === area).map((s) => s.id);
      const event = { kind: "pileup", area, sites, hazard: -1, end: 8 };
      const road = pileupRoad(rep, event);
      assert.ok(road.trunk && sites.includes(road.a) && sites.includes(road.b));
      const path = route(road.path);
      const view = disasterView(event, rep, 812, 842, 812 / 1200);
      const crash = path.at(0.5);
      assert.ok(Math.hypot(view.x - crash.x, view.y - crash.y) < 20);
      for (const [x, y] of path.section(0.1)) {
        assert.ok(Math.abs(((x - view.x) * view.zoom * 812) / 1200) < 406);
        assert.ok(Math.abs(((y - view.y) * view.zoom * 812) / 1200) < 421);
      }
    }
    assert.deepEqual(rep.roads, roads);
  }
});

test("flood ink follows the event's named river through the affected settlements", () => {
  const rep = republic(173);
  for (const h of rep.hazards.filter((h) => h.kind === "flood")) {
    const sites = h.sites.map((id) => rep.sites[id]);
    const reach = floodedReach(rep, { ...h, hazard: h.id, end: 10 }, sites);
    const river = rivers[h.river!];
    assert.ok(reach.every((p) => river.points.includes(p)));
    for (const site of sites) {
      const distance = ([x, y]: number[]) => Math.hypot(site.x - x, site.y - y);
      assert.equal(
        Math.min(...reach.map(distance)),
        Math.min(...river.points.map(distance)),
      );
    }
  }
});

test("all seven active disasters have scenes, unrelated market news does not", () => {
  const rep = republic(173);
  const sites = rep.sites.map((s) => s.id);
  for (const kind of [
    "fire",
    "storm",
    "theft",
    "spree",
    "epidemic",
    "pileup",
    "flood",
  ]) {
    assert.ok(disasterScene(rep, { kind, sites, area: 0, end: 5 }), kind);
  }
  assert.equal(
    disasterScene(rep, { kind: "conflict", area: 0, end: 5 }),
    undefined,
  );
});
