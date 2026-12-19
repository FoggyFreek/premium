import { decimal } from "../../lib/format";
import {
  eraEvidence,
  interpretations,
  soleRegion,
} from "../../engine/eraContext";
import type { PublicEra } from "../../engine/eraResearch";
import { yearLabel, type Republic, type Family } from "../../engine/republic";
import { world } from "../../engine/model";
import { statLabel, statUnit, type Stat } from "./statistics";
import { changeLabel } from "./InvestigationLeads";
import { translator } from "../../lib/i18n";

const tr = translator("map");

const dates = (first: number, end: number) =>
  first + 1 === end
    ? String(yearLabel(first))
    : yearLabel(first) + "–" + yearLabel(end - 1);

export function readEra(
  rep: Republic,
  era: PublicEra,
  eras: PublicEra[],
  area: number,
  stat: Family,
  t: number,
) {
  const context = interpretations[era.name];
  const rows = era.families.map((f) => ({
    f,
    ...eraEvidence(rep, era, f, area, t),
  }));
  const current = rows.find((row) => row.f === stat)!;
  const { start, end, before, during, change } = current;
  const overlaps = eras.filter(
    (other) =>
      (other.name !== era.name || other.start !== era.start) &&
      other.start < end &&
      (other.end === null || other.end > era.start) &&
      other.families.includes(stat),
  );
  const regions = world.cities.map((city, i) => ({
    area: i,
    label: city.label,
    ...eraEvidence(rep, era, stat, i, t),
  }));
  const national = area < 0 ? current : eraEvidence(rep, era, stat, -1, t);
  const regional =
    before !== null && during !== null
      ? {
          previous: dates(start, era.start),
          recent: dates(era.start, end),
          rows: [{ area: -1, label: "National", ...national }, ...regions].map(
            (r) => ({
              area: r.area,
              label: r.label,
              prior: r.before!,
              recent: r.during!,
              change: r.change,
            }),
          ),
        }
      : null;
  const focus = area < 0 ? soleRegion(change, regions) : null;
  return { era, context, rows, current, overlaps, regional, focus, area, t };
}
export type Reading = ReturnType<typeof readEra>;

export function EraBriefing({
  reading,
  setArea,
}: {
  reading: Reading;
  setArea: (area: number) => void;
}) {
  const { era, context, current, overlaps, regional, focus, area, t } = reading;
  const { f, before, during, after, change, reversal, end } = current;
  const expected = context?.hypothesis[f];
  const short = end - era.start === 1 || era.start === 1;
  const competing = overlaps.find((other) => interpretations[other.name]?.bias);
  const bias =
    context?.bias || (competing && interpretations[competing.name].bias);
  const contrary =
    change !== null &&
    Math.abs(change) >= 0.05 &&
    expected &&
    Math.sign(change) !== expected;
  return (
    <section
      className="eraBriefing"
      aria-label={tr("Historical interpretation")}
    >
      <strong>
        {tr(era.name)} · {tr(area < 0 ? "National" : world.cities[area].label)}
      </strong>
      {during === null ? (
        <p>{tr("No annual results yet.")}</p>
      ) : (
        <>
          <div className="eraFinding">
            <b>{tr(statLabel(f))}</b>
            {change !== null && <strong>{changeLabel(change)}</strong>}
          </div>
          <p className="eraAverages">
            {regional ? (
              <>
                {tr("Annual averages ·")} {tr(regional.previous)} {tr("vs")}{" "}
                {tr(regional.recent)}
                <br />
              </>
            ) : (
              <>{tr(dates(era.start, end))} · </>
            )}
            {tr(before !== null && decimal(before, 2) + " → ")}
            {decimal(during, 2)} {tr(statUnit(f))}
          </p>
          {after !== null && (
            <p>
              {tr(
                "After the era, {0} averaged {1} {2}",
                tr(statLabel(f)).toLowerCase(),
                decimal(after, 2),
                tr(statUnit(f)),
              )}{" "}
              ({tr(dates(end, Math.min(end + 3, t + 1)))}).
            </p>
          )}
          {before === null ? (
            <p>{tr("No earlier figures for comparison.")}</p>
          ) : before === 0 ? (
            <p>
              {tr(
                "The earlier average was zero. A percentage change is unavailable.",
              )}
            </p>
          ) : null}
          {short && (
            <p>
              <b>{tr("Limited evidence.")}</b> {tr("Only one year")}{" "}
              {tr(end - era.start === 1 ? "of era data" : "before this era")}
              {tr(". Too early to judge a trend.")}
            </p>
          )}
          {reversal && (
            <p>
              <b>{tr("One year changes the result.")}</b> {tr("Without")}{" "}
              {yearLabel(reversal.year)}
              {tr(", the change is")} {changeLabel(reversal.change)}
              {tr(". Check that year’s reports.")}
            </p>
          )}
          {focus && (
            <button className="regionLead" onClick={() => setArea(focus.area)}>
              {tr(
                "Only {0} recorded {1}",
                tr(focus.label),
                tr(change! > 0 ? "an increase" : "a decline"),
              )}{" "}
              ({changeLabel(focus.change)}
              {tr("). Inspect region →")}
            </button>
          )}
          {bias && (
            <p>
              <b>{tr("Potential reporting bias.")}</b> {tr(bias)}
            </p>
          )}
          {contrary && !short && !reversal && (
            <p>
              {tr("This goes against the expected")}{" "}
              {tr(expected > 0 ? "increase" : "decline")}.
            </p>
          )}
          {competing && context?.bias && (
            <p>
              <b>{tr(competing.name)}.</b>{" "}
              {tr(interpretations[competing.name].bias)}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function EraLeads({
  reading,
  pub,
  setStat,
  follow,
  revisit,
}: {
  reading: Reading;
  pub: number;
  setStat: (stat: Stat) => void;
  follow: (era: PublicEra, t: number) => void;
  revisit: (era: PublicEra) => void;
}) {
  const { era, rows, current, context, overlaps, t, regional } = reading;
  const { end } = current;
  const later = Math.min(pub, end + 3);
  return (
    <div className="eraLeads">
      <h3>{tr("Investigate further")}</h3>
      <p>
        {tr(
          !regional
            ? "Choose an indicator to inspect its history."
            : end - era.start === 1
              ? "Which rates rose and which fell in this first year?"
              : context.question,
        )}
      </p>
      {regional && (
        <small>
          {tr(regional.previous)} {tr("vs")} {tr(regional.recent)}
        </small>
      )}
      {rows.map(({ f, change, reversal }) => (
        <button
          key={f}
          onClick={() => setStat(f)}
          aria-pressed={current.f === f}
          aria-label={tr(
            "Investigate {0}",
            tr(statLabel(f)).toLowerCase() + " " + changeLabel(change),
          )}
        >
          <span>{tr(statLabel(f))}</span>
          <b>{tr(change === null ? "→" : changeLabel(change))}</b>
          {reversal && (
            <em>
              {tr("Reverses without")} {yearLabel(reversal.year)}
            </em>
          )}
        </button>
      ))}
      {overlaps.length > 0 && (
        <details>
          <summary>
            {tr("Explore overlapping eras ·")}{" "}
            {overlaps.map((o) => tr(o.name)).join(", ")}
          </summary>
          {overlaps.map((o) => (
            <button key={o.name + o.start} onClick={() => revisit(o)}>
              {tr("Open")} {tr(o.name)} · {yearLabel(o.start)}
            </button>
          ))}
        </details>
      )}
      {t >= end ? (
        <button onClick={() => revisit(era)}>{tr("Return to the era")}</button>
      ) : (
        era.end === end &&
        later > end && (
          <button onClick={() => follow(era, later - 1)}>
            {tr("Check what happened afterward ·")} {tr(dates(end, later))}
          </button>
        )
      )}
      {context && (
        <details>
          <summary>{tr("Why might this change?")}</summary>
          <p>
            {tr(context.reason)}{" "}
            {tr("Other events can affect these figures too.")}
          </p>
        </details>
      )}
    </div>
  );
}
