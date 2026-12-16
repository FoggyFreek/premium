import { world } from "../../engine/model";
import { sourceLabels } from "../../engine/analytics";
import { segments, perils } from "../../engine/risk";
import type { Initiative } from "../../engine/initiatives";
import type { Plan } from "../../engine/prevention";

export const reachPercent = (n: number) =>
  n < 0.01 ? "<1%" : Number((100 * n).toFixed(1)) + "%";
export const target = (x: Initiative, l: number) => {
  if (l < 0)
    return Object.keys(x.targets).length === 8
      ? "All products"
      : Object.keys(x.targets)
          .map((k) => world.lines[+k])
          .join(" · ");
  return (
    world.lines[l] +
    " · " +
    (x.targets[l].length === 3
      ? "Entire product"
      : x.targets[l].map((k) => perils[l][k]).join(" & "))
  );
};
export const audience = (p: Plan) =>
  [
    p.source < 0 ? "All books" : sourceLabels[p.source],
    p.area < 0 ? "National" : world.cities[p.area].name,
    p.segment >= 0 ? segments[p.line][p.segment] : "",
  ]
    .filter(Boolean)
    .join(" · ");
export function effects(x: Initiative, s = 1, rep = x.rep * s) {
  const pct = (n: number) => Number(n.toFixed(1)) + "%";
  return [
    x.freq && "Frequency −" + pct(Math.min(40, x.freq * s)),
    x.sev && "Average claim −" + pct(Math.min(35, x.sev * s)),
    x.rep && "Reputation +" + Number(rep.toFixed(2)),
    x.retention && "Retention +" + pct(x.retention * s),
    x.acquisition && "Acquisition +" + pct(x.acquisition * s),
    x.complaints && "Late service complaints −" + pct(x.complaints * s),
  ]
    .filter(Boolean)
    .join(" · ");
}

export const tone = (net: number) => (net > 0 ? "good" : net < 0 ? "bad" : "");
