import { historySeed } from "./eras";
import {
  HISTORY,
  HORIZON,
  yearOf,
  type Hazard,
  type Republic,
} from "./republic";

export type Spell = {
  kind: "cold" | "heat";
  start: number;
  end: number;
  areas: number[];
};

// Regional air masses use their own seeded calendar. Keep the dates and
// provinces stable so previously booked warnings still cover the same fronts.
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

export type Temperature = Readonly<{ low: number; high: number }>;

// Interpolate between four-day air masses. One moves across the country,
// another varies locally. Absolute days keep the curve smooth at New Year.
function variation(seed: number, tag: string, day: number) {
  const i = Math.floor(day / 4),
    f = day / 4 - i;
  const sample = (n: number) => historySeed(seed, tag, n) / 2147483648 - 1;
  return sample(i) * (1 - f) + sample(i + 1) * f;
}

function temperatureYear(rep: Republic, t: number) {
  const first = (t - HISTORY) * 365 + 1;
  const winter = rep.eras.find(
    (e) => e.key === "freeze" && e.start <= t && t < e.end,
  );
  const freeze = rep.regionalEvents.find(
    (e) => e.t === t && e.title === "Deep freeze",
  );
  const days = Array.from({ length: 365 }, (_, d) => {
    const day = first + d;
    const summer = (1 - Math.cos(((d - 18) * 2 * Math.PI) / 365)) / 2;
    const air = 4 * variation(rep.seed, "air", day);
    return rep.economy[t].map((row, area) => {
      const local = 2 * variation(rep.seed, "local-air-" + area, day);
      const cold = (winter?.intensity ?? 0) + (freeze?.area === area ? 2 : 0);
      // Highfold is cooler at altitude. Saltmere has milder winters and summers.
      const coast = area === 3 ? 2 - 4 * summer : 0;
      const mean =
        5 +
        15 * summer +
        coast -
        (area === 2 ? 3 : 0) +
        air +
        local +
        2 * row.drought * summer -
        cold * (1 - summer);
      const spread = 3 + 2 * summer + (area === 3 ? 0 : 1);
      const low = Math.max(-4, Math.round(mean - spread)) || 0;
      const high = Math.min(31, Math.round(mean + spread)) || 0;
      return { low, high: Math.max(low + 1, high) };
    });
  });
  // Fronts build and recede over two days. During a warning lows reach
  // at most -5 °C or highs reach at least 32 °C, with a peak mid-spell.
  for (const s of temperatureSpells(rep)) {
    if (s.end + 2 < first || s.start - 2 >= first + 365) continue;
    for (const area of s.areas) {
      const strength =
        2 + (historySeed(rep.seed, "front-" + area, s.start) % 5);
      for (
        let day = Math.max(first, s.start - 2);
        day <= Math.min(first + 364, s.end + 2);
        day++
      ) {
        const reading = days[day - first][area];
        const edge = Math.min(day - s.start, s.end - day);
        const peak =
          edge < 0 ? 0 : edge === 0 ? Math.round(strength / 2) : strength;
        const cold = s.kind === "cold";
        const target = cold ? -5 - peak : 32 + peak;
        const offset = target - (cold ? reading.low : reading.high);
        // A January front's approach must not weaken a December freeze.
        if (edge < 0 && (cold ? offset >= 0 : offset <= 0)) continue;
        const shift = edge < 0 ? Math.round((offset * (3 + edge)) / 3) : offset;
        reading.low += shift;
        reading.high += shift;
      }
    }
  }
  return days;
}

const temperatures = new WeakMap<Republic, Map<number, Temperature[][]>>();
export function temperaturesOn(
  rep: Republic,
  day: number,
): readonly Temperature[] {
  const t = yearOf(day);
  let years = temperatures.get(rep);
  if (!years) temperatures.set(rep, (years = new Map()));
  let days = years.get(t);
  if (!days) years.set(t, (days = temperatureYear(rep, t)));
  return days[(Math.max(1, day) - 1) % 365];
}

// Relative to a mild day at the same point in the seasonal curve.
export function temperatureRisk({ low, high }: Temperature) {
  if (low < -1)
    return { kind: "cold" as const, lift: 1 + 0.3 * Math.min(8, -1 - low) };
  if (high > 28)
    return { kind: "heat" as const, lift: 1 + 0.4 * Math.min(9, high - 28) };
}

// The event's main province sets its intensity once, on arrival. Use the
// same power for the warning card, loss sampling ceiling and actual claims.
export function weatherPower(rep: Republic, day: number, h: Hazard) {
  if (h.kind === "theft" || rep.steady) return h.severity;
  const { low, high } = temperaturesOn(rep, day)[h.area];
  if (h.kind === "fire")
    return h.severity * (1 + 0.01 * Math.max(0, high - 26));
  if (h.kind === "storm") return h.severity * (1 + 0.01 * Math.max(0, -low));
  // Thaw after a freeze adds runoff to a river flood.
  const prior = day > 1 ? temperaturesOn(rep, day - 1)[h.area].low : low;
  return h.severity * (1 + 0.02 * Math.max(0, Math.min(-prior, high)));
}
