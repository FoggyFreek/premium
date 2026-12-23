import { grouped } from "../../lib/format";
import { world } from "../../engine/model";
import { translator } from "../../lib/i18n";
import { sourceLabels } from "../../engine/analytics";
import { segments, perils } from "../../engine/risk";
import type { Initiative } from "../../engine/initiatives";
import type { Plan } from "../../engine/prevention";

const tr = translator("prevention");

export const reachPercent = (n: number) =>
  n < 0.01 ? "<1%" : grouped(Number((100 * n).toFixed(1))) + "%";
export const target = (x: Initiative, l: number) => {
  if (l < 0)
    return Object.keys(x.targets).length === 8
      ? tr("All products")
      : Object.keys(x.targets)
          .map((k) => tr(world.lines[+k]))
          .join(" · ");
  return (
    tr(world.lines[l]) +
    " · " +
    (x.targets[l].length === 3
      ? tr("Entire product")
      : x.targets[l].map((k) => tr(perils[l][k])).join(" & "))
  );
};
export const audience = (p: Plan) =>
  [
    p.source < 0
      ? tr("All books")
      : p.source === 0
        ? tr(sourceLabels[p.source])
        : sourceLabels[p.source],
    p.area < 0 ? tr("National") : world.cities[p.area].name,
    p.segment >= 0 ? tr(segments[p.line][p.segment]) : "",
  ]
    .filter(Boolean)
    .join(" · ");
export const tone = (net: number) => (net > 0 ? "good" : net < 0 ? "bad" : "");
