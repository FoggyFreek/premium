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
  statLabel,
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
  tooltip,
}: Pick<Look, "stat" | "t" | "mode"> & {
  rep: Republic;
  site: Site;
  tooltip?: boolean;
}) {
  const trend = mode === "trend";
  const ratio = trend
    ? trendOf(rep, stat, site.id, t)
    : stat === "population"
      ? NaN
      : value(rep, stat, site.id, t) / nationalValue(rep, stat, t);
  if (tooltip) {
    return (
      <dl className="siteTipStats">
        <dt>{tr("Population")}</dt>
        <dd>{rounded(rep.popAt(site.id, t))}</dd>
        {stat !== "population" && (
          <>
            <dt>{tr(statLabel(stat))}</dt>
            <dd>{rounded(rep.counts[familyIndex[stat]][site.id][t])}</dd>
            <dt>{tr(statUnit(stat))}</dt>
            <dd>{decimal(value(rep, stat, site.id, t), 1)}</dd>
          </>
        )}
        {(trend || stat !== "population") && (
          <>
            <dt>
              {!trend
                ? tr("Compared with national rate")
                : stat === "population"
                  ? tr("Compared with {0}", yearLabel(Math.max(0, t - 10)))
                  : tr(
                      "{0}-year rate vs. {1}-year local average",
                      Math.min(t + 1, 3),
                      Math.min(t + 1, 30),
                    )}
            </dt>
            <dd>
              {Number.isFinite(ratio) ? (
                <>
                  <i
                    className="rateChip"
                    style={{ background: diverge[bin(ratio, stat)] }}
                  />
                  {rounded(ratio * 100)}%
                </>
              ) : (
                <span aria-label={tr("No comparison available")}>—</span>
              )}
            </dd>
          </>
        )}
      </dl>
    );
  }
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
