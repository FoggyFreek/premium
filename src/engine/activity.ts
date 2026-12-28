import world from "../config/world.json";
import type { Game, Person } from "./model";

export const activityKinds = ["new", "claim", "renewal", "lapse"] as const;
export type Activity = {
  line: number;
  kind: (typeof activityKinds)[number];
  count: number;
};

export const activityWindowDays = 31;
const emptyCounts = () => ({ new: 0, claim: 0, renewal: 0, lapse: 0 });
const provinceCounts = () => world.cities.map(emptyCounts);
export type ActivityDay = {
  day: number;
  provinces: ReturnType<typeof provinceCounts>;
  // Only store products with events. Earlier totals may have no product detail.
  byLine?: Record<number, ReturnType<typeof emptyCounts>>[];
};

// Include today even when paused. Quiet days also age older activity out.
export function provinceActivity(g: Game, line = -1) {
  const totals = provinceCounts();
  for (const { day, provinces, byLine } of g.activityDays ?? []) {
    if (day <= g.day - activityWindowDays) continue;
    provinces.forEach((province, area) => {
      const counts = line < 0 ? province : byLine?.[area][line];
      if (!counts) return;
      for (const kind of activityKinds) totals[area][kind] += counts[kind];
    });
  }
  return totals;
}

// Keep the full mix visible when the map is filtered to one product.
export function activityByProduct(g: Game, area: number) {
  const products = world.lines.map(() => 0);
  let total = 0;
  for (const { day, provinces, byLine } of g.activityDays ?? []) {
    if (day <= g.day - activityWindowDays) continue;
    for (const kind of activityKinds) total += provinces[area][kind];
    for (const [line, counts] of Object.entries(byLine?.[area] ?? {})) {
      for (const kind of activityKinds) products[Number(line)] += counts[kind];
    }
  }
  const unknown = total - products.reduce((sum, count) => sum + count, 0);
  if (unknown) products.push(unknown);
  return products;
}

// Only the daily counts belong to the company. Never save or replay the
// queue of individual map animations.
type ActivitySites = Map<number, Activity[]>;
const pending = new WeakMap<
  Game,
  { weeks: Map<number, ActivitySites>; line: number }
>();

// Day zero is setup. The first simulation week runs from day 1 through day 7.
export function activityWeekStart(day: number) {
  return 1 + 7 * Math.floor(Math.max(0, day - 1) / 7);
}

export function watchActivity(g: Game, line = -1) {
  const weeks = new Map<number, ActivitySites>();
  pending.set(g, { weeks, line });
  return {
    batches() {
      return Array.from(weeks, ([start, sites]) => ({
        start,
        rows: Array.from(sites, ([site, items]) => ({ site, items })),
      }));
    },
    take(perSite: number, week?: number) {
      const batch = [];
      for (const [start, sites] of weeks) {
        if (week !== undefined && start !== week) continue;
        for (const [site, events] of sites) {
          batch.push({ site, items: events.splice(0, perSite) });
          if (!events.length) sites.delete(site);
        }
        if (!sites.size) weeks.delete(start);
      }
      return batch;
    },
    disconnect() {
      if (pending.get(g)?.weeks === weeks) pending.delete(g);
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
  today.byLine ??= world.cities.map(() => ({}));
  const product = (today.byLine[area][line] ??= emptyCounts());
  product[kind] += count;

  const watch = pending.get(g);
  if (!watch || (watch.line >= 0 && watch.line !== line)) return;
  // Split at recording time because fast-forward can cross a week between renders.
  const start = activityWeekStart(g.day);
  let sites = watch.weeks.get(start);
  if (!sites) watch.weeks.set(start, (sites = new Map()));
  const events = sites.get(site);
  if (!events) {
    sites.set(site, [{ line, kind, count }]);
    return;
  }
  const event = events.find((e) => e.line === line && e.kind === kind);
  if (event) event.count += count;
  else events.push({ line, kind, count });
}
