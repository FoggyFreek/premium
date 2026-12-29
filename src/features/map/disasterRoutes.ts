import type { Active } from "../../engine/model";
import type { Republic, Site } from "../../engine/republic";
import { rivers, type Point } from "../../engine/geo";

// Incidents identify a province. Pick a long local motorway for the vignette
// without consuming a simulation draw or changing the road network.
export function pileupRoad(rep: Republic, event: Active) {
  const local = rep.roads.filter(
    (r) => r.trunk && event.sites?.includes(r.a) && event.sites.includes(r.b),
  );
  const span = ({ a, b }: Republic["roads"][number]) =>
    Math.hypot(
      rep.sites[a].x - rep.sites[b].x,
      rep.sites[a].y - rep.sites[b].y,
    );
  return local.sort((a, b) => span(b) - span(a))[0];
}

// Keep the water on the part of the recorded river near the affected settlements.
export function floodedReach(rep: Republic, event: Active, sites: Site[]) {
  const hazard =
    event.hazard === undefined ? undefined : rep.hazards[event.hazard];
  const river = rivers[hazard?.river ?? sites[0].river];
  const points = river.points;
  const nearest = sites.map((site) => {
    const distance = ([x, y]: Point) => Math.hypot(site.x - x, site.y - y);
    return points.reduce(
      (best, p, i) => (distance(p) < distance(points[best]) ? i : best),
      0,
    );
  });
  return points.slice(
    Math.max(0, Math.min(...nearest) - 9),
    Math.max(...nearest) + 10,
  );
}

// Distance along a printed polyline, shared by traffic and the moving current.
export function route(points: Point[]) {
  let length = 0;
  const segments = points.slice(1).map(([x, y], i) => {
    const [a, b] = points[i],
      distance = Math.hypot(x - a, y - b);
    length += distance;
    return { x, y, end: length, angle: Math.atan2(y - b, x - a) };
  });
  function at(fraction: number) {
    const d = fraction * length;
    const { x, y, end, angle } =
      segments.find((s) => s.end >= d) ?? segments.at(-1)!;
    return {
      x: x + (d - end) * Math.cos(angle),
      y: y + (d - end) * Math.sin(angle),
      angle,
    };
  }
  function section(inset: number) {
    const start = at(inset),
      end = at(1 - inset);
    const path: Point[] = [[start.x, start.y]];
    for (const segment of segments) {
      if (segment.end > inset * length && segment.end < (1 - inset) * length)
        path.push([segment.x, segment.y]);
    }
    path.push([end.x, end.y]);
    return path;
  }
  return { at, length, points, section };
}
export type Route = ReturnType<typeof route>;

// The nose follows the tangent of the same quadratic arc as the dotted line.
// Fade at the cancellation mark, then restart at the origin. Never reverse.
export function flight(origin: Site, destination: Site) {
  const dx = destination.x - origin.x,
    dy = destination.y - origin.y;
  const rise = Math.min(105, Math.hypot(dx, dy) * 0.34);
  // Leave the nose clear of the seal, even at country overview scale.
  const approach = 0.76 - Math.min(0.22, 42 / Math.hypot(dx, dy + 1.5 * rise));
  const position = (p: number) => ({
    x: origin.x + dx * p,
    y: origin.y + dy * p - 4 * rise * p * (1 - p),
    angle: Math.atan2(dy - 4 * rise * (1 - 2 * p), dx),
  });
  return {
    origin,
    destination,
    control: { x: origin.x + dx / 2, y: origin.y + dy / 2 - 2 * rise },
    stop: position(0.76),
    plane(seconds: number) {
      const phase = (seconds / 5) % 1;
      const progress = Math.min(1, phase / 0.83);
      return {
        ...position(0.1 + (approach - 0.1) * progress),
        alpha: Math.min(1, phase * 9, (1 - phase) * 8),
      };
    },
  };
}
