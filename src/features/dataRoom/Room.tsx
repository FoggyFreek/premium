import { CarrierText } from "../../components/Carrier";
import { ModuleResults } from "./ModuleResults";
import { useMemo, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Help } from "../../components/Help";
import { filterDims, type Filters } from "../../engine/cohorts";
import { liabilityLine } from "../../engine/insuredValue";
import { claimsFocus, useGame } from "../../stores/game";
import { money, rounded } from "../../lib/format";
import {
  ALL,
  PORTFOLIOS,
  M,
  buckets,
  costs,
  dimsFor,
  metricById,
  metrics,
  monthLabel,
  filteredMonth,
  filteredFocus,
  focusFilters,
  needsGroups,
  period,
  timeline,
  blank,
  sameFocus,
  type Focus,
  total,
  vectors,
  type Dim,
  type Month,
  type Vec,
} from "../../engine/analytics";
import { dimFeature, dimReady, hasFeature } from "../../engine/systems";
import { scopeName, dimLabels, format, selectionLabel } from "./format";
import { markers } from "./changes";
import { FilterPicker, lockedTitle } from "./FilterPicker";
import { Kpi } from "./Kpi";
import { Box } from "./Box";
import { Legend, TrendChart } from "./charts";
import { Scorecard } from "./Scorecard";
import { Analysts } from "./Analysts";
import { Radar } from "./Radar";
import { ProductLab } from "./ProductLab";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

const ranges = [
  { label: "12 months", n: 12 },
  { label: "24 months", n: 24 },
  { label: "5 years", n: 60 },
  { label: "All", n: 0 },
];

export function Room() {
  const g = useGame();
  const dataPane = useRef<HTMLElement>(null);
  const [filters, setFilters] = useState<Filters>(() => {
      if (!claimsFocus) return {};
      const { line, area, age } = claimsFocus;
      return {
        product: [line],
        ...(area >= 0 && { province: [area] }),
        ...(age !== undefined && dimReady(g, "age") && { age: [age] }),
      };
    }),
    [dimChoice, setDim] = useState<Dim>(claimsFocus ? "province" : "product"),
    [metricId, setMetric] = useState(claimsFocus ? "frequency" : "earned"),
    [range, setRange] = useState(12),
    [hidden, setHidden] = useState<string[]>([]),
    [table, showTable] = useState(false),
    [pickedFocus, pickFocus] = useState<Focus | null>(null),
    // Preserve report months for triangle selections and follow-up studies.
    [reported, setReported] = useState<{ from: number; to: number } | null>(
      null,
    );
  const setFocus = (f: Focus | null, window: typeof reported = null) => {
    pickFocus(f);
    setReported(window);
  };
  const raw = timeline(g);
  const detailed = needsGroups(filters);
  const filtered = detailed || !!filters.product?.length;
  const scope = filters.product?.length === 1 ? filters.product[0] : ALL;
  const lineScope = scope !== ALL && !detailed;
  const title = filtered
    ? selectionLabel(filteredFocus(filters))
    : tr(scopeName(ALL));
  // Only the open month changes on each tick.
  const closed = useMemo(
    () =>
      g.months
        .map((m) => filteredMonth(m, filters))
        .filter((m): m is Month => !!m),
    [g.months, g.months.length, filters],
  );
  const live = filteredMonth(raw.at(-1)!, filters);
  const all = live ? [...closed, live] : closed;
  const from = range ? Math.max(0, all.length - range) : 0;
  const months = all.slice(from),
    prior = range && from >= range ? all.slice(from - range, from) : [];
  const dims = lineScope ? dimsFor(scope) : dimsFor(ALL);
  const dim =
    dims.includes(dimChoice) && dimReady(g, dimChoice)
      ? dimChoice
      : dims.find((d) => dimReady(g, d))!;
  const metric0 = metricById(metricId),
    metric =
      dim === "peril" && !metric0.claimsOnly ? metricById("claims") : metric0;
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
    });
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
  const choose = (next: Filters) => {
    setFilters(next);
    setHidden([]);
    setFocus(null);
  };
  // Ratios use a rolling three-month window so small groups do not swing wildly.
  const data = months.map((m, j) => {
    const row: Record<string, number | string | null> = {
      label: tr(monthLabel(m.m)) + (m.live ? " ·" : ""),
    };
    const window = metric.stack || metric.valuation
      ? [m]
      : all.slice(Math.max(0, from + j - 2), from + j + 1);
    series.forEach((b) => {
      const v = period(window, (x) => split.get(x)![b.i]);
      row[b.key] = metric.value(v);
    });
    return row;
  });
  const now = period(months, (m) => total(m, scope)),
    before = prior.length ? period(prior, (m) => total(m, scope)) : null;
  const spend = months.reduce((s, m) => s + costs(m, scope), 0),
    spendBefore = prior.reduce((s, m) => s + costs(m, scope), 0);
  const change = (f: (v: Vec) => number | null) => {
    if (!before) return null;
    const a = f(now),
      b = f(before);
    return a !== null && b ? 100 * (a / b - 1) : null;
  };
  const freq = metricById("frequency").value,
    sev = metricById("severity").value,
    loss = metricById("loss").value;
  const combinedNow = now[M.earned]
      ? (100 * (now[M.claimed] + spend)) / now[M.earned]
      : null,
    combinedBefore = before?.[M.earned]
      ? (100 * (before[M.claimed] + spendBefore)) / before[M.earned]
      : null;
  const marks = markers(
    g,
    scope >= 0 && scope < PORTFOLIOS ? scope : -1,
    months,
    filters,
  );
  const sold =
    g.products.some(Boolean) || g.offers.some((o) => o.state === "signed");

  return (
    <div className="analytics">
      <div
        className="vizFilters"
        role="toolbar"
        aria-label={tr("Data room filters")}
      >
        <div className="roomFilters">
          {filterDims.map((d) => (
            <FilterPicker
              key={d}
              g={g}
              dim={d}
              selected={filters[d] ?? []}
              change={(values) => choose({ ...filters, [d]: values })}
            />
          ))}
          <button
            type="button"
            className="secondary small"
            disabled={!filtered}
            onClick={() => choose({})}
          >
            {tr("Clear filters")}
          </button>
        </div>
        <label>
          <small>{tr("Metric")}</small>
          <select
            aria-label={tr("Metric")}
            value={metric.id}
            onChange={(e) => setMetric(e.target.value)}
          >
            {metrics
              .filter((m) => dim !== "peril" || m.claimsOnly)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {tr(m.label)}
                </option>
              ))}
          </select>
        </label>
        <div className="segmented" role="group" aria-label={tr("Split by")}>
          <small>{tr("Split by")}</small>
          <div>
            {dims.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={d === dim}
                disabled={!dimReady(g, d)}
                title={tr(
                  dimReady(g, d) ? undefined : lockedTitle(dimFeature[d]!),
                )}
                onClick={() => {
                  setDim(d);
                  setHidden([]);
                  setFocus(null);
                }}
              >
                {!dimReady(g, d) && <LockKeyhole size={11} />}
                {tr(dimLabels[d])}
              </button>
            ))}
          </div>
        </div>
        <div className="segmented" role="group" aria-label={tr("Period")}>
          <small>{tr("Period")}</small>
          <div>
            {ranges.map((r) => (
              <button
                key={r.label}
                type="button"
                aria-pressed={range === r.n}
                disabled={r.n !== 12 && !hasFeature(g, "archive")}
                title={tr(
                  r.n !== 12 && !hasFeature(g, "archive")
                    ? lockedTitle("archive")
                    : undefined,
                )}
                onClick={() => {
                  setRange(r.n);
                  setReported(null);
                }}
              >
                {r.n !== 12 && !hasFeature(g, "archive") && (
                  <LockKeyhole size={11} />
                )}
                {tr(r.label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {all.length < raw.length && (
        <p className="vizNote" role="status">
          {tr(
            all.length
              ? "Detailed history starts in " +
                  monthLabel(all[0].m, true) +
                  ". Earlier months are excluded."
              : "Detailed history starts next month. Clear demographic and source filters to see older totals.",
          )}
        </p>
      )}
      {filtered && now[M.exposure] > 0 && now[M.claims] < 8 && (
        <p className="vizNote amber">
          {tr(
            "Fewer than eight claims in this selection. Ratios may be unstable and analysts need more claims.",
          )}
        </p>
      )}
      {months.length > 0 && (
        <section
          className="kpis statCards statTiles"
          aria-label={tr("Key figures")}
        >
          <Kpi
            label={tr("Policies in force")}
            value={rounded(now[M.active])}
            note={filtered ? "Selected policies" : "All products and books"}
          />
          <Kpi
            label={tr("Earned premium")}
            value={money(now[M.earned])}
            delta={change((v) => v[M.earned])}
            good="up"
          />
          <Kpi
            label={tr("Claims reported")}
            value={rounded(now[M.claims])}
            delta={change((v) => v[M.claims])}
            good="down"
          />
          <Kpi
            label={tr("Claim frequency")}
            value={format("freq", freq(now))}
            note="Claims per policy-year"
            delta={change(freq)}
            good="down"
          />
          <Kpi
            label={tr("Average claim")}
            value={format("money", sev(now))}
            delta={change(sev)}
            good="down"
          />
          <Kpi
            label={tr("Loss ratio")}
            value={format("pct", loss(now))}
            delta={change(loss)}
            good="down"
          />
          <Kpi
            label={tr("Costs allocated")}
            value={money(spend)}
            note={filtered ? "Share of company costs" : "All operating costs"}
          />
          <Kpi
            label={tr("Combined ratio")}
            value={format("pct", combinedNow)}
            delta={
              combinedNow !== null && combinedBefore
                ? 100 * (combinedNow / combinedBefore - 1)
                : null
            }
            good="down"
          />
        </section>
      )}

      <div className="vizSplit">
        <section
          className="vizData"
          ref={dataPane}
          aria-label={tr("Charts and tables")}
          tabIndex={0}
        >
          <Box
            title={tr("{0} per month · {1}", tr(metric.label), title)}
            aside={
              <button
                type="button"
                className="secondary small"
                aria-pressed={table}
                onClick={() => showTable(!table)}
              >
                {tr(table ? "Show chart" : "Show table")}
              </button>
            }
          >
            <Legend
              items={series}
              hidden={hidden}
              toggle={(key) =>
                setHidden(
                  hidden.includes(key)
                    ? hidden.filter((k) => k !== key)
                    : [...hidden, key],
                )
              }
            />
            {!sold ? (
              <p>
                {tr(
                  "Launch a product and advance time to see monthly results.",
                )}
              </p>
            ) : !months.length ? (
              <p>
                {tr(
                  "Monthly figures will appear when detailed recording begins.",
                )}
              </p>
            ) : metric.valuation && !months.some((m) => total(m, scope)[M.valued]) ? (
              <p role="status">{tr("No insured objects in this selection.")}</p>
            ) : !now.some(Boolean) ? (
              <p role="status">
                {tr(
                  "No matching activity in this period. Try a wider selection.",
                )}
              </p>
            ) : table ? (
              <div className="table vizTable">
                <table>
                  <thead>
                    <tr>
                      <th>{tr("Month")}</th>
                      {series.map((s) => (
                        <th key={s.key}>
                          <CarrierText>{tr(s.label)}</CarrierText>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...data].reverse().map((r) => (
                      <tr key={String(r.label)}>
                        <td>{tr(r.label)}</td>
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
            ) : (
              <TrendChart
                data={data}
                series={series}
                metric={metric}
                hidden={hidden}
                marks={marks}
                picked={picked}
                onPick={pick}
              />
            )}
            <p className="vizNote">
              {tr(metric.stack ? "Stacked by " : metric.valuation ? "Monthly average by " : "Rolling 3 months by ")}
              {tr(dimLabels[dim]).toLowerCase()}{" "}
              {tr("· Select a series to investigate")}
              <Help label={tr("chart legend")}>
                {tr(
                  "Select a legend entry to hide it. Gold lines mark risk measure changes. A dot marks the current month. Claims use reported dates and values. Frequency is claims per policy-year. Split by source book to isolate partners.",
                )}
              </Help>
            </p>
          </Box>

          <Scorecard
            all={all}
            from={from}
            scope={scope}
            pick={(line, partner) =>
              choose({
                ...filters,
                product: [line],
                ...(partner >= 0 ? { partner: [partner + 1] } : {}),
              })
            }
          />

          {!filtered && hasFeature(g, "radar") && (
            <Radar
              g={g}
              all={all}
              open={(f) => {
                setFilters(focusFilters(f));
                setHidden([]);
                setFocus(f);
                setDim("object");
                setMetric("frequency");
              }}
            />
          )}

          {lineScope && (
            <ProductLab
              key={scope}
              g={g}
              line={scope}
              all={raw}
              months={raw.slice(from)}
              focus={focus}
              pick={(f) => setFocus(focus && sameFocus(f, focus) ? null : f)}
              investigate={(peril, from, to) =>
                setFocus({ ...blank(scope), peril }, { from, to })
              }
            />
          )}
          {lineScope && hasFeature(g, "mart") && (
            <ModuleResults g={g} line={scope} from={from} label={tr(ranges.find((r) => r.n === range)!.label)} />
          )}
        </section>
        <section className="vizDesk" aria-label={tr("Analyst desk")}>
          <Analysts
            g={g}
            months={
              reported
                ? raw.filter((m) => m.m >= reported.from && m.m <= reported.to)
                : months.length
                  ? raw.slice(-months.length)
                  : []
            }
            reported={reported}
            focus={focus}
            clear={pickedFocus ? () => setFocus(null) : undefined}
            open={(f, d, m, reportMonths) => {
              setFilters(focusFilters(f));
              setHidden([]);
              setFocus(f.segment >= 0 || f.peril >= 0 ? f : null, reportMonths);
              if (d) setDim(d);
              setMetric(m);
              // The product's measures mount after the report changes the filters.
              if (!d)
                requestAnimationFrame(() =>
                  dataPane.current
                    ?.querySelector(".measures")
                    ?.scrollIntoView?.({ block: "start" }),
                );
            }}
          />
        </section>
      </div>
    </div>
  );
}
