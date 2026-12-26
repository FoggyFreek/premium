import { useLayoutEffect, useState } from "react";
import type { Game } from "../../engine/model";
import type { DemographicFilter } from "./demographics";
import type { Extra, Stat } from "./statistics";

const defaults = {
  stat: "population" as Stat,
  historyMode: "year" as "year" | "trend",
  demographics: false,
  filter: {
    metric: "population",
    mode: "density",
    age: "25–39",
    size: 2,
    line: 0,
  } as DemographicFilter,
  pick: null as number | null,
  extra: {
    plains: false,
    tracks: false,
    hazards: false,
    book: true,
    rivals: false,
    fraudsters: false,
  },
  trendHazards: { tracks: false, hazards: false },
  overlay: undefined as Extra | undefined,
  weather: false,
};

// Mobile navigation unmounts Country. A new game gets a new identity even with the same seed.
type Settings = typeof defaults;
const views = new WeakMap<Game, Settings>();

export function useMapSetting<K extends keyof Settings>(g: Game, key: K) {
  const [value, setValue] = useState<Settings[K]>(
    () => (views.get(g) ?? defaults)[key],
  );
  useLayoutEffect(() => {
    const view = views.get(g) ?? { ...defaults };
    view[key] = value;
    views.set(g, view);
  }, [g, key, value]);
  return [value, setValue] as const;
}
