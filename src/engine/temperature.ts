import { historySeed } from "./eras";
import { HISTORY, HORIZON, type Republic } from "./republic";

export type Spell = {
  kind: "cold" | "heat";
  start: number;
  end: number;
  areas: number[];
};

// Independent of the map, catastrophe calendar and game streams. A regional
// spell concentrates existing ordinary losses, never a new treaty event.
const calendars = new WeakMap<Republic, Spell[]>();
export function temperatureSpells(rep: Republic): readonly Spell[] {
  const cached = calendars.get(rep);
  if (cached) return cached;
  const spells: Spell[] = [];
  if (!rep.steady) {
    for (let year = 0; year < HORIZON - HISTORY; year++) {
      const t = HISTORY + year;
      for (const [season, first, span] of [
        [0, 1, 53],
        [1, 153, 38],
        [2, 201, 38],
        [3, 312, 48],
      ]) {
        const kind = season === 0 || season === 3 ? "cold" : "heat";
        const draw = (tag: string) =>
          historySeed(rep.seed, "temperature-" + season + "-" + tag, t) /
          4294967296;
        const start = year * 365 + first + Math.floor(draw("day") * span);
        const order = rep.economy[t]
          .map((row, area) => {
            const freeze = rep.regionalEvents.some(
              (e) => e.t === t && e.area === area && e.title === "Deep freeze",
            );
            const bias =
              kind === "cold"
                ? (area === 2 ? 0.25 : 0) + (freeze ? 0.35 : 0)
                : 0.3 * row.drought;
            return { area, score: draw("province" + area) + bias };
          })
          .sort((a, b) => b.score - a.score);
        spells.push({
          kind,
          start,
          end: start + 3 + Math.floor(draw("length") * 3),
          areas: order
            .slice(0, draw("extent") < 0.5 ? 1 : 2)
            .map((s) => s.area),
        });
      }
    }
  }
  calendars.set(rep, spells);
  return spells;
}

// Peril indices in each product's risk profile. Fire on contents is left
// to the wildfire calendar. Frost affects both buildings and contents.
export const temperaturePerils = {
  cold: [
    [5, 0],
    [6, 1],
  ],
  heat: [[5, 2]],
} as const;
export const temperatureLift = { cold: 3, heat: 4 };
