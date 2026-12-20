import { yearLabel, type Republic } from "../../engine/republic";
import {
  type Look,
  type Scope,
  trendOf,
  total,
  value,
  nationalValue,
  statLabel,
  statUnit,
  diverge,
  bin,
} from "./statistics";
import { rounded, decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("map");

export function Reading({
  rep,
  scope,
  stat,
  t,
  mode,
}: Pick<Look, "stat" | "t" | "mode"> & {
  rep: Republic;
  scope: Scope;
}) {
  const trend = mode === "trend";
  const population = value(rep, "population", scope, t);
  const rate = stat === "population" ? population : value(rep, stat, scope, t);
  const ratio = trend
    ? trendOf(rep, stat, scope, t)
    : stat === "population"
      ? NaN
      : rate / nationalValue(rep, stat, t);
  return (
    <dl className="siteStats">
      <dt>{tr("Population")}</dt>
      <dd>{rounded(population)}</dd>
      {stat !== "population" && (
        <>
          <dt>{tr(statLabel(stat))}</dt>
          <dd>{rounded(total(rep, stat, scope, t))}</dd>
          <dt>{tr(statUnit(stat))}</dt>
          <dd>{decimal(rate, 1)}</dd>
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
