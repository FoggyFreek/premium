import type { Game, Person } from "./model";

export type Activity = {
  line: number;
  kind: "new" | "claim" | "lapse" | "renewal";
  count: number;
};

// Only collect while someone is watching. Keep this out of Game so saves and
// replays never carry a backlog of notifications.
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
  { site, line }: Pick<Person, "site" | "line">,
  kind: Activity["kind"],
  count: number,
) {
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
