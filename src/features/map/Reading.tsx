import {
  familyIndex,
  yearLabel,
  type Republic,
  type Site,
} from "../../engine/republic";
import {
  type Look,
  trendOf,
  value,
  nationalValue,
  statShort,
  statUnit,
  diverge,
  bin,
} from "./statistics";
import { rounded } from "../../lib/format";

export function Reading({ rep, site, stat, t, mode }: Pick<Look, "stat" | "t" | "mode"> & { rep: Republic; site: Site }) {
  const trend = mode === "trend";
  const ratio = trend
    ? trendOf(rep, stat, site.id, t)
    : stat === "population"
      ? NaN
      : value(rep, stat, site.id, t) / nationalValue(rep, stat, t);
  const reference = !trend
    ? "national rate"
    : stat === "population"
      ? yearLabel(Math.max(0, t - 10)) + " population"
      : Math.min(t + 1, 30) + "-year local average";
  return (
    <>
      <span>
        <b>
          {statShort(stat)} · {yearLabel(t)}
        </b>{" "}
        ·{" "}
        {stat === "population"
          ? rounded(rep.popAt(site.id, t)) + " residents"
          : rounded(rep.counts[familyIndex[stat]][site.id][t]) + " cases"}
      </span>
      {stat !== "population" && (
        <span>
          {value(rep, stat, site.id, t).toFixed(1)} {statUnit(stat)}
        </span>
      )}
      {(trend || stat !== "population") && (
        <span>
          <i className="rateChip" style={{ background: diverge[bin(ratio, stat)] }} />
          {trend && stat !== "population" && Math.min(3, t + 1) + "-yr rate · "}
          {Number.isFinite(ratio) ? (
            <>
              <b>{(ratio * 100).toFixed(0)}%</b> of {reference}
            </>
          ) : (
            "No comparison available"
          )}
        </span>
      )}
    </>
  );
}
