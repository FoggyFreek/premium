import { createRoot } from "react-dom/client";
import { useMemo, useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  ChartColumn,
  ChartLine,
  ChartBar,
  ChevronRight,
  Database,
  Grid3x3,
  LayoutList,
  PanelsTopLeft,
  RotateCcw,
  Table2,
  ShieldCheck,
  TrendingUp,
  FileSearch,
  Columns3,
  CalendarDays,
  Info,
  TriangleRight,
  ChartSpline,
  ShieldPlus,
  Layers,
  Radar,
  LayoutDashboard,
  X,
} from "lucide-react";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "../../src/app/styles/base.css";
import "../../src/app/styles/controls.css";
import "../../src/app/styles/fields.css";
import "../../src/components/metrics.css";
import "../../src/features/dataRoom/dataRoom.css";
import "../../src/features/dataRoom/analysts.css";
import "../../src/features/dataRoom/radar.css";
import "./preview.css";
import "./desk.css";
import { filterDims } from "../../src/engine/cohorts";
import {
  M,
  metricById,
  monthLabel,
  filteredFocus,
  focusFilters,
  blank,
  sameFocus,
  lineTotal,
} from "../../src/engine/analytics";
import { world } from "../../src/engine/model";
import { setLanguage, translator } from "../../src/lib/i18n";
import { nl } from "../../src/lib/locales/nl";
import preview from "../../src/lib/locales/nl/dataRoomPreview.json";
import { pct } from "../../src/lib/format";
import { FilterPicker } from "../../src/features/dataRoom/FilterPicker";
import { dimLabels, format } from "../../src/features/dataRoom/format";
import { TrendChart, slots } from "../../src/features/dataRoom/charts";
import { AnalystPane } from "./AnalystPane";
import { markers } from "../../src/features/dataRoom/changes";
import { company, project, selection, trend } from "./sample";
import { Reports } from "./reports";

// Register design copy only on this page, outside the game's entry point.
Object.assign(nl.dataRoom, preview);
const tr = translator("dataRoom");
const root = document.getElementById("preview");
const groups = [
  {
    label: "Portfolio growth",
    question: "Are we growing?",
    icon: TrendingUp,
    ids: ["earned", "active", "added", "lapsed"],
  },
  {
    label: "Claims and losses",
    question: "What drives losses?",
    icon: FileSearch,
    ids: ["claims", "claimed", "frequency", "severity", "loss"],
  },
  {
    label: "Claim development",
    question: "How do claims develop?",
    icon: TriangleRight,
    ids: ["triangle", "perils", "matrix"],
  },
  {
    label: "Pricing and cover",
    question: "What do we insure?",
    icon: ShieldCheck,
    ids: ["premium", "insured", "averageInsured", "modules", "measures"],
  },
  {
    label: "Comparisons",
    question: "Where do we stand out?",
    icon: Columns3,
    ids: ["portfolio", "score", "heat", "radar"],
  },
];
const comparisons = {
  portfolio: "Portfolio scorecard",
  score: "Compare groups",
  heat: "Loss ratio heatmap",
  radar: "Trend radar",
  triangle: "Claim triangle",
  perils: "Claims by peril",
  matrix: "Object type × peril",
  modules: "Coverage modules",
  measures: "Risk measures",
};
const productPanels = ["triangle", "perils", "matrix", "modules", "measures"];
const extraIcons = {
  portfolio: LayoutDashboard,
  radar: Radar,
  triangle: TriangleRight,
  perils: ChartSpline,
  matrix: Grid3x3,
  modules: Layers,
  measures: ShieldPlus,
};
const descriptions = {
  earned:
    "Premium earned for cover provided during the month, regardless of when customers paid.",
  active: "Policies that were still active at the end of each month.",
  added: "Policies that started during the month.",
  lapsed: "Policies that left the portfolio during the month.",
  claims: "Claims counted in the month they were reported.",
  claimed: "The reported value of new claims, including amounts still unpaid.",
  frequency:
    "Claims per 100 policy-years. The trend uses a rolling three-month window.",
  severity:
    "Reported claim cost divided by the number of claims. The trend uses a rolling three-month window.",
  loss: "Reported claim costs as a share of earned premium. The trend uses a rolling three-month window.",
  premium:
    "Annual premium per policy. The trend uses a rolling three-month window.",
  insured:
    "Total value of insured objects at month-end. Liability has no insured object.",
  averageInsured:
    "Average value per insured object at month-end. Liability is excluded.",
  score:
    "Compare the same groups across metrics. Select a column heading to open its monthly trend.",
  heat: "Monthly reported claims cost as a share of earned premium. Above 100%, claims alone exceed premium.",
  triangle:
    "Each row follows claims from their report date. Select cells to see payments by peril.",
  perils:
    "Compare how often each peril occurs with the average size of its claims.",
  matrix:
    "Select a cell to compare its claim frequency and average claim with the pricing assumptions in the analyst desk.",
  modules:
    "Compare premiums, payments and margins by object and coverage module on your own book.",
  measures:
    "Review adoption and projected savings for the selected product. Adoption reflects the current book.",
  portfolio:
    "Review the selected portfolio and its costs. Partner rows are included in the product totals.",
  radar:
    "Find combinations of objects and perils with more claims than expected over the last six months.",
};
const name = (id) => tr(comparisons[id] ?? metricById(id).label);
const stamp = (m) => tr(monthLabel(m, true));
const value = (id, v) => format(metricById(id).unit, metricById(id).value(v));
const icon = (id) =>
  extraIcons[id] ??
  (id === "score"
    ? Table2
    : id === "heat"
      ? Grid3x3
      : metricById(id).stack
        ? ChartColumn
        : ChartLine);
const ranges = [
  [12, "12 months"],
  [24, "24 months"],
  [60, "5 years"],
  [0, "All"],
];

function Switch({ label, items, current, choose }) {
  return (
    <div className="switch" role="group" aria-label={tr(label)}>
      {items.map(([id, text, Icon]) => (
        <button
          key={id}
          aria-pressed={current === id}
          onClick={() => choose(id)}
        >
          {Icon && <Icon size={16} />}
          {tr(text)}
        </button>
      ))}
    </div>
  );
}

function ReportList({ id, open }) {
  return (
    <nav className="reportList" aria-label={tr("Reports")}>
      {groups.map((group) => (
        <section key={group.label}>
          <small>{tr(group.label)}</small>
          {group.ids.map((key) => {
            const Icon = icon(key);
            return (
              <button
                key={key}
                aria-pressed={id === key}
                onClick={() => open(key)}
              >
                <Icon size={16} />
                <span>{name(key)}</span>
                {id === key && <ChevronRight size={14} />}
              </button>
            );
          })}
        </section>
      ))}
    </nav>
  );
}

function Spark({ metric, data }) {
  const values = trend(data, metric).map((m) => metric.value(m.sum));
  if (!data.series.length || values.every((n) => n === null)) return null;
  const max = Math.max(...values, 1),
    min = metric.stack ? 0 : Math.min(...values);
  const step = 120 / values.length;
  const top = (n) => 32 - (29 * (n - min)) / (max - min || 1);
  return (
    <svg viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
      {metric.stack ? (
        values.map((n, i) => (
          <rect
            key={i}
            x={i * step}
            y={top(n)}
            width={step * 0.72}
            height={32 - top(n)}
            rx={Math.min(step / 5, 1.3)}
            fill="currentColor"
          />
        ))
      ) : (
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          points={values
            .map((n, i) => [(i * 119) / (values.length - 1), top(n)].join(","))
            .join(" ")}
        />
      )}
    </svg>
  );
}

function Questions({ id, open, data }) {
  const group = groups.find((g) => g.ids.includes(id));
  return (
    <nav className="questions" aria-label={tr("Reports")}>
      <div className="tabs">
        {groups.map(({ question, icon: Icon, ids }) => (
          <button
            key={question}
            aria-pressed={ids.includes(id)}
            onClick={() => open(ids[0])}
          >
            <Icon size={17} />
            {tr(question)}
          </button>
        ))}
      </div>
      <div className="previews">
        {group.ids.map((key) => {
          const Icon = icon(key);
          return (
            <button
              key={key}
              aria-pressed={key === id}
              onClick={() => open(key)}
            >
              <span>{name(key)}</span>
              {comparisons[key] ? (
                <Icon size={26} />
              ) : (
                <>
                  <strong>{value(key, data.summary)}</strong>
                  <Spark metric={metricById(key)} data={data} />
                </>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Comparison({ id, data, dim, open }) {
  const columns = [
    "active",
    "earned",
    "claims",
    "frequency",
    "severity",
    "loss",
  ];
  const heat = id === "heat";
  return (
    <>
      <div className="sheet">
        <table>
          <thead>
            <tr>
              <th>{tr(dimLabels[dim])}</th>
              {heat
                ? data.months.map((m) => (
                    <th key={m.m}>{tr(monthLabel(m.m))}</th>
                  ))
                : columns.map((key) => (
                    <th key={key}>
                      <button onClick={() => open(key)}>
                        {name(key)}
                        <ArrowUpRight size={13} />
                      </button>
                    </th>
                  ))}
            </tr>
          </thead>
          <tbody>
            {[
              ...data.series,
              { key: "sum", label: "Total", v: data.summary },
            ].map((s) => (
              <tr key={s.key}>
                <th>{tr(s.label)}</th>
                {heat
                  ? data.months.map((m) => {
                      const v = s.key === "sum" ? m.sum : m.parts[s.slot];
                      const n = metricById("loss").value(v);
                      return (
                        <td
                          key={m.m}
                          style={{
                            background:
                              n === null
                                ? ""
                                : n > 100
                                  ? "#923e43"
                                  : n > 80
                                    ? "#775026"
                                    : "#19544f",
                          }}
                        >
                          {format("pct", n)}
                        </td>
                      );
                    })
                  : columns.map((key) => <td key={key}>{value(key, s.v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {heat && (
        <div className="heatKey">
          <span>≤ 80%</span>
          <span>80–100%</span>
          <span>&gt; 100%</span>
        </div>
      )}
    </>
  );
}

function Summary({ data, metric, list }) {
  const n = metric.value(data.summary),
    prev = data.previous && metric.value(data.previous);
  const delta = prev && n !== null ? (n / prev - 1) * 100 : null;
  const end = metric.valuation || metric.id === "active";
  const Arrow = delta >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="summary">
      {list && <strong>{format(metric.unit, n)}</strong>}
      {delta !== null && (
        <span>
          <Arrow size={16} />
          {pct(Math.abs(delta))}{" "}
          {list
            ? tr("vs previous period")
            : tr("vs {0} in the previous period", format(metric.unit, prev))}
        </span>
      )}
      <span className="date">
        <CalendarDays size={15} />
        {!end && stamp(data.months[0].m) + " – "}
        {stamp(data.months.at(-1).m)}
      </span>
    </div>
  );
}

function Visual({
  data,
  metric,
  view,
  dim,
  filters,
  line,
  focus,
  investigate,
}) {
  const at = (slot) =>
    dim === "peril" || dim === "object"
      ? { ...blank(line), [dim === "peril" ? "peril" : "segment"]: slot }
      : filteredFocus({ ...filters, [dim]: [slot] });
  const series = data.series
    .filter((b) => !metric.valuation || b.v[M.valued])
    .map((b) => ({ ...b, label: tr(b.label), amount: metric.value(b.v) }));
  const ranked = [...series].sort(
    (a, b) => (b.amount ?? -1) - (a.amount ?? -1),
  );
  const rows = trend(data, metric).map((m) => {
    const row = { label: tr(monthLabel(m.m)) };
    for (const b of series) row[b.key] = metric.value(m.parts[b.slot]);
    return row;
  });
  if (view === "table")
    return (
      <div className="sheet">
        <table>
          <thead>
            <tr>
              <th>{tr("Month")}</th>
              {series.map((s) => (
                <th key={s.key}>{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.reverse().map((r) => (
              <tr key={r.label}>
                <th>{r.label}</th>
                {series.map((s) => (
                  <td key={s.key}>{format(metric.unit, r[s.key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (view === "rank")
    return (
      <div className="ranks">
        {ranked.map((b) => (
          <div key={b.key}>
            <span>{b.label}</span>
            <div>
              <i
                style={{
                  width: (100 * b.amount) / (ranked[0].amount || 1) + "%",
                  background: slots[b.slot],
                }}
              />
            </div>
            <b>{format(metric.unit, b.amount)}</b>
          </div>
        ))}
      </div>
    );
  const picked = focus && series.find((b) => sameFocus(at(b.slot), focus))?.key;
  const toggle = (key) =>
    investigate(at(series.find((b) => b.key === key).slot));
  const marks = markers(
    company,
    filters.product?.length === 1 ? line : -1,
    data.months,
    filters,
  ).map((m) => ({ ...m, x: tr(m.x) }));
  return (
    <div className="graphic">
      <TrendChart
        data={rows}
        series={series}
        metric={metric}
        marks={marks}
        hidden={[]}
        picked={picked}
        onPick={toggle}
        height={300}
      />
      <div className="key">
        <small>{tr(dimLabels[dim])}</small>
        {series.map((b) => (
          <button
            key={b.key}
            aria-pressed={picked === b.key}
            onClick={() => toggle(b.key)}
          >
            <i style={{ background: slots[b.slot] }} />
            <span>{b.label}</span>
            <b>{format(metric.unit, b.amount)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

function App() {
  const [lang, changeLang] = useState("nl");
  const [layout, setLayout] = useState(root.dataset.variant);
  const [filters, setFilters] = useState({});
  const [split, setDim] = useState("product");
  const [range, setRange] = useState(12);
  const [id, setId] = useState(() =>
    location.hash === "#triangle" ? "triangle" : "earned",
  );
  const [product, pickProduct] = useState(0);
  const [study, setStudy] = useState(null);
  const [notice, setNotice] = useState(false);
  const desk = useRef(null);
  useEffect(() => {
    const show = () => setNotice(true);
    window.addEventListener("preview-action", show);
    return () => window.removeEventListener("preview-action", show);
  }, []);
  const [view, setView] = useState("trend");
  const compare = !!comparisons[id],
    metric = metricById(id);
  const productPanel = productPanels.includes(id);
  const special = compare && id !== "score" && id !== "heat";
  const all = useMemo(() => project(filters), [filters]);
  const available = useMemo(
    () =>
      world.lines.flatMap((_, i) =>
        lineTotal(all.at(-1), i)[M.active] ? [i] : [],
      ),
    [all],
  );
  const line = available.includes(product)
    ? product
    : (available[0] ?? filters.product?.[0] ?? 0);
  const dims = [...filterDims];
  if (filters.product?.length === 1 && !compare) {
    dims.push("object");
    if (metric.claimsOnly) dims.push("peril");
  }
  const dim = dims.includes(split) ? split : "product";
  const data = useMemo(
    () => selection(all, range, dim, line),
    [all, range, dim, line],
  );
  const focus =
    study?.focus ?? (productPanel ? blank(line) : filteredFocus(filters));
  const deskMonths = (
    productPanel || focus.segment >= 0 || focus.peril >= 0 ? all : project({})
  ).filter((m) =>
    study?.window
      ? m.m >= study.window.from && m.m <= study.window.to
      : m.m >= data.from,
  );
  function choose(next) {
    setStudy(null);
    setFilters(next);
  }
  function open(key) {
    if (key !== id) setStudy(null);
    setId(key);
  }
  function investigate(next, window) {
    const span = window ?? { from: data.from, to: all.length - 1 };
    setStudy(
      !window && study && sameFocus(next, study.focus)
        ? null
        : { focus: next, window: span },
    );
    desk.current
      ?.querySelector('[role="tabpanel"]:not([hidden])')
      ?.scrollTo(0, 0);
  }
  function follow(next, d, m, window) {
    pickProduct(next.line);
    if (!d) {
      if (!available.includes(next.line)) choose(focusFilters(next));
      open("measures");
      return;
    }
    if (next.peril >= 0 || next.segment >= 0) {
      if (!available.includes(next.line)) choose(focusFilters(next));
      open("matrix");
      investigate(next, window);
    } else {
      choose({ ...filters, ...focusFilters(next) });
      setDim(d);
      setView("trend");
      open(m);
    }
  }
  const empty = !data.series.length,
    unvalued = !compare && metric.valuation && !data.summary[M.valued];
  const list = layout === "list";
  function language(next) {
    setLanguage(next);
    changeLang(next);
    document.documentElement.lang = next;
    document.title = "PREMIUM · " + tr("Data room");
  }
  return (
    <>
      <header>
        <div className="brand">
          <img src="/shield.svg" alt="" width={24} />
          PREMIUM <span>/</span>
          <h1>{tr("Data room")}</h1>
        </div>
        <Switch
          label="Mockup"
          current={layout}
          choose={setLayout}
          items={[
            ["list", "A · Report list", LayoutList],
            ["questions", "B · Questions", PanelsTopLeft],
          ]}
        />
        <div className="meta">
          <span>
            <Database size={14} />
            {tr("Sample data")}
          </span>
          <Switch
            label="Language"
            current={lang}
            choose={language}
            items={[
              ["nl", "NL"],
              ["en", "EN"],
            ]}
          />
        </div>
      </header>
      <main>
        <div
          className="roomFilters"
          role="group"
          aria-label={tr("Data room filters")}
        >
          {filterDims.map((d) => (
            <FilterPicker
              key={d}
              g={company}
              dim={d}
              selected={filters[d] ?? []}
              change={(values) => choose({ ...filters, [d]: values })}
            />
          ))}
          <label>
            <small>{tr("Period")}</small>
            <select
              value={range}
              onChange={(e) => {
                setRange(Number(e.target.value));
                setStudy(null);
              }}
            >
              {ranges.map(([n, label]) => (
                <option key={n} value={n}>
                  {tr(label)}
                </option>
              ))}
            </select>
          </label>
          <button
            className="reset"
            disabled={!Object.values(filters).some((v) => v.length)}
            onClick={() => choose({})}
          >
            <RotateCcw size={14} />
            {tr("Clear filters")}
          </button>
        </div>
        <div className={list ? "" : "withDesk"}>
          <div className={list ? "workspace list" : "workspace"}>
            {list ? (
              <ReportList id={id} open={open} />
            ) : (
              <Questions id={id} open={open} data={data} />
            )}
            <article
              className={special ? "mainReport detail" : "mainReport"}
              data-report={id}
            >
              <div className="heading">
                <h2 aria-live="polite">
                  {!compare && view !== "rank"
                    ? tr("{0} per month", name(id))
                    : name(id)}
                </h2>
                {!compare && (
                  <Switch
                    label="Charts and tables"
                    current={view}
                    choose={setView}
                    items={[
                      ["trend", "Trend", ChartLine],
                      ["rank", "Ranking", ChartBar],
                      ["table", "Table", Table2],
                    ]}
                  />
                )}
              </div>
              <p>{tr(descriptions[id])}</p>
              <div className="controls">
                {!compare ? (
                  <Summary data={data} metric={metric} list={list} />
                ) : (
                  <span className="date">
                    <CalendarDays size={16} />
                    {stamp(
                      id === "radar" ? all.at(-6).m : data.months[0].m,
                    )} – {stamp(data.months.at(-1).m)}
                  </span>
                )}
                {productPanel && available.length > 0 && (
                  <label>
                    {tr("Report product")}
                    <select
                      value={line}
                      onChange={(e) => {
                        pickProduct(+e.target.value);
                        setStudy(null);
                      }}
                    >
                      {available.map((n) => (
                        <option key={n} value={n}>
                          {tr(world.lines[n])}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!special && (
                  <label>
                    {tr("Split by")}
                    <select
                      value={dim}
                      onChange={(e) => {
                        setDim(e.target.value);
                        setStudy(null);
                      }}
                    >
                      {dims.map((d) => (
                        <option key={d} value={d}>
                          {tr(dimLabels[d])}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {empty || unvalued ? (
                <p className="empty" role="status">
                  {tr(
                    empty
                      ? "No matching activity in this period. Try a wider selection."
                      : "No insured objects in this selection.",
                  )}
                </p>
              ) : special ? (
                <Reports
                  key={JSON.stringify([filters, range, line])}
                  id={id}
                  data={data}
                  line={line}
                  filters={filters}
                  label={tr(ranges.find(([n]) => n === range)[1])}
                  focus={focus}
                  investigate={investigate}
                  follow={follow}
                  choose={choose}
                />
              ) : compare ? (
                <Comparison
                  key={id}
                  id={id}
                  data={data}
                  dim={dim}
                  open={(key) => {
                    setView("trend");
                    open(key);
                  }}
                />
              ) : (
                <Visual
                  key={JSON.stringify([id, dim, filters])}
                  data={data}
                  metric={metric}
                  view={view}
                  dim={dim}
                  line={line}
                  filters={filters}
                  focus={study?.focus}
                  investigate={investigate}
                />
              )}
              {!compare && !empty && !unvalued && view === "trend" && (
                <footer>
                  <Info size={15} />
                  {tr(
                    "Select a series to highlight it. Legend values cover the selected period.",
                  )}
                </footer>
              )}
            </article>
          </div>
          {!list && (
            <aside
              ref={desk}
              aria-label={tr("Analyst desk")}
              className="sideDesk"
            >
              <AnalystPane
                g={company}
                months={deskMonths}
                reported={study?.window}
                focus={focus}
                clear={study ? () => setStudy(null) : undefined}
                open={follow}
              />
            </aside>
          )}
        </div>
        {notice && (
          <div className="previewNotice" role="status">
            {tr("Preview only. Company decisions are unavailable here.")}
            <button aria-label={tr("Close")} onClick={() => setNotice(false)}>
              <X size={16} />
            </button>
          </div>
        )}
      </main>
    </>
  );
}

setLanguage("nl");
createRoot(root).render(<App />);
