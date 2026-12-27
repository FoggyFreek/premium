import { useMemo, useRef, useState } from "react";
import { usePhone } from "../../components/usePhone";
import {
  LockKeyhole,
  SlidersHorizontal,
  ChevronDown,
  CalendarDays,
  RotateCcw,
  ChartLine,
  ChartBar,
  Table2,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { filterDims, type Filters } from "../../engine/cohorts";
import { world } from "../../engine/model";
import { claimsFocus, useGame, go } from "../../stores/game";
import { Screen } from "../../lib/screens";
import { pct } from "../../lib/format";
import {
  ALL,
  M,
  dimsFor,
  metrics,
  monthLabel,
  filteredMonth,
  filteredFocus,
  focusFilters,
  needsGroups,
  period,
  focusVec,
  timeline,
  blank,
  sameFocus,
  type Focus,
  total,
  type Dim,
  type Month,
} from "../../engine/analytics";
import { dimFeature, dimReady, hasFeature } from "../../engine/systems";
import { studyPlan } from "../../engine/analystAdvice";
import { dimLabels, format } from "./format";
import { FilterPicker, lockedTitle } from "./FilterPicker";
import { KeyFigures } from "./Portfolio";
import { Scorecard } from "./Scorecard";
import { Analysts } from "./Analysts";
import { Radar } from "./Radar";
import { ProductLab } from "./ProductLab";
import { ModuleResults } from "./ModuleResults";
import { ClaimDistribution } from "./ClaimDistribution";
import { SplitReport } from "./SplitReport";
import {
  Questions,
  reportName,
  descriptions,
  productPanels,
} from "./Questions";
import { translator } from "../../lib/i18n";
const views = [
  ["trend", "Trend", ChartLine],
  ["rank", "Ranking", ChartBar],
  ["table", "Table", Table2],
] as const;
const tr = translator("dataRoom");

const ranges = [
  { label: "12 months", n: 12 },
  { label: "24 months", n: 24 },
  { label: "5 years", n: 60 },
  { label: "All", n: 0 },
];

export function Room() {
  const phone = usePhone();
  const [filterOpen, setFilterOpen] = useState(false);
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
    [id, setId] = useState(claimsFocus ? "frequency" : "earned"),
    [range, setRange] = useState(12),
    [product, setProduct] = useState(-1),
    [view, setView] = useState("trend"),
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
  const now = period(months, (m) => total(m, scope)),
    before = prior.length ? period(prior, (m) => total(m, scope)) : null;

  const metric = metrics.find((m) => m.id === id);
  const split = !!metric || id === "score" || id === "heat";
  const dims = (lineScope ? dimsFor(scope) : dimsFor(ALL)).filter(
    (d) => d !== "peril" || !!metric,
  );
  const dim =
    dims.includes(dimChoice) &&
    dimReady(g, dimChoice) &&
    (dimChoice !== "peril" || metric?.claimsOnly)
      ? dimChoice
      : dims.find((d) => dimReady(g, d))!;
  const totals = new Map(
    all.slice(Math.max(0, from - 2)).map((m) => [m, total(m, scope)]),
  );
  const monthly = months.map((m) => totals.get(m)!);
  const rolling = months.map((_, i) =>
    period(all.slice(Math.max(0, from + i - 2), from + i + 1), (m) =>
      totals.get(m)!,
    ),
  );
  const current = metric?.value(now);
  const previous = before && metric?.value(before);
  const delta =
    previous && current != null ? 100 * (current / previous - 1) : null;
  const Arrow = delta !== null && delta < 0 ? ArrowDownRight : ArrowUpRight;

  // Settlement, object × peril and module histories are recorded per product.
  // Keep the user's filters intact when inspecting those reports.
  const productPanel = productPanels.includes(id);
  const choices = filters.product?.length
    ? filters.product
    : world.lines.map((_, i) => i);
  const productFrom = range ? Math.max(0, raw.length - range) : 0;
  const productMonths = raw.slice(productFrom);
  const offered = (i: number) =>
    g.products[i] || g.offers.some((o) => o.state === "signed" && o.line === i);
  // Partner policies can remain in force and leave at renewal after a deal ends.
  const line = choices.includes(product)
    ? product
    : (choices.find(offered) ??
      choices.find((i) => productMonths.some((m) => m.l[i])) ??
      choices[0]);
  const shown = productPanel
    ? productMonths
    : id === "radar"
      ? raw.slice(-6)
      : months;
  const focus =
    pickedFocus ??
    (productPanel
      ? blank(line)
      : id === "radar"
        ? blank()
        : filteredFocus(filters));
  const locked =
    id === "radar"
      ? "radar"
      : id === "matrix" || id === "modules"
        ? "mart"
        : null;
  const resetScroll = () => {
    if (dataPane.current) dataPane.current.scrollTop = 0;
  };
  function choose(next: Filters) {
    setFilters(next);
    setFocus(null);
    resetScroll();
  }
  function open(next: string) {
    if (next !== id) setFocus(null);
    setId(next);
    resetScroll();
  }
  const stamp = (m: Month) => tr(monthLabel(m.m, true));
  return (
    <div className="analytics">
      {phone && (
        <button
          className="filterToggle"
          aria-expanded={filterOpen}
          onClick={() => setFilterOpen(!filterOpen)}
        >
          <SlidersHorizontal size={16} />
          {tr("Data room filters")}
          {filtered && (
            <b>{filterDims.filter((d) => filters[d]?.length).length}</b>
          )}
          <span>{tr(ranges.find((item) => item.n === range)!.label)}</span>
          <ChevronDown size={16} />
        </button>
      )}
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

          <label>
            <small>{tr("Period")}</small>
            <select
              aria-label={tr("Period")}
              value={range}
              onChange={(e) => {
                setRange(Number(e.target.value));
                setReported(null);
                resetScroll();
              }}
            >
              {ranges.map((r) => {
                const disabled = r.n !== 12 && !hasFeature(g, "archive");
                return (
                  <option key={r.n} value={r.n} disabled={disabled}>
                    {tr(r.label)}
                    {disabled ? " · " + lockedTitle("archive") : ""}
                  </option>
                );
              })}
            </select>
          </label>
          <button
            type="button"
            className="secondary small resetFilters"
            disabled={!filtered}
            onClick={() => choose({})}
          >
            <RotateCcw size={14} />
            {tr("Clear filters")}
          </button>
        </div>
      </div>
      <div className="vizSplit">
        <section
          className="vizData"
          ref={dataPane}
          aria-label={tr("Charts and tables")}
          tabIndex={0}
        >
          <Questions
            id={id}
            open={open}
            summary={now}
            monthly={monthly}
            rolling={rolling}
          />
          <article
            className="mainReport"
            data-report={id}
            data-product={productPanel ? line : scope}
            data-split={split ? dim : undefined}
          >
            <div className="reportHeadingRow">
              {metric ? (
                <select
                  className="metricTitle"
                  aria-label={tr("Metric")}
                  value={id}
                  onChange={(e) => open(e.target.value)}
                >
                  {metrics.map((m) => (
                    <option key={m.id} value={m.id}>
                      {view === "rank"
                        ? tr(m.label)
                        : tr("{0} per month", tr(m.label))}
                    </option>
                  ))}
                </select>
              ) : (
                <h2>{reportName(id)}</h2>
              )}
              {metric && (
                <div
                  className="viewSwitch"
                  role="group"
                  aria-label={tr("Charts and tables")}
                >
                  {views.map(([key, label, Icon]) => (
                    <button
                      key={key}
                      aria-pressed={key === view}
                      onClick={() => setView(key)}
                    >
                      <Icon size={16} />
                      {tr(label)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p>{tr(descriptions[id])}</p>
            <div className="reportControls">
              {delta !== null && metric && (
                <span>
                  <Arrow size={16} />
                  {pct(Math.abs(delta))}{" "}
                  {tr(
                    "vs {0} in the previous period",
                    format(metric.unit, previous),
                  )}
                </span>
              )}
              {shown.length > 0 && id !== "measures" && (
                <span>
                  <CalendarDays size={15} />
                  {shown.length > 1 &&
                    !(metric?.valuation || id === "active") &&
                    stamp(shown[0]) + " – "}
                  {stamp(shown.at(-1)!)}
                </span>
              )}
              {productPanel && (
                <label>
                  {tr("Report product")}
                  <select
                    value={line}
                    onChange={(e) => {
                      setProduct(Number(e.target.value));
                      setFocus(null);
                    }}
                  >
                    {choices.map((i) => (
                      <option key={i} value={i}>
                        {tr(world.lines[i])}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {split && (
                <label>
                  {tr("Split by")}
                  <select
                    value={dim}
                    onChange={(e) => {
                      if (e.target.value === "peril" && !metric?.claimsOnly)
                        open("claims");
                      setDim(e.target.value as Dim);
                      setFocus(null);
                    }}
                  >
                    {dims.map((d) => (
                      <option key={d} value={d} disabled={!dimReady(g, d)}>
                        {tr(dimLabels[d])}
                        {dimReady(g, d)
                          ? ""
                          : " · " + lockedTitle(dimFeature[d]!)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {productPanel && detailed && (
              <p role="status" className="vizNote amber">
                {tr(
                  "This report and scan cover the whole product. Your other filters are saved.",
                )}
              </p>
            )}
            {id === "radar" && (
              <p className="vizNote">{tr("All products · Last 6 months")}</p>
            )}
            {!productPanel && id !== "radar" && (
              <>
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
              </>
            )}
            {locked && !hasFeature(g, locked) ? (
              <div className="locked">
                <LockKeyhole size={18} />
                <p>{lockedTitle(locked)}</p>
                <button
                  className="secondary small"
                  onClick={() => go(Screen.Research)}
                >
                  {tr("Open research & development")}
                </button>
              </div>
            ) : id === "portfolio" ? (
              <>
                {months.length > 0 && (
                  <KeyFigures
                    now={now}
                    before={before}
                    months={months}
                    prior={prior}
                    scope={scope}
                    filtered={filtered}
                  />
                )}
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
              </>
            ) : id === "radar" ? (
              <Radar
                g={g}
                all={raw}
                open={(f) => {
                  choose(focusFilters(f));
                  setFocus(f);
                  setDim("object");
                  setView("trend");
                  setId("frequency");
                }}
              />
            ) : id === "sizes" ? (
              <ClaimDistribution months={shown} line={line} />
            ) : id === "modules" ? (
              <ModuleResults
                g={g}
                line={line}
                from={productFrom}
                label={tr(ranges.find((r) => r.n === range)!.label)}
              />
            ) : productPanel ? (
              <ProductLab
                key={line}
                panel={id}
                g={g}
                line={line}
                all={raw}
                months={shown}
                focus={focus}
                pick={(f) => setFocus(sameFocus(f, focus) ? null : f)}
                investigate={(peril, from, to) =>
                  setFocus({ ...blank(line), peril }, { from, to })
                }
              />
            ) : (
              <SplitReport
                key={JSON.stringify([dim, filters])}
                g={g}
                hasBusiness={
                  world.lines.some((_, i) => offered(i)) ||
                  raw.some((m) => m.l.some(Boolean))
                }
                all={all}
                from={from}
                scope={scope}
                filters={filters}
                dim={dim}
                id={id}
                metric={metric ?? metrics[0]}
                view={view}
                now={now}
                open={(key) => {
                  setView("trend");
                  open(key);
                }}
                pickedFocus={pickedFocus}
                setFocus={setFocus}
              />
            )}
          </article>
        </section>
        <section className="vizDesk" aria-label={tr("Analyst desk")}>
          <Analysts
            g={g}
            byProvince={split && dim === "province"}
            months={
              reported
                ? raw.filter((m) => m.m >= reported.from && m.m <= reported.to)
                : shown.length
                  ? raw.slice(-shown.length)
                  : []
            }
            reported={reported}
            focus={focus}
            clear={pickedFocus ? () => setFocus(null) : undefined}
            open={(f, d, m, reportMonths) => {
              setProduct(f.line);
              if (d || !choices.includes(f.line)) setFilters(focusFilters(f));
              setFocus(f.segment >= 0 || f.peril >= 0 ? f : null, reportMonths);
              if (d) setDim(d);
              setView("trend");
              if (d && reportMonths) {
                const evidence = raw.filter(
                  (month) =>
                    month.m >= reportMonths.from && month.m <= reportMonths.to,
                );
                const { best } = studyPlan(
                  g,
                  f,
                  period(evidence, (month) => focusVec(month, f)),
                  evidence,
                );
                setId(best?.metric ?? m);
              } else setId(d ? m : "measures");
              resetScroll();
            }}
          />
        </section>
      </div>
    </div>
  );
}
