import { useMemo, useState } from "react";
import { Help } from "../../components/Help";
import { awarenessReport, countryStatistics } from "../../engine/awareness";
import { initiative } from "../../engine/initiatives";
import { world, type Game } from "../../engine/model";
import { currentRuns } from "../../engine/prevention";
import { HISTORY, yearLabel } from "../../engine/republic";
import { perils } from "../../engine/risk";
import { incidentChanges, reduction } from "../../lib/awareness";
import { date, decimal, grouped, rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");
const provinces = world.cities.map((city, area) => ({
  area,
  label: city.label,
}));

export function ProvinceEffects({ g }: { g: Game }) {
  const [selected, setSelected] = useState(-1);
  const runs = currentRuns(g).reverse();
  const years = Object.keys(g.awareness?.years ?? {})
    .map(Number)
    .reverse();
  if (!runs.length && !years.length) return null;
  const shown = provinces.filter((p) => selected < 0 || p.area === selected);
  const visible = runs.filter(
    (r) => selected < 0 || r.area < 0 || r.area === selected,
  );
  return (
    <section className="box impactReview pvResults">
      <div className="impactTitle">
        <h3>{tr("Current effects by province")}</h3>
        {!!visible.length && <small>{tr("% of peak")}</small>}
      </div>
      <div
        className="viewSwitch"
        role="group"
        aria-label={tr("Filter by province")}
      >
        {[{ area: -1, label: "All provinces" }, ...provinces].map(
          ({ area, label }) => (
            <button
              key={area}
              aria-pressed={selected === area}
              onClick={() => setSelected(selected === area ? -1 : area)}
            >
              {tr(label)}
            </button>
          ),
        )}
      </div>
      {visible.length ? (
        <div className="decisionTrends">
          <table aria-label={tr("Current effects by province")}>
            <thead>
              <tr>
                <th scope="col">{tr("Campaign")}</th>
                <th scope="col">{tr("Status")}</th>
                {shown.map((p) => (
                  <th scope="col" key={p.area}>
                    {tr(p.label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const percent =
                  r.peak > 0 ? rounded((100 * r.strength) / r.peak) + "%" : "—";
                return (
                  <tr key={r.id}>
                    <th scope="row">
                      {tr(initiative[r.key].name)}
                      <small>{date(r.start - 1)}</small>
                    </th>
                    <td className={r.finished ? "" : "good"}>
                      {tr(r.finished ? "Fading" : "Active")}
                    </td>
                    {shown.map((p) => (
                      <td key={p.area}>
                        {r.area < 0 || r.area === p.area ? percent : "—"}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{tr("No current effects")}</p>
      )}
      {years.length > 0 && (
        <ProvinceAwareness g={g} years={years} shown={shown} />
      )}
    </section>
  );
}

function ProvinceAwareness({
  g,
  years,
  shown,
}: {
  g: Game;
  years: number[];
  shown: typeof provinces;
}) {
  const [selected, setSelected] = useState<number>();
  const year = selected ?? years[0];
  const pending = year >= HISTORY + g.period;
  const rows = shown.flatMap((p) => awarenessReport(g, year, p.area));
  const title = tr("Public awareness by province");
  return (
    <>
      <div className="impactTitle">
        <h3>
          {title}{" "}
          <Help label={title}>
            {tr(
              "Estimated average reduction across all residents, including rival customers and uninsured households.",
            )}
            {pending && " " + tr("Incident counts are published at year-end.")}
          </Help>
        </h3>
        <select
          aria-label={tr("Year of public awareness campaigns")}
          value={year}
          onChange={(e) => setSelected(+e.target.value)}
        >
          {years.map((t) => (
            <option key={t} value={t}>
              {yearLabel(t)}
              {t >= HISTORY + g.period && tr(" YTD")}
            </option>
          ))}
        </select>
      </div>
      {rows.length ? (
        <div className="decisionTrends">
          <table aria-label={title}>
            <thead>
              <tr>
                <th scope="col">{tr("Province")}</th>
                <th scope="col">{tr("Product")}</th>
                <th scope="col">{tr("Peril")}</th>
                <th scope="col">{tr("Frequency down")}</th>
                <th scope="col">{tr("Damage down")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.area + "/" + r.line + "/" + r.peril}>
                  <th scope="row">{tr(world.cities[r.area].label)}</th>
                  <td>{tr(world.lines[r.line])}</td>
                  <td>{tr(perils[r.line][r.peril])}</td>
                  <td>{r.frequency > 0 ? tr(reduction(r.frequency)) : "—"}</td>
                  <td>{r.severity > 0 ? tr(reduction(r.severity)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{tr("No public campaigns in this province this year.")}</p>
      )}
      {!pending && !!rows.length && (
        <PublishedIncidents key={g.period} g={g} year={year} shown={shown} />
      )}
    </>
  );
}

function PublishedIncidents({
  g,
  year,
  shown,
}: {
  g: Game;
  year: number;
  shown: typeof provinces;
}) {
  const rep = useMemo(() => countryStatistics(g), [g]);
  const changes = shown.flatMap((p) =>
    incidentChanges(g, rep, year, p.area).map((change) => ({
      ...change,
      ...p,
    })),
  );
  if (!changes.length) return null;
  return (
    <div className="decisionTrends">
      <table aria-label={tr("Published incidents")}>
        <thead>
          <tr>
            <th scope="col">{tr("Province")}</th>
            <th scope="col">{tr("Statistic")}</th>
            <th scope="col">{tr("Fewer cases")}</th>
            <th scope="col">{tr("With ads")}</th>
            <th scope="col">{tr("Without ads")}</th>
          </tr>
        </thead>
        <tbody>
          {changes.map(
            ({ area, label, family, info, before, after, units }) => (
              <tr key={area + "/" + family}>
                <th scope="row">{tr(label)}</th>
                <td>
                  {tr(info.label)}
                  <small>{tr(info.unit)}</small>
                </td>
                <td>{grouped(before - after)}</td>
                <td>{decimal((1000 * after) / units, 3)}</td>
                <td>{decimal((1000 * before) / units, 3)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
