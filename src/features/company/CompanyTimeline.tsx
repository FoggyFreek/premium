import { CarrierText } from "../../components/Carrier";
import { useState } from "react";
import { Help } from "../../components/Help";
import type { Game } from "../../engine/model";
import {
  buckets,
  calendarMonth,
  lastDay,
  metrics,
  type Scale,
} from "../../engine/journal";
import { monthLabel } from "../../engine/analytics";
import { date, money, grouped } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("company");

export function CompanyTimeline({ game: g }: { game: Game }) {
  const end = lastDay(g),
    month = calendarMonth(end);
  const [metric, setMetric] = useState(0);
  const [range, setRange] = useState("all");
  const [picked, pick] = useState<number>();
  const [hover, preview] = useState<number>();
  const [limit, more] = useState(30);
  if (!g.journal)
    return (
      <p>{tr("Daily stats and actions are unavailable for this company.")}</p>
    );
  const all = range === "all";
  const scale: Scale = all
    ? month === 0
      ? "day"
      : month < 24
        ? "month"
        : "year"
    : range.startsWith("y")
      ? "month"
      : "day";
  const period = Number(range.slice(1));
  const rows = buckets(g, scale).filter(
    ({ i }) =>
      all ||
      (scale === "month" ? Math.floor(i / 12) : calendarMonth(i)) === period,
  );
  const label = (i: number) =>
    scale === "day"
      ? date(i)
      : scale === "month"
        ? monthLabel(i, true)
        : String(2025 + i);
  const format = (n: number, compact = false) =>
    metric < 3 ? money(n, compact) : grouped(n);
  const values = rows.flatMap((r) => (r.values ? [r.values[metric]] : []));
  const low = Math.min(...values),
    high = Math.max(...values);
  const max = Math.max(1, ...rows.map((r) => r.entries.length));
  const x = (j: number) => (100 * (j + 0.5)) / rows.length;
  const y = (n: number) =>
    high === low ? 50 : 93 - (86 * (n - low)) / (high - low);
  const path = rows
    .map((r, j) =>
      r.values
        ? (rows[j - 1]?.values ? "L" : "M") + x(j) + " " + y(r.values[metric])
        : "",
    )
    .join(" ");
  const active = rows.find((r) => r.i === (hover ?? picked)) ?? rows.at(-1)!;
  const entries = rows
    .filter((r) => picked === undefined || picked === r.i)
    .flatMap((r) => r.entries)
    .reverse();
  function select(i?: number) {
    pick(i);
    more(30);
  }
  function change(range: string) {
    setRange(range);
    select();
    preview(undefined);
  }
  const stride = Math.ceil(rows.length / 6);
  return (
    <section
      className="companyTimeline"
      aria-label={tr("Company performance and decisions")}
    >
      <div className="timeControls">
        <select
          aria-label={tr("Company statistic")}
          value={metric}
          onChange={(e) => setMetric(+e.target.value)}
        >
          {metrics.map((name, i) => (
            <option key={name} value={i}>
              {tr(name)}
            </option>
          ))}
        </select>
        <select
          aria-label={tr("Timeline range")}
          value={range}
          onChange={(e) => change(e.target.value)}
        >
          <option value="all">{tr("Entire game")}</option>
          {Array.from({ length: Math.floor(end / 365) + 1 }, (_, i) => (
            <optgroup key={i} label={String(2025 + i)}>
              <option value={"y" + i}>
                {2025 + i} {tr("· Monthly")}
              </option>
              {Array.from(
                { length: Math.min(12, month + 1 - i * 12) },
                (_, j) => (
                  <option key={j} value={"m" + (12 * i + j)}>
                    {tr(monthLabel(12 * i + j, true))} {tr("· Daily")}
                  </option>
                ),
              )}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="timeChart">
        <div className="timeReadout">
          <strong>{tr(label(active.i))}</strong>
          <span>
            {tr(metric === 1 ? "Cumulative profit" : metrics[metric])}{" "}
            <b>{tr(active.values ? format(active.values[metric]) : "—")}</b>
          </span>
          <span>
            {tr("Actions")} <b>{active.entries.length}</b>
          </span>
        </div>
        <div className="timePlot">
          {values.length > 0 && (
            <>
              <small style={{ top: 8 }}>{format(high, true)}</small>
              {low !== high && (
                <small style={{ top: 108 }}>{format(low, true)}</small>
              )}
            </>
          )}
          <small style={{ top: 138 }}>{max}</small>
          <small style={{ top: 208 }}>0</small>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={path}
              fill="none"
              stroke="var(--teal)"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {rows.map((r, j) => {
            const description =
              tr(label(r.i)) +
              " · " +
              tr(
                r.entries.length === 1 ? "1 action" : "{0} actions",
                r.entries.length,
              ) +
              " · " +
              tr(metrics[metric]) +
              " " +
              (r.values ? format(r.values[metric]) : tr("unavailable"));
            return (
              <button
                key={r.i}
                aria-label={description}
                aria-pressed={picked === r.i}
                onMouseEnter={() => preview(r.i)}
                onMouseLeave={() => preview(undefined)}
                onFocus={() => preview(r.i)}
                onBlur={() => preview(undefined)}
                onClick={() => select(picked === r.i ? undefined : r.i)}
              >
                {r.values && <i style={{ top: y(r.values[metric]) * 1.16 }} />}
                <span style={{ height: (70 * r.entries.length) / max }} />
                {j % stride === 0 && (
                  <em>
                    {tr(
                      scale === "day"
                        ? date(r.i).slice(0, 2)
                        : scale === "month"
                          ? monthLabel(r.i)
                          : label(r.i),
                    )}
                  </em>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <p>
        {tr("Select a column to filter the log.")}
        <Help label={tr("timeline")}>
          {tr(
            "Bars count decisions. The line shows the latest value in each period.",
          )}
        </Help>
      </p>
      {values.length < rows.length && (
        <p>{tr("Some stats predate daily tracking and are unavailable.")}</p>
      )}
      <div className="timeControls">
        <strong>
          {tr("Action log ·")} {entries.length}
        </strong>
        {picked !== undefined && (
          <button className="link" onClick={() => select()}>
            {tr(label(picked))} ×
          </button>
        )}
      </div>
      <div className="timeLog" key={range + "/" + picked}>
        {entries.slice(0, limit).map((e, i) => (
          <div key={i}>
            <time>{date(e.day)}</time>
            <span>
              <CarrierText>{tr(e.label)}</CarrierText>
            </span>
          </div>
        ))}
        {!entries.length && <p>{tr("No actions in this period.")}</p>}
        {entries.length > limit && (
          <button className="link" onClick={() => more(limit + 30)}>
            {tr("Show older actions")}
          </button>
        )}
      </div>
    </section>
  );
}
