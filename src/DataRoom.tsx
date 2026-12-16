import { Screen } from "./screens";
import { initiative } from "./engine/initiatives";
import { suggest } from "./engine/recommendations";
import { openPrevention } from "./store";
import { Help } from "./Help";
import { introLine } from "./engine/growth";
import { preventionReview } from "./engine/review";
import { filterDims, matches, unpackKey, groupKey, type Filters, type FilterDim } from "./engine/cohorts";
import { useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FlaskConical,
  LockKeyhole,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useGame, dispatch, city, money, pct, date, go } from "./store";
import { world, type Game } from "./engine/model";
import {
  ALL,
  PORTFOLIOS,
  M,
  buckets,
  costs,
  dimsFor,
  impact,
  matrix,
  metricById,
  metrics,
  monthLabel,
  monthOf,
  filteredMonth, filteredFocus, focusFilters, needsGroups, cellsOf,
  period,
  scorecard,
  timeline,
  blank,
  focusLabel,
  focusVec,
  openAlerts,
  radar,
  runningStudies,
  sameFocus,
  studyMetrics,
  test,
  type Focus,
  type Study,
  type StudyMetric,
  total,
  vectors,
  lineTotal,
  type Dim,
  type Metric,
  type Month,
  type Vec,
} from "./engine/analytics";
import {
  dataDown,
  dimFeature,
  dimReady,
  featureProject,
  focusReady,
  hasFeature,
  outageOf,
  studyDays,
  studySlots,
  partnerWork,
  WAREHOUSE,
  type Feature,
} from "./engine/systems";
import {
  covers,
  lineMeasures,
  measureById,
  perils,
  segments,
  type Measure,
} from "./engine/risk";

// Categorical slots validated against the panel surface (#1c2436), dark mode.
const slots = [
  "#338ced",
  "#e76624",
  "#00a888",
  "#d28e05",
  "#e24d8b",
  "#0aac23",
  "#9887ef",
  "#eb6263",
];
const neutral = "#7d8799";
const colour = (slot: number) => (slot < 0 ? neutral : slots[slot]);
const dimLabels: Record<Dim, string> = {
  product: "Product",
  province: "Province",
  channel: "Channel",
  age: "Age group",
  object: "Object type",
  peril: "Peril",
  partner: "Source book",
};
const ranges = [
  { label: "12 months", n: 12 },
  { label: "24 months", n: 24 },
  { label: "5 years", n: 60 },
  { label: "All", n: 0 },
];
const num = (n: number) => Math.round(n).toLocaleString("en-GB");
function format(unit: Metric["unit"], n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (unit === "money") return money(n);
  if (unit === "pct") return pct(n);
  if (unit === "freq") return n.toFixed(1) + "%";
  return num(n);
}
function tick(unit: Metric["unit"], n: number) {
  const a = Math.abs(n);
  const short =
    a >= 1e6 ? (n / 1e6).toFixed(1) + "M" : a >= 1e4 ? Math.round(n / 1e3) + "k" : a >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(Math.round(n * 10) / 10);
  return unit === "money" ? "€" + short : unit === "pct" || unit === "freq" ? short + "%" : short;
}
const axis = { stroke: "#4a566c", tick: { fill: "#a8b4c8", fontSize: 11 } };
const scopeName = (scope: number) =>
  scope === ALL ? "All products" : scope === PORTFOLIOS ? "Partner portfolios" : world.lines[scope];

type TipProps = {
  active?: boolean;
  label?: unknown;
  payload?: ReadonlyArray<{ name?: unknown; value?: unknown; color?: string }>;
};
function Tip({ active, payload, label, unit, sum }: TipProps & { unit: Metric["unit"]; sum: boolean }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value !== null && p.value !== undefined);
  const totalValue = rows.reduce((s, p) => s + Number(p.value), 0);
  return (
    <div className="vizTip">
      <b>{String(label)}</b>
      {[...rows].reverse().map((p) => (
        <div key={String(p.name)}>
          <i style={{ background: p.color }} />
          <span>{String(p.name)}</span>
          <strong>{format(unit, Number(p.value))}</strong>
        </div>
      ))}
      {sum && rows.length > 1 && (
        <div className="tipTotal">
          <span>Total</span>
          <strong>{format(unit, totalValue)}</strong>
        </div>
      )}
    </div>
  );
}
function Legend({
  items,
  hidden,
  toggle,
}: {
  items: { key: string; label: string; slot: number }[];
  hidden: string[];
  toggle?: (key: string) => void;
}) {
  if (items.length < 2) return null;
  return (
    <div className="vizLegend">
      {items.map((b) => (
        <button
          key={b.key}
          type="button"
          aria-pressed={!hidden.includes(b.key)}
          disabled={!toggle}
          className={hidden.includes(b.key) ? "off" : ""}
          onClick={() => toggle?.(b.key)}
        >
          <i style={{ background: colour(b.slot) }} />
          {b.label}
        </button>
      ))}
    </div>
  );
}

function markers(g: Game, line: number, months: Month[], filters: Filters = {}) {
  const shown = new Set(months.map((m) => m.m));
  const byMonth = new Map<number, string[]>();
  for (const e of g.measureLog) {
    if (line >= 0 && e.line !== line) continue;
    const m = monthOf(Math.max(1, e.day));
    if (!shown.has(m)) continue;
    const name = measureById.get(e.id)?.name ?? e.id;
    byMonth.set(m, [...(byMonth.get(m) ?? []), (e.on ? "+ " : "− ") + name]);
  }
  for (const r of g.prevention) {
    const x = initiative[r.key];
    if (
      !r.launched ||
      (line >= 0 && (!x.targets[line] || (r.line >= 0 && r.line !== line)))
    )
      continue;
    if (
      filters.product?.length &&
      !filters.product.some((l) => x.targets[l] && (r.line < 0 || r.line === l))
    )
      continue;
    if (
      r.area >= 0 &&
      filters.province?.length &&
      !filters.province.includes(r.area)
    )
      continue;
    if (
      r.source >= 0 &&
      filters.partner?.length &&
      !filters.partner.includes(r.source)
    )
      continue;
    for (const day of r.finished ? [r.start, r.end] : [r.start]) {
      const m = monthOf(day);
      if (shown.has(m))
        byMonth.set(m, [
          ...(byMonth.get(m) ?? []),
          (day === r.start ? "Start " : "End ") + x.name,
        ]);
    }
  }
  return [...byMonth].map(([m, names]) => ({
    x: monthLabel(m) + (months.find((row) => row.m === m)?.live ? " ·" : ""),
    names,
  }));
}
function Markers({ list }: { list: { x: string; names: string[] }[] }) {
  return (
    <>
      {list.map((r) => (
        <ReferenceLine
          key={r.x}
          x={r.x}
          stroke="#f2b33d"
          strokeWidth={1.5}
          label={{
            value:
              r.names.length > 1
                ? r.names.length + " changes"
                : r.names[0].length > 34
                  ? r.names[0].slice(0, 33) + "…"
                  : r.names[0],
            position: "insideTopLeft",
            fill: "#f2b33d",
            fontSize: 10,
          }}
        />
      ))}
    </>
  );
}

function TrendChart({
  data,
  series,
  metric,
  hidden,
  marks,
  height = 300,
  picked,
  onPick,
}: {
  data: Record<string, number | string | null>[];
  series: { key: string; label: string; slot: number }[];
  metric: Metric;
  hidden: string[];
  marks: { x: string; names: string[] }[];
  height?: number;
  picked?: string;
  onPick?: (key: string) => void;
}) {
  const dim = (key: string) => (picked && picked !== key ? 0.35 : 1);
  const visible = series.filter((s) => !hidden.includes(s.key));
  const common = (
    <>
      <CartesianGrid vertical={false} stroke="#2b3549" />
      <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
      <YAxis {...axis} width={58} tickFormatter={(n) => tick(metric.unit, n)} />
      <Tooltip
        cursor={metric.stack ? { fill: "#ffffff10" } : { stroke: "#a8b4c8", strokeWidth: 1 }}
        content={(p) => <Tip {...(p as TipProps)} unit={metric.unit} sum={metric.stack} />}
      />
      <Markers list={marks} />
    </>
  );
  return (
    <div className="vizChart" style={{ height }}>
      <ResponsiveContainer>
        {metric.stack ? (
          <BarChart data={data} margin={{ top: 14, right: 8, left: 0, bottom: 0 }} barCategoryGap="18%">
            {common}
            {visible.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId="a"
                fill={colour(s.slot)}
                fillOpacity={dim(s.key)}
                stroke="#1c2436"
                strokeWidth={1}
                radius={i === visible.length - 1 ? [3, 3, 0, 0] : 0}
                isAnimationActive={false}
                cursor={onPick ? "pointer" : undefined}
                onClick={onPick ? () => onPick(s.key) : undefined}
              />
            ))}
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ top: 14, right: 12, left: 0, bottom: 0 }}>
            {common}
            {visible.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stroke={colour(s.slot)}
                strokeOpacity={dim(s.key)}
                strokeWidth={picked === s.key ? 3 : 2}
                dot={false}
                activeDot={{ r: 4, stroke: "#1c2436", strokeWidth: 2 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function Kpi({ label, value, note, delta, good }: { label: string; value: string; note?: string; delta?: number | null; good?: "up" | "down" }) {
  const better = delta === null || delta === undefined ? null : good === "up" ? delta > 0 : delta < 0;
  return (
    <div className="kpi">
      <small>{label}</small>
      <strong>{value}</strong>
      {delta !== null && delta !== undefined && Number.isFinite(delta) ? (
        <span className={Math.abs(delta) < 0.5 ? "" : better ? "good" : "bad"}>
          {delta >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
          {Math.abs(delta).toFixed(1)}% vs prior period
        </span>
      ) : (
        note && <span>{note}</span>
      )}
    </div>
  );
}

function Box({ title, aside, children, className = "" }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={"box " + className}>
      <div className="vizHead">
        <h3>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

// Without the data warehouse there is nothing to show until it is back.
export function DataRoom() {
  const g = useGame(),
    outage = outageOf(g, WAREHOUSE);
  if (!dataDown(g) || !outage) return <Room />;
  return (
    <Box title="The data room is offline">
      <div className="locked">
        <TriangleAlert size={18} className="amber" />
        <p>
          Reports, alerts and studies paused until around {date(outage.end - 1)}. Recording continues.
        </p>
        <button type="button" className="secondary small" onClick={() => go(Screen.Research)}>
          Open research & development
        </button>
      </div>
    </Box>
  );
}
const lockedTitle = (f: Feature) => "Needs the project " + featureProject(f).name;

function FilterPicker({ g, dim, selected, change }: {
  g: Game;
  dim: FilterDim;
  selected: number[];
  change: (values: number[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const items = buckets(ALL, dim);
  const ready = dimReady(g, dim);
  const label = dimLabels[dim];
  const names = selected.map(i => items[i].label).join(", ");
  return (
    <div className="roomPicker"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={e => {
        if (e.key === "Escape") {
          setOpen(false);
          e.currentTarget.querySelector("button")?.focus();
        }
      }}>
      <small>{label}</small>
      <button type="button" className="pickerValue" aria-expanded={open}
        aria-label={label + ", " + (names || "All")} disabled={!ready}
        title={ready ? names || "All" : lockedTitle(dimFeature[dim]!)}
        data-active={!!selected.length} onClick={() => setOpen(!open)}>
        {!ready && <LockKeyhole size={13} />}
        <span>{names || "All"}</span><ChevronDown size={14} />
      </button>
      {open && <div className="pickerOptions" role="group" aria-label={label}
        onMouseDown={e => { if (e.target instanceof HTMLLabelElement) e.preventDefault(); }}>
        <button type="button" className="link" onClick={() => change([])}>All {label.toLowerCase()}s</button>
        {dim === "partner" && <button type="button" className="link"
          onClick={() => change(items.slice(1).map(b => b.slot))}>Partner portfolios</button>}
        {items.map(({slot, label}) => (
          <label key={slot}>
            <input type="checkbox" checked={selected.includes(slot)} onChange={() => {
              const next = selected.includes(slot) ? selected.filter(i => i !== slot) : [...selected, slot].sort((a,b) => a-b);
              change(next.length === items.length ? [] : next);
            }} />
            {label}
          </label>
        ))}
      </div>}
    </div>
  );
}

function Room() {
  const g = useGame();
  const [filters, setFilters] = useState<Filters>({}),
    [dimChoice, setDim] = useState<Dim>("product"),
    [metricId, setMetric] = useState("earned"),
    [range, setRange] = useState(12),
    [hidden, setHidden] = useState<string[]>([]),
    [table, showTable] = useState(false),
    [pickedFocus, setFocus] = useState<Focus | null>(null);
  const raw = timeline(g);
  const detailed = needsGroups(filters);
  const filtered = detailed || !!filters.product?.length;
  const scope = filters.product?.length === 1 ? filters.product[0] : ALL;
  const lineScope = scope !== ALL && !detailed;
  const title = filtered ? focusLabel(filteredFocus(filters)) : scopeName(ALL);
  // Only the open month changes on each tick.
  const closed = useMemo(() => g.months.map(m => filteredMonth(m, filters))
    .filter((m): m is Month => !!m), [g.months, g.months.length, filters]);
  const live = filteredMonth(raw.at(-1)!, filters);
  const all = live ? [...closed, live] : closed;
  const from = range ? Math.max(0, all.length - range) : 0;
  const months = all.slice(from),
    prior = range && from >= range ? all.slice(from - range, from) : [];
  const dims = lineScope ? dimsFor(scope) : dimsFor(ALL);
  const dim = dims.includes(dimChoice) && dimReady(g, dimChoice) ? dimChoice : dims.find(d => dimReady(g, d))!;
  const metric0 = metricById(metricId),
    metric = dim === "peril" && !metric0.claimsOnly ? metricById("claims") : metric0;
  const split = new Map(all.slice(Math.max(0, from - 2)).map(m => [m, vectors(m, scope, dim)]));
  const series = buckets(scope, dim)
    .map((b, i) => ({ ...b, i }))
    .filter(b => {
      if (dim === "object" || dim === "peril") return true;
      if (filters[dim]?.length && !filters[dim]!.includes(b.slot)) return false;
      return dim !== "partner" || months.some(m => split.get(m)![b.i].some(Boolean));
    });
  const focus = pickedFocus ?? filteredFocus(filters);
  const selectedFocus = (slot: number) => dim === "object" || dim === "peril"
    ? { ...blank(scope), [dim === "object" ? "segment" : "peril"]: slot }
    : filteredFocus({ ...filters, [dim]: [slot] });
  const picked = pickedFocus ? series.find(b => sameFocus(selectedFocus(b.slot), focus))?.key : undefined;
  const pick = (key: string) => {
    const b = series.find(x => x.key === key);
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
      label: monthLabel(m.m) + (m.live ? " ·" : ""),
    };
    const window = metric.stack ? [m] : all.slice(Math.max(0, from + j - 2), from + j + 1);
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
  const combinedNow = now[M.earned] ? (100 * (now[M.claimed] + spend)) / now[M.earned] : null,
    combinedBefore = before?.[M.earned] ? (100 * (before[M.claimed] + spendBefore)) / before[M.earned] : null;
  const marks = markers(
    g,
    scope >= 0 && scope < PORTFOLIOS ? scope : -1,
    months,
    filters,
  );
  const sold = g.products.some(Boolean) || g.offers.some((o) => o.state === "signed");

  return (
    <div className="analytics">
      <div className="vizFilters" role="toolbar" aria-label="Data room filters">
        <div className="roomFilters">
          {filterDims.map(d => <FilterPicker key={d} g={g} dim={d} selected={filters[d] ?? []}
            change={values => choose({ ...filters, [d]: values })} />)}
          <button type="button" className="secondary small" disabled={!filtered} onClick={() => choose({})}>Clear filters</button>
        </div>
        <label>
          <small>Metric</small>
          <select aria-label="Metric" value={metric.id} onChange={(e) => setMetric(e.target.value)}>
            {metrics
              .filter((m) => dim !== "peril" || m.claimsOnly)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
          </select>
        </label>
        <div className="segmented" role="group" aria-label="Split by">
          <small>Split by</small>
          <div>
            {dims.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={d === dim}
                disabled={!dimReady(g, d)}
                title={dimReady(g, d) ? undefined : lockedTitle(dimFeature[d]!)}
                onClick={() => {
                  setDim(d);
                  setHidden([]);
                  setFocus(null);
                }}
              >
                {!dimReady(g, d) && <LockKeyhole size={11} />}
                {dimLabels[d]}
              </button>
            ))}
          </div>
        </div>
        <div className="segmented" role="group" aria-label="Period">
          <small>Period</small>
          <div>
            {ranges.map((r) => (
              <button
                key={r.label}
                type="button"
                aria-pressed={range === r.n}
                disabled={r.n !== 12 && !hasFeature(g, "archive")}
                title={r.n !== 12 && !hasFeature(g, "archive") ? lockedTitle("archive") : undefined}
                onClick={() => setRange(r.n)}
              >
                {r.n !== 12 && !hasFeature(g, "archive") && <LockKeyhole size={11} />}
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {all.length < raw.length && <p className="vizNote" role="status">
        {all.length ? "Detailed history starts in " + monthLabel(all[0].m, true) + ". Earlier months are excluded."
          : "Detailed history starts next month. Clear demographic and source filters to see older totals."}
      </p>}
      {filtered && now[M.exposure] > 0 && now[M.claims] < 8 &&
        <p className="vizNote amber">Fewer than eight claims in this selection. Ratios may be unstable and analysts need more claims.</p>}
      {months.length > 0 && <section className="kpis" aria-label="Key figures">
        <Kpi label="Policies in force" value={num(now[M.active])} note={filtered ? "Selected policies" : "All products and books"} />
        <Kpi label="Earned premium" value={money(now[M.earned])} delta={change((v) => v[M.earned])} good="up" />
        <Kpi label="Claims reported" value={num(now[M.claims])} delta={change((v) => v[M.claims])} good="down" />
        <Kpi label="Claim frequency" value={format("freq", freq(now))} note="Claims per policy-year" delta={change(freq)} good="down" />
        <Kpi label="Average claim" value={format("money", sev(now))} delta={change(sev)} good="down" />
        <Kpi label="Loss ratio" value={format("pct", loss(now))} delta={change(loss)} good="down" />
        <Kpi label="Costs allocated" value={money(spend)} note={filtered ? "Share of company costs" : "All operating costs"} />
        <Kpi
          label="Combined ratio"
          value={format("pct", combinedNow)}
          delta={combinedNow !== null && combinedBefore ? 100 * (combinedNow / combinedBefore - 1) : null}
          good="down"
        />
      </section>}

      <Box
        title={metric.label + " per month · " + title}
        aside={
          <button type="button" className="secondary small" aria-pressed={table} onClick={() => showTable(!table)}>
            {table ? "Show chart" : "Show table"}
          </button>
        }
      >
        <Legend
          items={series}
          hidden={hidden}
          toggle={(key) => setHidden(hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key])}
        />
        {!sold ? (
          <p>Launch a product and advance time to see monthly results.</p>
        ) : !months.length ? (
          <p>Monthly figures will appear when detailed recording begins.</p>
        ) : !now.some(Boolean) ? (
          <p role="status">No matching activity in this period. Try a wider selection.</p>
        ) : table ? (
          <div className="table vizTable">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  {series.map((s) => (
                    <th key={s.key}>{s.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...data].reverse().map((r) => (
                  <tr key={String(r.label)}>
                    <td>{r.label}</td>
                    {series.map((s) => (
                      <td key={s.key}>{format(metric.unit, r[s.key] as number | null)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <TrendChart data={data} series={series} metric={metric} hidden={hidden} marks={marks} picked={picked} onPick={pick} />
        )}
        <p className="vizNote">
          {metric.stack ? "Stacked by " : "Rolling 3 months by "}{dimLabels[dim].toLowerCase()} · Select a series to investigate
          <Help label="chart legend">Select a legend entry to hide it. Gold lines mark risk measure changes. A dot marks the current month.
            Claims use reported dates and values. Frequency is claims per policy-year. Split by source book to isolate partners.</Help>
        </p>
      </Box>

      <div className="vizSplit">
        <Scorecard all={all} from={from} scope={scope} pick={(line, partner) =>
          choose({ ...filters, product: [line], ...(partner >= 0 ? { partner: [partner + 1] } : {}) })} />
        <Analysts
          g={g}
          months={months.length ? raw.slice(-months.length) : []}
          focus={focus}
          clear={pickedFocus ? () => setFocus(null) : undefined}
          open={(f, d, m) => {
            setFilters(focusFilters(f));
            setHidden([]);
            setFocus(f.segment >= 0 || f.peril >= 0 ? f : null);
            if (d) setDim(d);
            setMetric(m);
          }}
        />
      </div>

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

      {lineScope && <ProductLab key={scope} g={g} line={scope} all={raw} months={raw.slice(from)} focus={focus} pick={(f) => setFocus(focus && sameFocus(f, focus) ? null : f)} />}
      <Register key={JSON.stringify(filters)} g={g} scope={scope} filters={filters} />
    </div>
  );
}

function Radar({ g, all, open }: { g: Game; all: Month[]; open: (f: Focus) => void }) {
  const list = radar(g, all);
  return (
    <Box title="Trend radar" className="signals radar">
      {list.length ? (
        <ul className="alertList">
          {list.map((x) => (
            <li key={focusLabel(x.focus)}>
              <button type="button" onClick={() => open(x.focus)}>
                <span className="signalTitle">
                  <TriangleAlert size={15} className={x.significant ? "bad" : "amber"} />
                  <b>{focusLabel(x.focus)}</b>
                  <em>
                    {x.ratio.toFixed(2)}× the claims priced in · {x.significant ? "strong signal" : "early signal"}
                  </em>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>No object type or peril runs above its pricing basis.</p>
      )}
      <p className="vizNote">
        Last 6 months · All products · Select a signal to investigate. Early results may be random.
      </p>
    </Box>
  );
}

function Scorecard({ all, from, pick, scope }: { all: Month[]; from: number; pick: (line: number, partner: number) => void; scope: number }) {
  const { rows, total: sum } = scorecard(all, from);
  const f = metricById("frequency").value,
    s = metricById("severity").value,
    l = metricById("loss").value,
    p = metricById("premium").value;
  const line = (r: (typeof rows)[number], isTotal = false) => {
    const combined = r.v[M.earned] ? (100 * (r.v[M.claimed] + r.costs)) / r.v[M.earned] : null;
    const active = r.v[M.active];
    const picked = !isTotal && (r.partner < 0 ? r.scope === scope : scope === PORTFOLIOS);
    return (
      <tr key={r.key} className={(isTotal ? "total " : "") + (picked ? "picked" : "")}>
        <td>
          {isTotal ? (
            <b>{r.label}</b>
          ) : (
            <button type="button" onClick={() => pick(r.partner >= 0 ? world.partners[r.partner].line : r.scope, r.partner)}>
              {r.partner >= 0 && <i className="swatch" style={{ background: neutral }} />}
              {r.partner < 0 && <i className="swatch" style={{ background: slots[r.scope] }} />}
              {r.label}
              <ChevronRight size={13} />
            </button>
          )}
        </td>
        <td>{num(active)}</td>
        <td>{money(r.v[M.earned])}</td>
        <td>{format("money", p(r.v))}</td>
        <td>{num(r.v[M.claims])}</td>
        <td>{format("freq", f(r.v))}</td>
        <td>
          {r.change === null ? (
            <em>—</em>
          ) : (
            <span className={r.change > 15 ? "bad" : r.change < -15 ? "good" : ""}>
              {r.change > 0 ? "+" : ""}
              {r.change.toFixed(0)}%
            </span>
          )}
        </td>
        <td>{format("money", s(r.v))}</td>
        <td className={(l(r.v) ?? 0) > 85 ? "bad" : ""}>{format("pct", l(r.v))}</td>
        <td>{money(r.costs)}</td>
        <td className={combined !== null && combined > 100 ? "bad" : combined !== null ? "good" : ""}>{format("pct", combined)}</td>
      </tr>
    );
  };
  return (
    <Box title="Portfolio scorecard" className="scorecard">
      <div className="table pinnedTable">
        <table>
          <thead>
            <tr>
              {["Product", "In force", "Earned premium", "Avg premium", "Claims", "Claim freq.", "Freq. trend", "Avg claim", "Loss ratio", "Costs", "Combined"].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => line(r))}
            {rows.length > 0 && line(sum, true)}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>No policies yet in this period.</p>}
      <p className="vizNote">
        Select a row to filter. For object and peril details, select only one product.
        <Help label="scorecard">Frequency compares the last 3 months with the previous 12. Partner rows count toward product totals. Commission goes to the partner book and other costs follow policy-days.</Help>
      </p>
    </Box>
  );
}

const kindText: Record<string, string> = {
  intro: "First review complete",
  cause: "Root cause found",
  deeper: "Dig deeper",
  event: "Passing event",
  noise: "Normal variation",
  spread: "Spread across products",
  partner: "Partner book",
  selection: "Selection reviewed",
};

function Analysts({
  g,
  months,
  focus,
  clear,
  open,
}: {
  g: Game;
  months: Month[];
  focus: Focus | null;
  clear?: () => void;
  open: (f: Focus, dim: Dim | undefined, metric: StudyMetric) => void;
}) {
  const analysts = g.teams[3].count,
    running = runningStudies(g),
    slots = studySlots(g),
    days = studyDays(g);
  if (!analysts)
    return (
      <Box title="Analyst desk" className="signals analysts">
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            Hire an actuarial / data analyst. Analysts compare claims with your pricing basis, study the areas you point out and find the risk measures that fix them.
          </p>
          <button type="button" className="secondary small" onClick={() => go(Screen.Workforce)}>
            Open workforce
          </button>
        </div>
      </Box>
    );
  const v = focus && months.length ? period(months, (m) => focusVec(m, focus)) : null;
  const alerts = openAlerts(g);
  const draft =
    focus &&
    v &&
    suggest(
      g,
      focus,
      (test(v, "severity")?.ratio ?? 0) > (test(v, "frequency")?.ratio ?? 0)
        ? "severity"
        : "frequency",
    );
  const reports = g.studies.filter((x) => x.done).slice(-5).reverse();
  const starter = introLine(g);
  const busy = running.length >= slots,
    broke = g.cash < g.p.studyFee;
  return (
    <Box title="Analyst desk" className="signals analysts" aside={<small>{Math.min(running.length, slots)}/{slots} studies running{running.length > slots && ` · ${running.length - slots} paused until staffed`}</small>}>
      {partnerWork(g)>0 && <p className="muted">Study slots reserved for partner analysis · {partnerWork(g)}</p>}
      {starter >= 0 && (
        <section className="decisionPreview">
          <strong>First review · {world.lines[starter]}</strong>
          <p>Review your largest active product and unlock proof of purchase. You can apply it in Risk measures when the report arrives.</p>
          <button type="button" className="primary small" disabled={busy || broke}
            onClick={() => dispatch({kind:"study", intro:true, focus:blank(starter), metric:"frequency", from:0, to:monthOf(g.day)})}>
            {busy ? "Analysts busy" : broke ? "Insufficient cash" : "Start review"} · {days} days · {money(g.p.studyFee)}
          </button>
        </section>
      )}
      <section className="studyFocus" aria-label="Selected area">
        <span className="focusLabel">
          <Crosshair size={15} />
          {focus ? <b>{focusLabel(focus)}</b> : <b>Split a product by source book to study a partner</b>}
          {clear && (
            <button type="button" className="link" onClick={clear}>
              Clear
            </button>
          )}
        </span>
        <p className="vizNote">
          {months.length ? monthLabel(months[0].m) + " – " + monthLabel(months.at(-1)!.m) : ""} · Select a bar, a line or a matrix cell to point the analysts at it.
          {" "}Expected claims account for regular seasonal changes. Catastrophes and emerging risks can still push losses above expectations.
        </p>
        {draft && (
          <button className="secondary small" onClick={() => openPrevention(draft)}>
            Create campaign · {initiative[draft.key].name}
          </button>
        )}
        {focus && v && (
          <ul className="tests">
            {studyMetrics.map((sm) => {
              const t = test(v, sm.id),
                busyHere = running.find((x) => x.metric === sm.id && sameFocus(x.focus, focus));
              const fmt = (n: number) => (sm.id === "severity" ? money(n) : sm.id === "loss" ? pct(n) : n.toFixed(1) + "%");
              return (
                <li key={sm.id} className={t?.significant ? "hot" : ""}>
                  <span>
                    <b>{sm.label}</b>
                    {t ? (
                      <em>
                        {fmt(t.value)} against {fmt(t.expected)} priced · {t.ratio.toFixed(2)}×
                      </em>
                    ) : (
                      <em>Too few claims to judge</em>
                    )}
                  </span>
                  {busyHere ? (
                    <small className="amber">Study due {date(busyHere.due)}</small>
                  ) : v[M.claims] < 8 ? (
                    <small>Need 8 claims</small>
                  ) : t?.significant ? (
                    <button
                      type="button"
                      className="primary small"
                      disabled={busy || broke}
                      title={busy ? "Analysts have no time for another study" : broke ? "Not enough cash" : undefined}
                      onClick={() =>
                        dispatch({
                          kind: "study",
                          focus,
                          metric: sm.id,
                          from: months[0].m,
                          to: months.at(-1)!.m,
                        })
                      }
                    >
                      <FlaskConical size={13} /> {sm.question}
                    </button>
                  ) : (
                    t && <small className="good">Within normal range</small>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="vizNote">
          Study · ~{days} days · {money(g.p.studyFee)} · Requires results well above the pricing basis.
        </p>
      </section>

      {alerts.length > 0 && (
        <section aria-label="Alerts">
          <h4>Portfolio alerts · last 6 months</h4>
          <ul className="alertList">
            {alerts.slice(0, 4).map((x) => (
              <li key={x.line + x.metric}>
                <button type="button" onClick={() => open(blank(x.line), "object", x.metric === "loss" ? "loss" : x.metric)}>
                  <span className="signalTitle">
                    <TriangleAlert size={15} className="amber" />
                    <b>{world.lines[x.line]}</b>
                    <em>{studyMetrics.find((m) => m.id === x.metric)!.label} {x.ratio.toFixed(2)}×</em>
                  </span>
                </button>
                <button className="secondary small" onClick={() => openPrevention(suggest(g, blank(x.line), x.metric)!)}>
                  Create campaign
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(running.length > 0 || reports.length > 0) && (
        <section aria-label="Reports">
          <h4>Reports</h4>
          <ul className="reports">
            {running.map((x) => (
              <li key={x.id}>
                <span className="signalTitle">
                  <FlaskConical size={15} className="amber" />
                  <b>{focusLabel(x.focus)}</b>
                </span>
                <span>
                  {x.intro ? "First review" : studyMetrics.find((m) => m.id === x.metric)!.question} · due {date(x.due)}
                </span>
                <progress max={x.due - x.day} value={g.day - x.day} />
              </li>
            ))}
            {reports.map((x) => (
              <Report key={x.id} x={x} open={open} ready={!x.result?.next || focusReady(g, x.result.next)} />
            ))}
          </ul>
        </section>
      )}
    </Box>
  );
}

function Report({ x, open, ready }: { x: Study; ready: boolean; open: (f: Focus, dim: Dim | undefined, metric: StudyMetric) => void }) {
  const r = x.result!;
  return (
    <li className={"report " + r.kind}>
      <span className="signalTitle">
        {r.kind === "cause" ? <ShieldCheck size={15} className="good" /> : r.kind === "deeper" ? <Search size={15} className="amber" /> : <ChevronRight size={15} />}
        <b>{r.kind === "cause" && !r.measures.length ? "Cause found · reprice" : kindText[r.kind]}</b>
        <em>{focusLabel(x.focus)}</em>
      </span>
      <span>{r.text}</span>
      {r.measures.length > 0 && (
        <span className="chips">
          {r.measures.map((id) => (
            <span key={id}>{measureById.get(id)?.name}</span>
          ))}
        </span>
      )}
      {r.kind === "deeper" && r.next && (
        <button type="button" className="secondary small" disabled={!ready} onClick={() => open(r.next!, r.dim, x.metric)}>
          {ready ? "Follow the lead" : "Needs the " + featureProject("mart").name.toLowerCase()}{" "}
          {ready ? <ChevronRight size={13} /> : <LockKeyhole size={13} />}
        </button>
      )}
      {r.measures.length > 0 && (
        <button type="button" className="secondary small" onClick={() => open(blank(x.focus.line), undefined, x.metric)}>
          Review measures <ChevronRight size={13} />
        </button>
      )}
    </li>
  );
}

function ProductLab({
  g,
  line,
  all,
  months,
  focus,
  pick,
}: {
  g: Game;
  line: number;
  all: Month[];
  months: Month[];
  focus: Focus | null;
  pick: (f: Focus) => void;
}) {
  const freq = metricById("frequency"),
    sev = metricById("severity");
  const perilSeries = perils[line].map((label, i) => ({ key: "k" + i, label, slot: i }));
  const marks = markers(g, line, months);
  const data = months.map((m, i) => {
    const row: Record<string, number | string | null> = { label: monthLabel(m.m) + (m.live ? " ·" : "") };
    const window = months.slice(Math.max(0, i - 2), i + 1);
    vectors(m, line, "peril").forEach((v, k) => (row["k" + k] = freq.value(v)));
    perils[line].forEach((_, k) => {
      const v = period(window, (x) => vectors(x, line, "peril")[k]);
      row["s" + k] = v[M.claims] >= 1 ? sev.value(v) : null;
    });
    return row;
  });
  const sevSeries = perilSeries.map((s, k) => ({ ...s, key: "s" + k }));
  const grid = matrix(months, line);
  const at = (segment: number, peril: number) => ({ ...blank(line), segment, peril });
  const isPicked = (f: Focus) => !!focus && sameFocus(f, focus);
  const lineTotalV = period(months, (m) => lineTotal(m, line));
  if (!hasFeature(g, "mart"))
    return (
      <>
        <Box title={world.lines[line] + " · Claims by object type and peril"}>
          <div className="locked">
            <LockKeyhole size={18} />
            <p>
              Unlock {featureProject("mart").name} for object and peril analysis.
            </p>
            <button type="button" className="secondary small" onClick={() => go(Screen.Research)}>
              Open research & development
            </button>
          </div>
        </Box>
        <Measures g={g} line={line} all={all} />
      </>
    );
  return (
    <>
      <div className="vizPair">
        <Box title={world.lines[line] + " · Claim frequency by peril"}>
          <Legend items={perilSeries} hidden={[]} />
          <TrendChart data={data} series={perilSeries} metric={{ ...freq, stack: true }} hidden={[]} marks={marks} height={240} />
          <p className="vizNote">Stacked: the bar height is the total claim frequency for the month.</p>
        </Box>
        <Box title={world.lines[line] + " · Average claim by peril"}>
          <Legend items={sevSeries} hidden={[]} />
          <TrendChart data={data} series={sevSeries} metric={sev} hidden={[]} marks={marks} height={240} />
          <p className="vizNote">Rolling three months, so single large claims do not dominate.</p>
        </Box>
      </div>
      <Box title={world.lines[line] + " · Object type × peril"} className="matrixBox">
        <div className="table matrix">
          <table>
            <thead>
              <tr>
                <th>Object type</th>
                <th>Policy-years</th>
                {perils[line].map((p, k) => (
                  <th key={p} className={isPicked(at(-1, k)) ? "picked" : ""}>
                    <button type="button" className="rowPick" onClick={() => pick(at(-1, k))}>
                      {p}
                    </button>
                  </th>
                ))}
                <th>All perils</th>
                <th>Loss ratio</th>
              </tr>
            </thead>
            <tbody>
              {grid.map((r, sg) => {
                const exposure = r.all[M.exposure];
                const cell = (v: Vec, f: Focus, key: string) => {
                  // Shade by claims against the pricing basis, once there is enough to see.
                  const rel = v[M.expClaims] > 0 ? v[M.claims] / v[M.expClaims] : 1;
                  const shade =
                    v[M.claims] < 3
                      ? undefined
                      : rel > 1.15
                        ? `rgba(235, 98, 99, ${Math.min(0.55, (rel - 1) * 0.35)})`
                        : rel < 0.85
                          ? `rgba(51, 140, 237, ${Math.min(0.45, (1 - rel) * 0.6)})`
                          : undefined;
                  return (
                    <td key={key} style={{ background: shade }} className={isPicked(f) ? "picked" : ""}>
                      <button type="button" onClick={() => pick(f)} title={rel.toFixed(2) + "× the claims priced in · select to point the analysts here"}>
                        <b>{exposure ? ((100 * v[M.claims]) / exposure).toFixed(1) + "%" : "—"}</b>
                        <span>
                          {num(v[M.claims])} · {v[M.claims] ? money(v[M.claimed] / v[M.claims]) : "—"}
                        </span>
                      </button>
                    </td>
                  );
                };
                return (
                  <tr key={r.label}>
                    <td className={isPicked(at(sg, -1)) ? "picked" : ""}>
                      <button type="button" className="rowPick" onClick={() => pick(at(sg, -1))}>
                        {r.label}
                      </button>
                    </td>
                    <td>{exposure.toFixed(0)}</td>
                    {r.cells.map((c, k) => cell(c, at(sg, k), "k" + k))}
                    {cell(r.all, at(sg, -1), "all")}
                    <td className={r.all[M.earned] && (100 * r.all[M.claimed]) / r.all[M.earned] > 85 ? "bad" : ""}>
                      {r.all[M.earned] ? pct((100 * r.all[M.claimed]) / r.all[M.earned]) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="vizNote">
          Red above pricing · Blue below · Select a cell to investigate.
          <Help label="matrix cells">Each cell shows frequency, claim count and average claim. Select an object type or peril to investigate the whole group.</Help>{" "}
          Line total {num(lineTotalV[M.claims])} claims over {lineTotalV[M.exposure].toFixed(0)} policy-years.
        </p>
      </Box>
      <Measures g={g} line={line} all={all} />
    </>
  );
}

function Measures({ g, line, all }: { g: Game; line: number; all: Month[] }) {
  const product = g.products[line],
    chosen = product?.measures ?? [];
  // Adoption counts only the object types a measure applies to.
  const review = preventionReview(g, line);
  const eligible = new Map<string, number>(),
    adopted = new Map<string, number>();
  const catalogue = lineMeasures(line),
    list = catalogue.filter((m) => g.unlocked.includes(m.id) || chosen.includes(m.id)),
    hidden = catalogue.length - list.length;
  for (const id of g.book) {
    const a = g.agents[id];
    if (a.line !== line) continue;
    const terms = g.contracts[id]?.measures ?? [];
    for (const m of list) {
      if (!covers(m, line, a.segment)) continue;
      eligible.set(m.id, (eligible.get(m.id) ?? 0) + a.count);
      if (terms.includes(m.id)) adopted.set(m.id, (adopted.get(m.id) ?? 0) + a.count);
    }
  }
  function toggle(m: Measure) {
    if (!product) return;
    const measures = chosen.includes(m.id) ? chosen.filter((x) => x !== m.id) : [...chosen, m.id];
    dispatch({ kind: "product", line, value: { ...product, measures } });
  }
  return (
    <Box title={world.lines[line] + " · Risk measures"} className="measures">
      <p>
        New policies apply measures immediately. Existing policies switch at renewal.
        {!product && " Put the product on sale to change its terms."}
      </p>
      {review.groups.size > 0 && (
        <section className="decisionPreview">
          <strong>Estimated losses avoided · last {review.quarters} completed {review.quarters === 1 ? "quarter" : "quarters"}</strong>
          {[...review.groups].map(([key, amount]) => (
            <p key={key}>{key.split(",").map(id => measureById.get(id)?.name).join(" + ")} · {money(amount)}</p>
          ))}
          <small>Based on insured risks sampled with and without prevention, before device costs. Combined measures share one estimate.</small>
        </section>
      )}
      {!list.length && (
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            Investigate high claims to unlock measures for {world.lines[line].toLowerCase()}.
          </p>
        </div>
      )}
      <div className="measureGrid">
        {list.map((m) => {
          const on = chosen.includes(m.id),
            est = impact(all, m),
            since = [...g.measureLog].reverse().find((e) => e.id === m.id && e.on);
          const base = eligible.get(m.id) ?? 0,
            share = base ? (100 * (adopted.get(m.id) ?? 0)) / base : 0;
          const effects = m.effects
            ? m.effects
            : m.exclude
            ? ["Declines " + m.segments.join(", ").toLowerCase()]
            : [
                m.freq < 1 && m.peril + " frequency −" + Math.round(100 * (1 - m.freq)) + "%",
                m.sev < 1 && m.peril + " claim size −" + Math.round(100 * (1 - m.sev)) + "%",
                m.demand < 1 && "Demand −" + Math.round(100 * (1 - m.demand)) + "%",
                m.cost > 0 && money(m.cost) + " per policy a year",
              ].filter(Boolean);
          return (
            <article key={m.id} className={on ? "on" : ""}>
              <div className="measureHead">
                <small className={"tag " + m.kind.toLowerCase()}>{m.kind}</small>
                {m.segments.length > 0 && !m.exclude && <small>{m.segments.join(" · ")}</small>}
              </div>
              <b>{m.name}</b>
              <p>{m.info}</p>
              <div className="chips">
                {effects.map((e) => (
                  <span key={String(e)}>{e}</span>
                ))}
              </div>
              <p className="estimate">
                {est.policies || est.saved
                  ? m.exclude
                    ? "Last 12 months: " + money(est.saved) + " claims against " + money(est.premium) + " premium"
                    : "Est. " + money(est.saved) + " fewer claims a year" + (est.cost ? " for " + money(est.cost) + " in devices" : "")
                  : "No data for this product yet"}
              </p>
              <div className="measureFoot">
                <span>
                  {on
                    ? (since ? "Since " + date(since.day) + " · " : "") + pct(share) + " of eligible policies"
                    : share
                      ? pct(share) + " still on old terms"
                      : ""}
                </span>
                <button type="button" className={on ? "secondary small" : "primary small"} disabled={!product} onClick={() => toggle(m)}>
                  {on ? "Remove" : "Add to terms"}
                </button>
              </div>
            </article>
          );
        })}
        {hidden > 0 && (
          <article className="undiscovered">
            <LockKeyhole size={18} />
            <b>
              {hidden} undiscovered measure{hidden === 1 ? "" : "s"}
            </b>
            <p>Use analyst reviews and root-cause studies to discover measures.</p>
          </article>
        )}
      </div>
    </Box>
  );
}

function Register({ g, scope, filters }: { g: Game; scope: number; filters: Filters }) {
  const [query, search] = useState(""),
    [policy, inspect] = useState(-1),
    [pg, jump] = useState(0);
  const ids = g.book.filter(
    (i) =>
      g.agents[i].count > 0 &&
      matches(filters, unpackKey(groupKey(g.agents[i].line, cellsOf(g.agents[i], g.contracts[i]?.partner)))) &&
      String(i + 1).includes(query.replace(/^#/, "").trim()),
  );
  const size = 10,
    page = Math.min(pg, Math.max(0, Math.ceil(ids.length / size) - 1)),
    start = page * size;
  return (
    <section className="box register">
      <div className="regHeading">
        <h3>Customer register{scope >= 0 && scope < PORTFOLIOS ? " · " + world.lines[scope] : ""}</h3>
        <span>
          {ids.length.toLocaleString()} groups · {ids.reduce((s, id) => s + g.agents[id].count, 0).toLocaleString()} policies
        </span>
      </div>
      <div className="regTools">
        <label>
          <Search size={16} />
          <input
            aria-label="Policy number"
            placeholder="Search policy number"
            type="search"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              inspect(-1);
              jump(0);
            }}
          />
        </label>
      </div>
      <div className="registerRows">
        <div className="regColumns regLabels">
          <span>Policy</span>
          <span>Object</span>
          <span>City</span>
          <span>Premium / yr</span>
        </div>
        {ids.slice(start, start + size).map((i) => {
          const x = g.agents[i],
            expanded = i === policy,
            terms = g.contracts[i];
          return (
            <div key={i} className={expanded ? "group expanded" : "group"}>
              <button className="regColumns" aria-expanded={expanded} onClick={() => inspect(expanded ? -1 : i)}>
                <span>#{i + 1}</span>
                <span>
                  {segments[x.line][x.segment]} <em>· {world.lines[x.line]}</em>
                  {terms?.partner !== undefined && <em className="via"> · {world.partners[terms.partner].name}</em>}
                </span>
                <span>{city(x.area)}</span>
                <span>{money(x.premium)}</span>
                <ChevronDown size={15} />
              </button>
              {expanded && (
                <div className="regDetail">
                  <p>
                    {x.count} policies at {money(x.premium)} each · Joined {date(x.joined - 1)} · {x.claims} claims · {money(x.paid)} paid · Cover {pct(terms.cover * 100)} · Deductible {money(terms.excess)}
                  </p>
                  <p>
                    Age {x.age} · Household of {x.household} · Income {money(x.income)} ·{" "}
                    {terms.partner !== undefined
                      ? world.partners[terms.partner].name + " book · " + pct(100 * (terms.commission ?? 0)) + " commission" + (terms.bind ? " · bound by partner" : "") + (terms.settles ? " · claims settled by partner" : "")
                      : world.channels[x.channel] + " · " + world.brokers[x.broker]}
                  </p>
                  <p>Terms: {terms.measures?.length ? terms.measures.map((id) => measureById.get(id)?.name ?? id).join(" · ") : "No risk measures"}</p>
                </div>
              )}
            </div>
          );
        })}
        {!ids.length && <p className="emptyRegister">{g.book.length ? "No policies match these filters." : "No policies in force yet."}</p>}
      </div>
      {ids.length > 0 && (
        <div className="regFooter">
          <span>
            {start + 1}–{Math.min(start + size, ids.length)} of {ids.length.toLocaleString()} groups
          </span>
          <button title="Previous groups" disabled={!page} onClick={() => { jump(page - 1); inspect(-1); }}>
            <ChevronLeft size={16} />
          </button>
          <button title="Next groups" disabled={start + size >= ids.length} onClick={() => { jump(page + 1); inspect(-1); }}>
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
