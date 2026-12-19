import { decimal, grouped } from "../../lib/format";
import { awarenessReport } from "../../engine/awareness";
import { world, type Game } from "../../engine/model";
import { perils } from "../../engine/risk";
import {
  families,
  familyInfo,
  HISTORY,
  republic,
  unitsFor,
  yearLabel,
  yearOf,
  type Republic,
} from "../../engine/republic";
import { translator } from "../../lib/i18n";

const tr = translator("map");

const reduction = (v: number) =>
  v < 0.0001 ? "under 0.01%" : decimal(100 * v, 2) + "%";

export function AwarenessReport({
  g,
  rep,
  t,
  area = -1,
}: {
  g: Game;
  rep: Republic;
  t: number;
  area?: number;
}) {
  if (!g.awareness) return null;
  const base = republic(g.seed);
  const scope = area < 0 ? "National" : world.cities[area].name + " province";
  const now = yearOf(g.day);
  const years = t === HISTORY + g.period - 1 && now > t ? [now, t] : [t];
  return years.map((year) => {
    const rows = awarenessReport(g, year, area);
    if (!rows.length) return null;
    const pending = year >= HISTORY + g.period;
    return (
      <details className="publicImpact" key={year}>
        <summary>
          {tr(scope)} {tr("awareness ·")} {yearLabel(year)}
          {tr(pending && " YTD")}
        </summary>
        {!pending &&
          families.map((family, f) => {
            if (rep.counts[f] === base.counts[f]) return null;
            let before = 0,
              after = 0,
              units = 0;
            for (const s of rep.sites) {
              if (area >= 0 && s.area !== area) continue;
              before += base.counts[f][s.id][year];
              after += rep.counts[f][s.id][year];
              units += unitsFor(rep, f, s.id, year);
            }
            if (after === before) return null;
            const info = familyInfo[family];
            return (
              <p key={family}>
                <strong>
                  {tr(info.label)} · {grouped(before - after)}{" "}
                  {tr("fewer cases")}
                </strong>
                <br />
                {decimal((1000 * after) / units, 3)} {tr(info.unit)} {tr("vs")}{" "}
                {decimal((1000 * before) / units, 3)} {tr("without ads")}
              </p>
            );
          })}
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
