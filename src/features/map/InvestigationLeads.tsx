import type { Reading } from "./EraBriefing";
import { soleRegion } from "../../engine/eraContext";
import { world, type Game } from "../../engine/model";
import { reviewClaims, reviewProduct } from "../../stores/game";
import {
  comparison,
  historySeries,
  portfolioExposure,
  type investigateEra,
  type PublicEra,
} from "../../engine/eraResearch";
import { published, yearLabel, type Republic } from "../../engine/republic";
import { money, rounded, decimal } from "../../lib/format";
import { statLabel, statUnit, type Stat } from "./statistics";
import { translator } from "../../lib/i18n";

const tr = translator("map");

export const changeLabel = (n: number | null) =>
  n === null ? "—" : (n > 0 ? "+" : "") + decimal(n, 1) + "%";

type Props = {
  g: Game;
  rep: Republic;
  report: NonNullable<ReturnType<typeof investigateEra>>;
  stat: Stat;
  area: number;
  eras: PublicEra[];
  reading?: Reading;
  fmt: (n: number) => string;
  setArea: (area: number) => void;
  setStat: (stat: Stat) => void;
  setPick: (t: number | null) => void;
};

export function InvestigationLeads({
  g,
  rep,
  report,
  stat,
  area,
  eras,
  reading,
  fmt,
  setArea,
  setStat,
  setPick,
}: Props) {
  const { regions, national, pub, link, lead, withoutLast, latest } = report;
  const focus =
    area < 0 && !reading ? soleRegion(national.change, regions) : null;
  const book = portfolioExposure(g, stat, area);
  const local = area < 0 ? "National" : world.cities[area].label;
  const year = yearLabel(pub - 1);
  const previous = yearLabel(pub - 6) + "–" + yearLabel(pub - 4);
  const recent = yearLabel(pub - 3) + "–" + year;
  const story =
    reading?.era ??
    (lead && eras.find((e) => e.name === lead.name && e.start === lead.start));
  const related = new Set(reading ? [] : story?.families);
  if (link) related.add(link.family);
  const comparisons = [...related].filter((f) => f !== stat);
  const rows = reading?.regional?.rows ?? [
    { area: -1, label: "National", ...national },
    ...regions,
  ];
  const population = stat === "population";
  return (
    <div className="investigationLeads">
      {!reading && (
        <p>
          {tr(previous)} {tr("vs")} {tr(recent)} · {fmt(report.prior)} →{" "}
          {fmt(report.recent)} {tr(statUnit(stat))} (
          {changeLabel(report.change)})
        </p>
      )}
      {focus && (
        <button onClick={() => setArea(focus.area)}>
          {tr("Only")} {tr(focus.label)}{" "}
          {tr("moved in the national direction (")}
          {changeLabel(focus.change)}
          {tr("). Inspect region")}
        </button>
      )}
      <details>
        <summary>{tr("Compare regions")}</summary>
        <p>
          {tr(statLabel(stat))} · {tr(statUnit(stat))}.{" "}
          {tr(reading?.regional ? "Era comparison." : "Three-year averages.")}{" "}
          {tr("Select a region to inspect it.")}
        </p>
        <div className="leadTable">
          <table>
            <thead>
              <tr>
                <th>{tr("Region")}</th>
                <th>{tr(reading?.regional?.previous ?? previous)}</th>
                <th>{tr(reading?.regional?.recent ?? recent)}</th>
                <th>{tr("Change")}</th>
                <th>{tr("Policies now")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.area} aria-current={row.area === area}>
                  <th scope="row">
                    <button onClick={() => setArea(row.area)}>
                      {tr(row.label)}
                    </button>
                  </th>
                  <td>{fmt(row.prior)}</td>
                  <td>{fmt(row.recent)}</td>
                  <td>{changeLabel(row.change)}</td>
                  <td>
                    {rounded(
                      row.area < 0
                        ? book.regions.reduce((a, b) => a + b, 0)
                        : book.regions[row.area],
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {tr(
            population
              ? "All current policies."
              : "Policies today in linked product lines.",
          )}{" "}
          {rows.some((r) => r.prior === 0) &&
            tr("A dash means the earlier average was zero.")}
        </p>
      </details>
      <details>
        <summary>
          {tr(
            population
              ? "Inspect current portfolio"
              : "Inspect portfolio exposure",
          )}
          {book.total > 0 &&
            tr(
              " · {0} of {1} policies",
              rounded(book.count),
              rounded(book.total),
            )}
        </summary>
        {book.count ? (
          <>
            <p>
              {tr(local)} {tr("today ·")} {money(book.annual)}{" "}
              {tr("annual premiums across all perils.")}
            </p>
            <p>
              {tr(
                "How often did your customers claim over the past 12 months?",
              )}
            </p>
            <div className="leadTable">
              <table>
                <thead>
                  <tr>
                    <th>{tr("Product line")}</th>
                    <th>{tr("Policies")}</th>
                    <th>{tr("Annual premium")}</th>
                    <th>{tr("Data Room")}</th>
                  </tr>
                </thead>
                <tbody>
                  {book.lines
                    .filter((row) => row.count > 0)
                    .map((row) => (
                      <tr key={row.line}>
                        <th scope="row">
                          {row.direct && g.products[row.line] ? (
                            <button
                              aria-label={tr(
                                "Review pricing and risk measures for " +
                                  world.lines[row.line],
                              )}
                              onClick={() => reviewProduct(row.line)}
                            >
                              {tr(world.lines[row.line])} ↗
                            </button>
                          ) : (
                            tr(world.lines[row.line])
                          )}
                        </th>
                        <td>{rounded(row.count)}</td>
                        <td>{money(row.annual)}</td>
                        <td>
                          <button
                            aria-label={tr(
                              "Check claims for " +
                                world.lines[row.line] +
                                " · " +
                                local,
                            )}
                            onClick={() => reviewClaims(row.line, area)}
                          >
                            {tr("Claims ↗")}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {book.lines.some((row) => row.direct && g.products[row.line]) && (
              <p>
                {tr("Select a product name for pricing and risk measures.")}
              </p>
            )}
            {book.lines.some((row) => row.count > row.direct) && (
              <p>
                {tr("Totals include partner policies with separate terms.")}
              </p>
            )}
          </>
        ) : (
          <p>
            {tr(
              book.total
                ? "No current policies in the linked lines."
                : "No active policies here yet.",
            )}
            {!population &&
              stat !== "fraud" &&
              " " +
                tr("Linked products include") +
                " " +
                book.lines.map((row) => tr(world.lines[row.line])).join(", ") +
                "."}
          </p>
        )}
      </details>
      <details className="rollingStudy">
        <summary>
          {tr("Three-year comparison ·")} {tr(recent)}
        </summary>
        <p>
          {tr(previous)} {tr("vs")} {tr(recent)} · {fmt(report.prior)} →{" "}
          {fmt(report.recent)} {tr(statUnit(stat))} (
          {changeLabel(report.change)})
        </p>
        <p>
          {year - 2}–{year - 1} {tr("averaged")} {fmt(withoutLast)}
          {tr(". The rate in")} {year} {tr("was")} {fmt(latest)}.
        </p>
        {report.elevated && (
          <p>
            {tr(
              "At least two of these three years were over 10% above the longer-term average of",
            )}{" "}
            {fmt(report.baseline)} {tr("through")} {year - 3}.
          </p>
        )}
        {pub > 6 && (
          <button onClick={() => setPick(pub - 2)}>
            {tr("Check the trend through")} {year - 1}
          </button>
        )}
      </details>
      {pub < published(g.period) && (
        <button onClick={() => setPick(null)}>
          {tr("Return to latest figures")}
        </button>
      )}
      {!!comparisons.length && (
        <details>
          <summary>{tr("Compare related statistics")}</summary>
          <p>
            {tr(local)} · {tr(previous)} {tr("vs")} {tr(recent)}.{" "}
            {tr(
              link &&
                statLabel(link.family) +
                  " and " +
                  statLabel(stat).toLowerCase() +
                  " had a correlation of " +
                  decimal(link.r, 2) +
                  " over " +
                  link.years +
                  " annual changes. This may be coincidental.",
            )}
          </p>
          <div className="leadTable">
            <table>
              <thead>
                <tr>
                  <th>{tr("Statistic")}</th>
                  <th>{tr("Change")}</th>
                  <th>{year - 2}</th>
                  <th>{year - 1}</th>
                  <th>{year}</th>
                </tr>
              </thead>
              <tbody>
                {[stat, ...comparisons].map((f) => {
                  const values = historySeries(rep, f, area, pub, pub - 6);
                  const { change } = comparison(values);
                  return (
                    <tr key={f} aria-current={f === stat}>
                      <th scope="row">
                        <button onClick={() => setStat(f)}>
                          {tr(statLabel(f))}
                        </button>{" "}
                        {tr(statUnit(f))}
                      </th>
                      <td>{changeLabel(change)}</td>
                      {values.slice(3).map((v, i) => (
                        <td key={i}>
                          {tr(f === "population" ? rounded(v) : decimal(v, 2))}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {story && story.start >= 6 && story.start < pub - 1 && (
        <button onClick={() => setPick(story.start - 1)}>
          {tr("Review pre-era figures through")} {yearLabel(story.start - 1)}
        </button>
      )}
    </div>
  );
}
