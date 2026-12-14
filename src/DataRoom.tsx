import { useState, type ReactNode } from "react";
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
import { world, skill, type Game } from "./engine/model";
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
  partnerPolicies,
  period,
  scorecard,
  timeline,
  blank,
  focusLabel,
  focusVec,
  openAlerts,
  runningStudies,
  sameFocus,
  studyLength,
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
  covers,
  lineMeasures,
  measureById,
  perils,
  segments,
  type Measure,
} from "./engine/risk";

// Categorical slots validated against the panel surface (#1c2436), dark mode.
export const slots = [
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

function markers(g: Game, line: number, months: Month[]) {
  const shown = new Set(months.map((m) => m.m));
  const byMonth = new Map<number, string[]>();
  for (const e of g.measureLog) {
    if (line >= 0 && e.line !== line) continue;
    const m = monthOf(Math.max(1, e.day));
    if (!shown.has(m)) continue;
    const name = measureById.get(e.id)?.name ?? e.id;
    byMonth.set(m, [...(byMonth.get(m) ?? []), (e.on ? "+ " : "− ") + name]);
  }
  return [...byMonth].map(([m, names]) => ({ x: monthLabel(m), names }));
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
                ? r.names.length + " measure changes"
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

export function DataRoom() {
  const g = useGame();
  const [scope, setScope] = useState(ALL),
    [dimChoice, setDim] = useState<Dim>("product"),
    [metricId, setMetric] = useState("earned"),
    [range, setRange] = useState(12),
    [hidden, setHidden] = useState<string[]>([]),
    [table, showTable] = useState(false),
    [pickedFocus, setFocus] = useState<Focus | null>(null);
  const all = timeline(g);
  const from = range ? Math.max(0, all.length - range) : 0;
  const months = all.slice(from),
    prior = range && from > 0 ? all.slice(Math.max(0, from - range), from) : [];
  const dims = dimsFor(scope),
    dim = dims.includes(dimChoice) ? dimChoice : dims[0];
  const metric0 = metricById(metricId),
    metric = dim === "peril" && !metric0.claimsOnly ? metricById("claims") : metric0;
  // Source books and partner portfolios list only books that held policies in the period.
  const sparse = dim === "partner" || scope === PORTFOLIOS;
  const series = buckets(scope, dim)
    .map((b, i) => ({ ...b, i }))
    .filter(
      (b) =>
        !sparse ||
        months.some((m) => {
          const v = vectors(m, scope, dim)[b.i];
          return v[M.exposure] > 0 || v[M.active] > 0;
        }),
    );
  // The analysts study whatever area the player points at: a bar, a legend entry or a matrix cell.
  const focus = scope === PORTFOLIOS ? null : (pickedFocus ?? blank(scope));
  const picked = series.find((b) => {
    const f = focusOf(scope, dim, b);
    return f && focus && sameFocus(f, focus);
  })?.key;
  const pick = (key: string) => {
    const b = series.find((x) => x.key === key),
      f = b && focusOf(scope, dim, b);
    if (f) setFocus(picked === key ? null : f);
  };
  const choose = (s: number) => {
    setScope(s);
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
      const v = period(window, (x) => vectors(x, scope, dim)[b.i]);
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
  const marks = markers(g, scope >= 0 && scope < PORTFOLIOS ? scope : -1, months);
  const lineScope = scope >= 0 && scope < PORTFOLIOS;
  const sold = g.products.some(Boolean) || g.offers.some((o) => o.state === "signed");

  return (
    <div className="analytics">
      <div className="vizFilters" role="toolbar" aria-label="Data room filters">
        <label>
          <small>Portfolio</small>
          <select
            aria-label="Portfolio"
            value={scope}
            onChange={(e) => choose(+e.target.value)}
          >
            <option value={ALL}>All products</option>
            {world.lines.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
            <option value={PORTFOLIOS}>Partner portfolios</option>
          </select>
        </label>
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
                onClick={() => {
                  setDim(d);
                  setHidden([]);
                  setFocus(null);
                }}
              >
                {d === "product" && scope === PORTFOLIOS ? "Partner" : dimLabels[d]}
              </button>
            ))}
          </div>
        </div>
        <div className="segmented" role="group" aria-label="Period">
          <small>Period</small>
          <div>
            {ranges.map((r) => (
              <button key={r.label} type="button" aria-pressed={range === r.n} onClick={() => setRange(r.n)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="kpis" aria-label="Key figures">
        <Kpi label="Policies in force" value={num(now[M.active])} note={scope === ALL ? "Incl. " + num(g.offers.reduce((s, _, i) => s + partnerPolicies(g, i), 0)) + " in partner books" : scopeName(scope)} />
        <Kpi label="Earned premium" value={money(now[M.earned])} delta={change((v) => v[M.earned])} good="up" />
        <Kpi label="Claims reported" value={num(now[M.claims])} delta={change((v) => v[M.claims])} good="down" />
        <Kpi label="Claim frequency" value={format("freq", freq(now))} note="Claims per policy-year" delta={change(freq)} good="down" />
        <Kpi label="Average claim" value={format("money", sev(now))} delta={change(sev)} good="down" />
        <Kpi label="Loss ratio" value={format("pct", loss(now))} delta={change(loss)} good="down" />
        <Kpi label="Costs allocated" value={money(spend)} note={scope === ALL ? "All operating costs" : "Share of company costs"} />
        <Kpi
          label="Combined ratio"
          value={format("pct", combinedNow)}
          delta={combinedNow !== null && combinedBefore ? 100 * (combinedNow / combinedBefore - 1) : null}
          good="down"
        />
      </section>

      <Box
        title={metric.label + " per month · " + scopeName(scope)}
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
        {!sold || !months.some((m) => total(m, ALL)[M.exposure] > 0 || m.c > 0) ? (
          <p>Launch a product and advance time. The data room records every month from your first policy.</p>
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
          <TrendChart data={data} series={series} metric={metric} hidden={hidden} marks={marks} picked={picked} onPick={scope === PORTFOLIOS ? undefined : pick} />
        )}
        <p className="vizNote">
          {metric.stack
            ? "Stacked by " + dimLabels[dim].toLowerCase() + ". Select a legend entry to hide it. "
            : "One line per " + dimLabels[dim].toLowerCase() + ", rolling three months. "}
          Claims count when reported, at their reported value. Frequency is claims per policy-year. Partner books are part of their product line; split by source book to see them. Gold lines mark risk measure changes. The current month (·) is in progress. Select a bar or line to point your analysts at it.
        </p>
      </Box>

      <div className="vizSplit">
        <Scorecard g={g} all={all} from={from} pick={choose} scope={scope} />
        <Analysts
          g={g}
          months={months}
          focus={focus}
          clear={pickedFocus ? () => setFocus(null) : undefined}
          open={(f, d, m) => {
            setScope(f.line);
            setHidden([]);
            setFocus(f.line >= 0 && (f.segment >= 0 || f.peril >= 0 || f.area >= 0 || f.channel >= 0 || f.age >= 0 || (f.partner ?? -1) >= 0) ? f : null);
            if (d) setDim(d);
            setMetric(m);
          }}
        />
      </div>

      {lineScope && <ProductLab key={scope} g={g} line={scope} all={all} months={months} focus={focus} pick={(f) => setFocus(focus && sameFocus(f, focus) ? null : f)} />}
      <Register g={g} scope={scope} />
    </div>
  );
}

function Scorecard({ g, all, from, pick, scope }: { g: Game; all: Month[]; from: number; pick: (s: number) => void; scope: number }) {
  const { rows, total: sum } = scorecard(all, from);
  const f = metricById("frequency").value,
    s = metricById("severity").value,
    l = metricById("loss").value,
    p = metricById("premium").value;
  const line = (r: (typeof rows)[number], isTotal = false) => {
    const combined = r.v[M.earned] ? (100 * (r.v[M.claimed] + r.costs)) / r.v[M.earned] : null;
    const active = r.partner >= 0 ? partnerPolicies(g, r.partner) : r.v[M.active];
    const picked = !isTotal && (r.partner < 0 ? r.scope === scope : scope === PORTFOLIOS);
    return (
      <tr key={r.key} className={(isTotal ? "total " : "") + (picked ? "picked" : "")}>
        <td>
          {isTotal ? (
            <b>{r.label}</b>
          ) : (
            <button type="button" onClick={() => pick(r.scope)}>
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
      <div className="table">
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
        Selected period. Frequency trend compares the last three months with the twelve before. Costs follow the company allocation: partner commission to the partner's book, other costs by policy-days. Partner rows are part of their product line. Select a product for its claims deep dive.
      </p>
    </Box>
  );
}

// A bucket of the current split as an area the analysts can study.
function focusOf(scope: number, dim: Dim, b: { slot: number }): Focus | null {
  if (scope === PORTFOLIOS || b.slot < 0) return null;
  const f = blank(scope);
  if (dim === "product") return scope === ALL ? blank(b.slot) : f;
  if (dim === "province") f.area = b.slot;
  if (dim === "channel") f.channel = b.slot;
  if (dim === "age") f.age = b.slot;
  if (dim === "object") f.segment = b.slot;
  if (dim === "peril") f.peril = b.slot;
  if (dim === "partner") f.partner = b.slot;
  return f;
}
const kindText: Record<string, string> = {
  cause: "Root cause found",
  deeper: "Dig deeper",
  event: "Passing event",
  noise: "Normal variation",
  spread: "Spread across products",
  partner: "Partner book",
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
    days = studyLength(g.p, skill(g, 3));
  if (!analysts)
    return (
      <Box title="Analyst desk" className="signals analysts">
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            Hire an actuarial / data analyst. Analysts compare claims with your pricing basis, study the areas you point out and find the risk measures that fix them.
          </p>
          <button type="button" className="secondary small" onClick={() => go(4)}>
            Open workforce
          </button>
        </div>
      </Box>
    );
  const v = focus && months.length ? period(months, (m) => focusVec(m, focus)) : null;
  const alerts = openAlerts(g);
  const reports = g.studies.filter((x) => x.done).slice(-5).reverse();
  const busy = running.length >= analysts,
    broke = g.cash < g.p.studyFee;
  return (
    <Box title="Analyst desk" className="signals analysts" aside={<small>{running.length}/{analysts} analysts busy</small>}>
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
        </p>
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
                  ) : t?.significant ? (
                    <button
                      type="button"
                      className="primary small"
                      disabled={busy || broke}
                      title={busy ? "All analysts are busy" : broke ? "Not enough cash" : undefined}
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
          Each study takes about {days} days and costs {money(g.p.studyFee)} in data. Analysts only take on figures well above the pricing basis.
        </p>
      </section>

      {alerts.length > 0 && (
        <section aria-label="Alerts">
          <h4>Above the pricing basis · last 6 months</h4>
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
                  {studyMetrics.find((m) => m.id === x.metric)!.question} · due {date(x.due)}
                </span>
                <progress max={x.due - x.day} value={g.day - x.day} />
              </li>
            ))}
            {reports.map((x) => (
              <Report key={x.id} x={x} open={open} />
            ))}
          </ul>
        </section>
      )}
    </Box>
  );
}

function Report({ x, open }: { x: Study; open: (f: Focus, dim: Dim | undefined, metric: StudyMetric) => void }) {
  const r = x.result!;
  return (
    <li className={"report " + r.kind}>
      <span className="signalTitle">
        {r.kind === "cause" ? <ShieldCheck size={15} className="good" /> : r.kind === "deeper" ? <Search size={15} className="amber" /> : <ChevronRight size={15} />}
        <b>{r.kind === "cause" && !r.measures.length ? "Cause found · reprice" : kindText[r.kind]}</b>
        <em>{focusLabel(x.focus)}</em>
      </span>
      <span>{r.text}</span>
      {r.kind === "cause" && r.measures.length > 0 && (
        <span className="chips">
          {r.measures.map((id) => (
            <span key={id}>{measureById.get(id)?.name}</span>
          ))}
        </span>
      )}
      {r.kind === "deeper" && r.next && (
        <button type="button" className="secondary small" onClick={() => open(r.next!, r.dim, x.metric)}>
          Follow the lead <ChevronRight size={13} />
        </button>
      )}
      {r.kind === "cause" && r.measures.length > 0 && (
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
          Each cell: claim frequency, then claims · average claim. Red cells run above the claims priced in, blue cells below. Select a cell, object type or peril to point the analysts at it.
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
        Measures become part of the policy terms. New customers get them at once; existing customers at their next renewal, so the effect builds over a year.
        {!product && " Put the product on sale to change its terms."}
      </p>
      {!list.length && (
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            No measures found yet for {world.lines[line].toLowerCase()}. When a figure runs well above the pricing basis, point your analysts at it and ask them to find out why. A root cause unlocks the measures that fix it.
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
            <p>Each one is revealed by a study that finds its root cause.</p>
          </article>
        )}
      </div>
    </Box>
  );
}

function Register({ g, scope }: { g: Game; scope: number }) {
  const [query, search] = useState(""),
    [policy, inspect] = useState(-1),
    [pg, jump] = useState(0);
  const ids = g.book.filter(
    (i) =>
      g.agents[i].count > 0 &&
      (scope < 0 ||
        (scope === PORTFOLIOS ? g.contracts[i]?.partner !== undefined : g.agents[i].line === scope)) &&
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
