import type { Game } from "../engine/model";
import {
  families,
  familyInfo,
  republic,
  unitsFor,
  type Republic,
} from "../engine/republic";
import { decimal } from "./format";

export const reduction = (v: number) =>
  v < 0.0001 ? "under 0.01%" : decimal(100 * v, 2) + "%";

export function incidentChanges(
  g: Game,
  rep: Republic,
  year: number,
  area = -1,
) {
  const base = republic(g.seed);
  return families.flatMap((family, f) => {
    if (rep.counts[f] === base.counts[f]) return [];
    let before = 0,
      after = 0,
      units = 0;
    for (const site of rep.sites) {
      if (area >= 0 && site.area !== area) continue;
      before += base.counts[f][site.id][year];
      after += rep.counts[f][site.id][year];
      units += unitsFor(rep, f, site.id, year);
    }
    return after === before
      ? []
      : [{ family, info: familyInfo[family], before, after, units }];
  });
}
