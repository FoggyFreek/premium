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
import { rounded, decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("map");

export function Reading({
  rep,
  site,
  stat,
  t,
  mode,
}: Pick<Look, "stat" | "t" | "mode"> & { rep: Republic; site: Site }) {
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
          {tr(statShort(stat))} · {yearLabel(t)}
        </b>{" "}
        ·{" "}
        {tr(
          stat === "population"
            ? rounded(rep.popAt(site.id, t)) + " residents"
            : rounded(rep.counts[familyIndex[stat]][site.id][t]) + " cases",
        )}
      </span>
      {stat !== "population" && (
        <span>
          {decimal(value(rep, stat, site.id, t), 1)} {tr(statUnit(stat))}
        </span>
      )}
      {(trend || stat !== "population") && (
        <span>
          <i
            className="rateChip"
            style={{ background: diverge[bin(ratio, stat)] }}
          />
          {tr(
            trend &&
              stat !== "population" &&
              Math.min(3, t + 1) + "-yr rate · ",
          )}
          {Number.isFinite(ratio) ? (
            <>
              <b>{tr((ratio * 100).toFixed(0))}%</b> {tr("of")} {tr(reference)}
            </>
          ) : (
            tr("No comparison available")
          )}
        </span>
      )}
    </>
  );
}
