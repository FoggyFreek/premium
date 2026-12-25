import { Eye, EyeOff } from "lucide-react";
import { CarrierText } from "../../components/Carrier";
import { Help } from "../../components/Help";
import {
  M,
  buckets,
  monthLabel,
  period,
  vectors,
  total,
  blank,
  sameFocus,
  filteredFocus,
  type Month,
  type Metric,
  type Dim,
  type Vec,
  type Focus,
} from "../../engine/analytics";
import { liabilityLine } from "../../engine/insuredValue";
import type { Filters } from "../../engine/cohorts";
import type { Game } from "../../engine/model";
import { translator } from "../../lib/i18n";
import { markers } from "./changes";
import { dimLabels, format } from "./format";
import { TrendChart, colour } from "./charts";
import { Comparison } from "./Comparison";
import { useState } from "react";

const tr = translator("dataRoom");

export function SplitReport({
  g,
  all,
  from,
  scope,
  filters,
  dim,
  id,
  metric,
  view,
  now,
  open,
  pickedFocus,
  setFocus,
}: {
  g: Game;
  all: Month[];
  from: number;
  scope: number;
  filters: Filters;
  dim: Dim;
  id: string;
  metric: Metric;
  view: string;
  now: Vec;
  open: (key: string) => void;
  pickedFocus: Focus | null;
  setFocus: (focus: Focus | null) => void;
}) {
  const months = all.slice(from);
  const [hidden, setHidden] = useState<string[]>([]);
  const split = new Map(
    all.slice(Math.max(0, from - 2)).map((m) => [m, vectors(m, scope, dim)]),
  );
  const series = buckets(scope, dim)
    .map((b, i) => ({ ...b, i }))
    .filter((b) => {
      if (metric.valuation && dim === "product" && b.slot === liabilityLine)
        return false;
      if (dim === "object" || dim === "peril") return true;
      if (filters[dim]?.length && !filters[dim]!.includes(b.slot)) return false;
      return (
        dim !== "partner" ||
        months.some((m) => split.get(m)![b.i].some(Boolean))
      );
    })
    .map((b) => ({
      ...b,
      label: tr(b.label),
      v: period(months, (m) => split.get(m)![b.i]),
    }));
  const focus = pickedFocus ?? filteredFocus(filters);
  const selectedFocus = (slot: number) =>
    dim === "object" || dim === "peril"
      ? { ...blank(scope), [dim === "object" ? "segment" : "peril"]: slot }
      : filteredFocus({ ...filters, [dim]: [slot] });
  const picked = pickedFocus
    ? series.find((b) => sameFocus(selectedFocus(b.slot), focus))?.key
    : undefined;
  const pick = (key: string) => {
    const b = series.find((x) => x.key === key);
    if (b) setFocus(picked === key ? null : selectedFocus(b.slot));
  };
  if (id === "score" || id === "heat")
    return (
      <Comparison
        heat={id === "heat"}
        months={months}
        summary={now}
        split={split}
        series={series}
        scope={scope}
        dim={dim}
        open={open}
      />
    );
  const sold =
    g.products.some(Boolean) || g.offers.some((o) => o.state === "signed");
  if (!sold)
    return (
      <p>{tr("Launch a product and advance time to see monthly results.")}</p>
    );
  if (!months.length)
    return (
      <p>{tr("Monthly figures will appear when detailed recording begins.")}</p>
    );
  if (metric.valuation && !months.some((m) => total(m, scope)[M.valued]))
    return <p role="status">{tr("No insured objects in this selection.")}</p>;
  if (!now.some(Boolean))
    return (
      <p role="status">
        {tr("No matching activity in this period. Try a wider selection.")}
      </p>
    );
  if (view === "rank") {
    const ranked = series
      .map((b) => ({ ...b, amount: metric.value(b.v) }))
      .sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
    return (
      <div className="reportRanks">
        {ranked.map((b) => (
          <button
            key={b.key}
            aria-pressed={picked === b.key}
            onClick={() => pick(b.key)}
          >
            <span>
              <CarrierText>{b.label}</CarrierText>
            </span>
            <span>
              <i
                style={{
                  width:
                    (100 * (b.amount ?? 0)) / (ranked[0].amount || 1) + "%",
                  background: colour(b.slot),
                }}
              />
            </span>
            <b>{format(metric.unit, b.amount)}</b>
          </button>
        ))}
      </div>
    );
  }
  // Ratios use a rolling three-month window so small groups do not swing wildly.
  const data = months.map((m, j) => {
    const row: Record<string, number | string | null> = {
      label: tr(monthLabel(m.m)) + (m.live ? " ·" : ""),
    };
    const window =
      metric.stack || metric.valuation
        ? [m]
        : all.slice(Math.max(0, from + j - 2), from + j + 1);
    series.forEach((b) => {
      const v = period(window, (x) => split.get(x)![b.i]);
      row[b.key] = metric.value(v);
    });
    return row;
  });
  if (view === "table")
    return (
      <div className="table vizTable">
        <table>
          <thead>
            <tr>
              <th>{tr("Month")}</th>
              {series.map((s) => (
                <th key={s.key}>
                  <CarrierText>{s.label}</CarrierText>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((r) => (
              <tr key={String(r.label)}>
                <td>{r.label}</td>
                {series.map((s) => (
                  <td key={s.key}>
                    {format(metric.unit, r[s.key] as number | null)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  const marks = markers(g, scope, months, filters).map((mark) => ({
    ...mark,
    x: tr(mark.x),
  }));
  return (
    <>
      <div className="reportGraphic">
        <TrendChart
          data={data}
          series={series}
          metric={metric}
          hidden={hidden}
          marks={marks}
          picked={picked}
          onPick={pick}
        />
        <div className="reportKey">
          <small>{tr(dimLabels[dim])}</small>
          {series.map((b) => {
            const off = hidden.includes(b.key);
            const Icon = off ? EyeOff : Eye;
            return (
              <div key={b.key} className={off ? "off" : ""}>
                <button
                  aria-pressed={picked === b.key}
                  onClick={() => {
                    if (off) setHidden(hidden.filter((k) => k !== b.key));
                    pick(b.key);
                  }}
                >
                  <i style={{ background: colour(b.slot) }} />
                  <span>
                    <CarrierText>{b.label}</CarrierText>
                  </span>
                  <b>{format(metric.unit, metric.value(b.v))}</b>
                </button>
                <button
                  aria-label={tr(off ? "Show {0}" : "Hide {0}", b.label)}
                  title={tr(off ? "Show {0}" : "Hide {0}", b.label)}
                  onClick={() => {
                    setHidden(
                      off
                        ? hidden.filter((k) => k !== b.key)
                        : [...hidden, b.key],
                    );
                    if (picked === b.key) setFocus(null);
                  }}
                >
                  <Icon size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <p className="vizNote">
        {tr(
          metric.stack
            ? "Stacked by "
            : metric.valuation
              ? "Monthly average by "
              : "Rolling 3 months by ",
        )}
        {tr(dimLabels[dim]).toLowerCase()}{" "}
        {tr("· Select a series to investigate")}
        <Help label={tr("chart legend")}>
          {tr(
            "Use the eye to hide a series. Legend values cover the selected period. Gold lines mark risk measure changes. A dot marks the current month. Claims use reported dates and values. Frequency is claims per policy-year. Split by source book to isolate partners.",
          )}
        </Help>
      </p>
    </>
  );
}
