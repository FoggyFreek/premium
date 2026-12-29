import type { Active } from "../../engine/model";
import type { Republic } from "../../engine/republic";
import { ease, type Pen } from "./disasterInk";
import { flight, floodedReach, pileupRoad, route } from "./disasterRoutes";
import { theft, theftWave, wildfire } from "./disasterSites";
import { epidemic, pileup } from "./disasterTraffic";
import { flood, storm } from "./disasterWeather";

type Draw = (c: Pen, time: number, px: number, strength: number) => void;

// Illustrate the active event, independently of its newspaper response or claims.
export function disasterScene(rep: Republic, event: Active): Draw | undefined {
  const sites = event.sites?.map((id) => rep.sites[id]);
  if (!sites?.length) return;
  switch (event.kind) {
    case "pileup": {
      const road = pileupRoad(rep, event);
      if (!road) return;
      const path = route(road.path);
      return (c, t, px, strength) => pileup(c, path, t, px, strength);
    }
    case "epidemic": {
      const cities = sites.filter((site) => site.kind === "city");
      const flights = cities.map((city, i) =>
        flight(city, cities[(i + 1) % cities.length]),
      );
      return (c, t, px, strength) => epidemic(c, flights, t, px, strength);
    }
    case "flood": {
      const river = route(floodedReach(rep, event, sites));
      return (c, t, px, strength) => flood(c, river, sites, t, px, strength);
    }
    case "storm": {
      const lead = sites.find((s) => s.area === event.area) ?? sites[0];
      return (c, t, px, strength) => {
        for (const s of sites)
          storm(c, s, t + s.id * 0.33, px, s === lead, strength);
      };
    }
    case "theft":
    case "spree": {
      const trail =
        event.kind === "theft" && sites.length > 1
          ? route(sites.sort((a, b) => a.x - b.x).map((s) => [s.x, s.y]))
          : undefined;
      return (c, t, px, strength) => {
        if (trail) theftWave(c, trail, t, px);
        for (const s of sites)
          theft(c, s, event.kind === "spree", t, px, strength);
      };
    }
    case "fire":
      return (c, t, px, strength) => {
        for (const s of sites) wildfire(c, s, t, px, strength);
      };
  }
}

// The daily filter keeps the same event objects. Use map seconds so a paused
// paper can play the entrance and fast-forward cannot skip the exit.
export function disasterScenes(rep: Republic) {
  const scenes = new Map<
    Active,
    {
      draw: Draw;
      start: number;
      end?: number;
      strength: number;
    }
  >();
  return (active: Active[], time: number) => {
    for (const event of active) {
      if (scenes.has(event) || !event.sites?.length) continue;
      const draw = disasterScene(rep, event);
      if (draw) scenes.set(event, { draw, start: time, strength: 0 });
    }
    for (const [event, scene] of scenes) {
      if (!active.includes(event)) scene.end ??= time;
      const age = (scene.end ?? time) - scene.start;
      // An interrupted entrance fades from the strength it actually reached.
      const remaining =
        scene.end === undefined ? 1 : 1 - ease(time - scene.end, 0, 1.4);
      scene.strength = ease(age, 0, 1.6) * remaining;
      if (!remaining) scenes.delete(event);
    }
    return scenes;
  };
}

export function disasterLayer(rep: Republic) {
  const update = disasterScenes(rep);
  let last = -1,
    previous: Active[] | undefined;
  return (
    canvas: HTMLCanvasElement,
    active: Active[],
    time: number,
    x: number,
    y: number,
    scale: number,
    width: number,
    height: number,
    moved: boolean,
  ) => {
    const scenes = update(active, time);
    if (!scenes.size) {
      if (canvas.width) {
        canvas.width = canvas.height = 0;
        canvas.style.width = canvas.style.height = "";
      }
      return;
    }
    // Redraw every camera change in the same Pixi tick as the labels. Between
    // moves, cap the ink animation at 30 fps even on high refresh rate displays.
    const ratio = Math.min(devicePixelRatio, 2);
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
    } else if (!moved && active === previous && time - last < 1 / 30) return;
    previous = active;
    last = time;
    const c = canvas.getContext("2d")!;
    c.resetTransform();
    c.clearRect(0, 0, w, h);
    c.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio);
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const { draw, strength } of scenes.values()) {
      if (!strength) continue;
      c.save();
      c.globalAlpha = strength;
      draw(c, time, 1 / scale, strength);
      c.restore();
    }
  };
}
