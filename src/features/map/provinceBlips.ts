import type { Activity } from "../../engine/activity";
import type { Site } from "../../engine/republic";

const collectionDays = 7;

export type ProvinceBlip = Activity & {
  area: number;
  slot: number;
  start: number;
  lift: number;
  last: number;
  drops: { site: number; count: number }[];
  duration?: number;
};

// A departing marker keeps its slot until its flight ends. Fill gaps without
// changing the origin of any other marker or its incoming drops.
function freeSlot(blips: ProvinceBlip[], area: number) {
  const taken = new Set<number>();
  for (const blip of blips) if (blip.area === area) taken.add(blip.slot);
  let slot = 0;
  while (taken.has(slot)) slot++;
  return slot;
}

export function advanceBlips(
  current: ProvinceBlip[],
  rows: { day: number; site: number; items: Activity[] }[],
  sites: Site[],
  today: number,
  duration: number,
  reducedMotion = false,
) {
  if (
    !rows.length &&
    !current.some((b) => !b.duration && today - b.start >= collectionDays)
  )
    return current;
  const blips = [...current];
  for (const { day, site, items } of rows) {
    const { area } = sites[site];
    for (const { line, kind, count } of items) {
      // Use the event day when fast-forward crosses a departure. A marker
      // opened on day 1 collects through day 7, even with daily arrivals.
      const index = blips.findIndex(
        (b) =>
          !b.duration &&
          b.area === area &&
          b.line === line &&
          b.kind === kind &&
          day - b.start < collectionDays,
      );
      const old = blips[index];
      const drops = old?.last === day ? [...old.drops] : [];
      // A capital can open its own marker directly. Other settlements
      // always send their own drop, including on the very first day.
      if (!reducedMotion && (site !== area || (old && old.start !== day))) {
        const previous = drops.findIndex((d) => d.site === site);
        if (previous < 0) drops.push({ site, count });
        else drops[previous] = { site, count: drops[previous].count + count };
      }
      const next = {
        area,
        slot: old?.slot ?? freeSlot(blips, area),
        line,
        kind,
        start: old?.start ?? day,
        last: day,
        lift: old?.lift ?? 0,
        count: (old?.count ?? 0) + count,
        drops,
      };
      if (old) blips[index] = next;
      else blips.push(next);
    }
  }
  for (const [index, blip] of blips.entries()) {
    if (!blip.duration && today - blip.start >= collectionDays)
      blips[index] = { ...blip, duration, drops: [] };
  }
  return blips;
}

// Match the exact drop so a late animation event cannot change a new total.
export function mergeDrop(
  blips: ProvinceBlip[],
  drop: ProvinceBlip["drops"][number],
) {
  return blips.map((blip) => {
    if (!blip.drops.includes(drop)) return blip;
    const drops = blip.drops.filter((d) => d !== drop);
    // Keep totals with many arrivals within their row.
    const lift = Math.min(36, blip.lift + (6 * drop.count) / (drop.count + 2));
    return { ...blip, drops, lift };
  });
}
