import world from "../config/world.json";
import type { Game, Person } from "./model";

export const activityKinds = ["new", "claim", "renewal", "lapse"] as const;
export type Activity = {
  line: number;
  kind: (typeof activityKinds)[number];
  count: number;
};

export const activityWindowDays = 31;
const provinceCounts = () =>
  world.cities.map(() => ({ new: 0, claim: 0, renewal: 0, lapse: 0 }));
export type ActivityDay = {
  day: number;
  provinces: ReturnType<typeof provinceCounts>;
};

// Include today even when paused. Quiet days also age older activity out.
export function provinceActivity(g: Game) {
  const totals = provinceCounts();
  for (const { day, provinces } of g.activityDays ?? []) {
    if (day <= g.day - activityWindowDays) continue;
    provinces.forEach((counts, area) => {
      for (const kind of activityKinds) totals[area][kind] += counts[kind];
    });
  }
  return totals;
}

// Only the daily counts belong to the company. Never save or replay the
// queue of individual map animations.
const pending = new WeakMap<Game, Map<number, Activity[]>>();

export function watchActivity(g: Game) {
  const sites = new Map<number, Activity[]>();
  pending.set(g, sites);
  return {
    take(perSite: number) {
      const batch = [];
      for (const [site, events] of sites) {
        batch.push({ site, items: events.splice(0, perSite) });
        if (!events.length) sites.delete(site);
      }
      return batch;
    },
    disconnect() {
      if (pending.get(g) === sites) pending.delete(g);
    },
  };
}

export function recordActivity(
  g: Game,
  { area, site, line }: Pick<Person, "area" | "site" | "line">,
  kind: Activity["kind"],
  count: number,
) {
  const days = (g.activityDays ??= []);
  let today = days.at(-1);
  if (today?.day !== g.day) {
    while (days.length && days[0].day <= g.day - activityWindowDays)
      days.shift();
    today = { day: g.day, provinces: provinceCounts() };
    days.push(today);
  }
  today.provinces[area][kind] += count;

  const sites = pending.get(g);
  if (!sites) return;
  const events = sites.get(site);
  if (!events) {
    sites.set(site, [{ line, kind, count }]);
    return;
  }
  const event = events.find((e) => e.line === line && e.kind === kind);
  if (event) event.count += count;
  else events.push({ line, kind, count });
}
