import { historySeed } from "./eras";
import { rivers, type Point } from "./geo";
import type { Game } from "./model";
import { hazardDay, republic, yearOf, type Republic } from "./republic";
import { temperatureSpells, temperaturesOn } from "./temperature";

export type WeatherKind = "storm" | "flood" | "cold" | "heat";
export type Watch = {
  id: number;
  kind: WeatherKind;
  name: string;
  from: number;
  to: number;
  areas: number[];
  path?: Point[];
  width?: number;
};
export const alertDays = 3;

// A storm's centre line is a forecast, never the catastrophe's exact track.
// The same error shrinks as the storm approaches. Use geography alone to
// identify possible provinces. The actual damage roster stays private.
function corridor(
  rep: Republic,
  track: [Point, Point],
  lead: number,
  id: number,
) {
  const scale = lead > 3 ? 1 : 0.45;
  const path = track.map(([x, y], i): Point => [
    x + ((historySeed(id, "east", i) % 101) - 50) * scale,
    y + ((historySeed(id, "north", i) % 101) - 50) * scale,
  ]);
  const [[x, y], [u, v]] = path,
    dx = u - x,
    dy = v - y;
  const width = 110 + scale * 45;
  const areas = new Set<number>();
  for (const s of rep.sites) {
    const t = Math.max(
      0,
      Math.min(1, ((s.x - x) * dx + (s.y - y) * dy) / (dx * dx + dy * dy || 1)),
    );
    if (Math.hypot(s.x - x - t * dx, s.y - y - t * dy) <= width)
      areas.add(s.area);
  }
  return { path, width, areas: [...areas] };
}

type Clock = Pick<Game, "day" | "seed" | "p">;

// The game has one tick per day. Use a representative daytime reading
// between the overnight low and afternoon high, including on quiet days.
export function provinceWeather(
  rep: Republic,
  day: number,
  watches: readonly Watch[] = [],
) {
  const rows = rep.economy[yearOf(day)];
  return temperaturesOn(rep, day).map(({ low, high }, area) => {
    const temperature = Math.round(low + (high - low) * 0.65) || 0;
    const sky =
      historySeed(rep.seed, "sky-" + area, day) / 4294967296 -
      0.12 * rows[area].wet;
    function conditions() {
      // Even a front that passes offshore brings wind. Use only its public
      // corridor, never the settlements that will eventually report losses.
      const local = watches.filter(
        (w) => w.from <= day && day <= w.to && w.areas.includes(area),
      );
      if (local.some((w) => w.kind === "storm")) return "Windy";
      if (high >= 32) return "Hot";
      if (local.some((w) => w.kind === "flood") || sky < 0.26)
        return temperature <= 0 ? "Snow" : "Rain";
      if (temperature <= 0) return "Frost";
      return sky < 0.56 ? "Cloudy" : "Sunny";
    }
    const condition = conditions();
    return { low, high, temperature, condition } as const;
  });
}

// Dates are 1-based simulation ticks. The header shows the date of the
// next tick. Do not mix this seven-day window with published atlas years.
export function weatherForecast(g: Clock): Watch[] {
  const rep = republic(g.seed);
  const first = g.day + 1,
    last = Math.min(g.day + 7, g.p.years * 365);
  if (last < first || rep.steady) return [];
  const watches: Watch[] = [];
  for (const s of temperatureSpells(rep)) {
    if (s.end < first || s.start > last) continue;
    watches.push({
      id: historySeed(g.seed, s.kind, s.start),
      kind: s.kind,
      name: s.kind === "cold" ? "Cold snap" : "Heatwave",
      from: Math.max(first, s.start),
      to: Math.min(last, s.end),
      areas: [...s.areas],
    });
  }
  function watch(
    kind: "storm" | "flood",
    id: number,
    name: string,
    onset: number,
    track?: [Point, Point],
    river?: number,
  ) {
    if (onset < first || onset > last) return;
    const lead = onset - g.day;
    const from = Math.max(first, onset - (id % 2)),
      to = Math.min(last, onset + 1 - (id % 2));
    const geometry = track
      ? corridor(rep, track, lead, id)
      : {
          areas: [
            ...new Set(
              rep.sites
                .filter((s) => s.river === river && s.riverDistance <= 50)
                .map((s) => s.area),
            ),
          ],
          path: rivers[river!].points.map(([x, y]): Point => [x, y]),
          width: 42,
        };
    if (geometry.areas.length)
      watches.push({ id, name, kind, from, to, ...geometry });
  }
  for (const h of rep.hazards) {
    const onset = hazardDay(h);
    if (onset > last) break;
    if (onset < first || (h.kind !== "storm" && h.kind !== "flood")) continue;
    const id = historySeed(g.seed, "watch-" + h.kind, h.id);
    // The label identifies the system, not whether it will make landfall.
    watch(
      h.kind,
      id,
      h.kind === "storm" ? h.name : rivers[h.river!].name,
      onset,
      h.track,
      h.river,
    );
  }
  // Some systems pass offshore or rivers recede. No game draws, news,
  // catastrophe IDs or future site counts are consumed by a watch.
  for (
    let y = Math.floor(g.day / 365);
    y <= Math.floor((last - 1) / 365);
    y++
  ) {
    const id = historySeed(g.seed, "passing-front", y);
    if (id % 4 !== 0) continue;
    const onset = 365 * y + 260 + (historySeed(id, "day") % 100);
    if (onset < first || onset > last) continue;
    if (historySeed(id, "kind") % 2) {
      const target = rep.sites[historySeed(id, "coast") % rep.sites.length];
      const names = rep.hazards.filter(
        (h) => h.kind === "storm" && hazardDay(h) < 1,
      );
      watch(
        "storm",
        id,
        names[historySeed(id, "name") % names.length]?.name ?? "Storm watch",
        onset,
        [
          [1090, 200 + (id % 350)],
          [target.x, target.y],
        ],
      );
    } else {
      const eligible = rivers.flatMap((r, i) => (r.foreign ? [] : [i]));
      const river = eligible[historySeed(id, "river") % eligible.length];
      watch("flood", id, rivers[river].name, onset, undefined, river);
    }
  }
  return watches.sort((a, b) => a.from - b.from || a.id - b.id);
}
