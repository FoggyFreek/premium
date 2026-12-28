import { decimal, grouped } from "../../lib/format";
import { awarenessReport } from "../../engine/awareness";
import { world, type Game } from "../../engine/model";
import { perils } from "../../engine/risk";
import {
  HISTORY,
  yearLabel,
  yearOf,
  type Republic,
} from "../../engine/republic";
import { translator } from "../../lib/i18n";
import { incidentChanges, reduction } from "../../lib/awareness";

const tr = translator("map");

export function AwarenessReport({
  g,
  rep,
  t,
}: {
  g: Game;
  rep: Republic;
  t: number;
}) {
  if (!g.awareness) return null;
  const now = yearOf(g.day);
  const years = t === HISTORY + g.period - 1 && now > t ? [now, t] : [t];
  return years.map((year) => {
    const rows = awarenessReport(g, year);
    if (!rows.length) return null;
    const pending = year >= HISTORY + g.period;
    return (
      <details className="publicImpact" key={year}>
        <summary>
          {tr("National")} {tr("awareness ·")} {yearLabel(year)}
          {tr(pending && " YTD")}
        </summary>
        {!pending &&
          incidentChanges(g, rep, year).map(
            ({ family, info, before, after, units }) => {
              return (
                <p key={family}>
                  <strong>
                    {tr(info.label)} · {grouped(before - after)}{" "}
                    {tr("fewer cases")}
                  </strong>
                  <br />
                  {decimal((1000 * after) / units, 3)} {tr(info.unit)}{" "}
                  {tr("vs")} {decimal((1000 * before) / units, 3)}{" "}
                  {tr("without ads")}
                </p>
              );
            },
          )}
        <p>
          {tr(
            "Estimated average reduction across all residents, including rival customers and uninsured households.",
          )}
        </p>
        {rows.map((r) => (
          <p key={r.line + "/" + r.peril}>
            <strong>
              {tr(world.lines[r.line])} · {tr(perils[r.line][r.peril])}
            </strong>
            <br />
            {r.frequency > 0 && (
              <>
                {tr("Frequency down")} {tr(reduction(r.frequency))}
              </>
            )}
            {tr(r.frequency > 0 && r.severity > 0 && " · ")}
            {r.severity > 0 && (
              <>
                {tr("Damage down")} {tr(reduction(r.severity))}
              </>
            )}
          </p>
        ))}
        {pending && <p>{tr("Incident counts are published at year-end.")}</p>}
      </details>
    );
  });
}
