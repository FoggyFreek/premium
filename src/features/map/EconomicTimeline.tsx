import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { economicHistory } from "../../engine/economy";
import type { PublicEra } from "../../engine/eraResearch";
import { world } from "../../engine/model";
import { HISTORY, yearLabel, type Republic } from "../../engine/republic";
import { decimal, pct } from "../../lib/format";
import { rateDecision, shiftPoints } from "../../lib/economicLabels";
import { translator } from "../../lib/i18n";

const tr = translator("map");
type Series = ReturnType<typeof economicHistory>;
type Year = Series[number];

const periods = {
  "Steady growth": ["●", "#356184"],
  "Strong demand": ["▲", "#23674a"],
  "Weak demand": ["▼", "#995912"],
  "Supply shortage": ["◆", "#9d3c36"],
  Launch: ["■", "#514555"],
};
const climate = (year: Year, t: number) =>
  t === HISTORY ? "Launch" : year.climate;
const demand = (year: Year) => (year.demand - 1) * 100;
const signed = (n: number) => (n > 0 ? "+" : "") + pct(n);
const points = (n: number | string) => tr("{0} pp", n);
const products = (lines: readonly number[]) =>
  lines.map((l) => tr(world.lines[l])).join(", ");
const metrics = {
  "Annual inflation": (y: Year) => y.inflation,
  "Prices and wages": (y: Year) => y.index * 100,
  "New business demand": demand,
  "Extra claims costs": (y: Year) => y.pressure.points,
  "Bank rate": (y: Year) => y.bank.rate,
  "Sector effect": (y: Year, sector: number) => y.returns[sector] * 100,
};
type Metric = keyof typeof metrics;

function value(metric: Metric, y: Year, sector: number) {
  switch (metric) {
    case "Annual inflation":
      return decimal(y.inflation, 2) + "%";
    case "Prices and wages":
      return decimal(y.index * 100, 1) + " / " + decimal(y.wages * 100, 1);
    case "New business demand":
      return signed(demand(y));
    case "Extra claims costs":
      return points(y.pressure.points);
    case "Bank rate":
      return decimal(y.bank.rate, 2) + "%";
    case "Sector effect":
      return shiftPoints(y.returns[sector]);
  }
}

function span(from: number, end: number) {
  return yearLabel(from) + (end > from + 1 ? "–" + yearLabel(end - 1) : "");
}

type PlotProps = {
  years: Series;
  t: number;
  pickYear: (t: number) => void;
  era?: PublicEra;
  metric: Metric;
  sector: number;
};

function Plot({ years, t, pickYear, era, metric, sector }: PlotProps) {
  const n = years.length;
  const values = years.map((y) => metrics[metric](y, sector));
  const wages =
    metric === "Prices and wages" ? years.map((y) => y.wages * 100) : null;
  const extra = metric === "Extra claims costs";
  const stocks = metric === "Sector effect";
  const stepped = !wages && metric !== "Annual inflation";
  const swing =
    2 * Math.max(1, Math.ceil(Math.max(...values.map(Math.abs)) / 2));
  const [min, max, step] = {
    "Annual inflation": [0, 8, 2],
    "Prices and wages": [
      0,
      40 * Math.ceil(Math.max(...values) / 40),
      10 * Math.ceil(Math.max(...values) / 40),
    ],
    "Extra claims costs": [0, 40, 10],
    "New business demand": [-20, 15, 5],
    "Bank rate": [0, 6, 1],
    "Sector effect": [-swing, swing, swing / 2],
  }[metric];
  const x = (k: number) => (100 * (k + 0.5)) / n;
  const y = (v: number) => (100 * (max - v)) / (max - min);
  const line = (series: number[]) =>
    series
      .map((v, k) =>
        stepped
          ? `${x(k - 0.5)},${y(v)} ${x(k + 0.5)},${y(v)}`
          : `${x(k)},${y(v)}`,
      )
      .join(" ");
  const label = (v: number) =>
    wages ? v : extra || stocks ? points(v) : v + "%";
  const end = Math.min(era?.end ?? n, n);
  const name = climate(years[t], t);
  return (
    <>
      <div className="economyPlot">
        {years.map((row, k) => {
          const key = climate(row, k);
          if (k && key === climate(years[k - 1], k - 1)) return null;
          let last = k + 1;
          while (last < n && climate(years[last], last) === key) last++;
          return (
            <div
              className="economyBand"
              key={k}
              aria-hidden="true"
              style={{
                left: (100 * k) / n + "%",
                width: (100 * (last - k)) / n + "%",
                color: periods[key][1],
              }}
            >
              <b>{periods[key][0]}</b>
            </div>
          );
        })}
        {Array.from(
          { length: 1 + (max - min) / step },
          (_, i) => min + i * step,
        ).map((v) => (
          <div className="economyGrid" key={v} style={{ top: y(v) + "%" }}>
            <span>{label(v)}</span>
          </div>
        ))}
        {years.map(
          (_, k) =>
            (k === n - 1 || (k % 5 === 0 && n - 1 - k >= 4)) && (
              <span
                key={k}
                className="economyTick"
                style={{ left: x(k) + "%" }}
              >
                {yearLabel(k)}
              </span>
            ),
        )}
        {era && end > era.start && (
          <div
            className="economyBracket"
            style={{
              left: (100 * era.start) / n + "%",
              width: (100 * (end - era.start)) / n + "%",
            }}
          />
        )}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline vectorEffect="non-scaling-stroke" points={line(values)} />
          {wages && (
            <polyline vectorEffect="non-scaling-stroke" points={line(wages)} />
          )}
        </svg>
        <div className="economyCursor" style={{ left: x(t) + "%" }}>
          <i style={{ top: y(values[t]) + "%" }} />
          {wages && <i style={{ top: y(wages[t]) + "%" }} />}
        </div>
        <input
          type="range"
          min={yearLabel(0)}
          max={yearLabel(n - 1)}
          value={yearLabel(t)}
          aria-label={tr("Economic year")}
          aria-valuetext={[
            yearLabel(t),
            tr(name),
            tr(metric),
            stocks ? tr(world.sectors[sector]) : "",
            value(metric, years[t], sector),
          ]
            .filter(Boolean)
            .join(" · ")}
          onChange={(e) => pickYear(Number(e.target.value) - yearLabel(0))}
          style={{ paddingInline: 50 / n + "%" }}
        />
      </div>
      <div className="economyKey">
        {Object.entries(periods).map(
          ([key, [symbol, color]]) =>
            (key !== "Launch" || n > HISTORY) && (
              <span key={key}>
                <b style={{ color }}>{symbol}</b> {tr(key)}
              </span>
            ),
        )}
        {era && end > era.start && (
          <span className="economyEraKey">
            {tr(era.name)} · {span(era.start, end)}
          </span>
        )}
      </div>
    </>
  );
}

// A public report can influence the following year, including the first
// year after an era ends. Count each cost shock only when it begins.
function EraEffects({ years, era }: { years: Series; era: PublicEra }) {
  const prices: number[] = [];
  const claims = new Set<number>();
  const markets = new Map<number, number>();
  const end = Math.min(era.end ?? years.length, years.length - 1);
  for (let k = era.start + 1; k <= end; k++) {
    const { driver, pressure } = years[k];
    if (driver === era.name) prices.push(k);
    for (const effect of years[k].developments)
      if (effect.name === era.name) markets.set(effect.sector, effect.shift);
    if (pressure.source === era.name && pressure !== years[k - 1].pressure)
      for (const line of pressure.related) claims.add(line);
  }
  if (!prices.length && !claims.size && !markets.size)
    return (
      <p>
        {tr(
          "Eras can overlap. Prices respond to reports from the previous year.",
        )}
      </p>
    );
  return (
    <p>
      {prices.length > 0 &&
        tr(
          years[prices[0]].risingPressure
            ? "Reports from this era put upward pressure on prices in {0}."
            : "Reports from this era eased price pressure in {0}.",
          prices.map(yearLabel).join(", "),
        )}{" "}
      {claims.size > 0 &&
        tr(
          "This era contributed to higher claims costs on {0}.",
          products([...claims]),
        )}{" "}
      {[...markets].map(([i, shift]) => (
        <span key={i}>
          {tr(
            "Effect on expected annual returns for {0} · {1}.",
            tr(world.sectors[i]),
            shiftPoints(shift),
          )}
        </span>
      ))}
    </p>
  );
}

function EraComparison({
  years,
  era,
  metric,
  sector,
}: Pick<PlotProps, "years" | "metric" | "sector"> & { era: PublicEra }) {
  const end = Math.min(era.end ?? years.length, years.length);
  const start = era.start;
  const before = Math.max(0, start - 3);
  function row(from: number, to: number) {
    const sample = years.slice(from, to);
    const mean = (read: (y: Year) => number) =>
      sample.reduce((sum, y) => sum + read(y), 0) / sample.length;
    return (
      <tr key={from}>
        <th scope="row">{span(from, to)}</th>
        <td>{pct(mean(metrics["Annual inflation"]))}</td>
        <td>{pct(mean(demand))}</td>
        <td>
          {metric === "Sector effect"
            ? shiftPoints(mean((y) => y.returns[sector]))
            : metric === "Bank rate"
              ? decimal(mean(metrics["Bank rate"]), 2) + "%"
              : points(decimal(mean(metrics["Extra claims costs"]), 1))}
        </td>
      </tr>
    );
  }
  return (
    <div className="economyComparison">
      <small>
        {start > 0 && start < end
          ? tr("Before and during the era")
          : tr("Annual averages")}
      </small>
      <h3>{tr(era.name)}</h3>
      {start < end ? (
        <>
          <table aria-label={tr("Before and during the era")}>
            <thead>
              <tr>
                <th>{tr("Years")}</th>
                <th>{tr("Inflation")}</th>
                <th>{tr("Demand")}</th>
                <th>
                  {tr(
                    metric === "Sector effect"
                      ? world.sectors[sector]
                      : metric === "Bank rate"
                        ? "Bank rate"
                        : "Extra costs",
                  )}
                </th>
              </tr>
            </thead>
            <tbody>
              {start > 0 && row(before, start)}
              {row(start, end)}
            </tbody>
          </table>
          <EraEffects years={years} era={era} />
        </>
      ) : (
        <p>{tr("Annual figures pending")}</p>
      )}
    </div>
  );
}

export function EconomicTimeline({
  rep,
  period,
  t,
  pickYear,
  era,
}: Omit<PlotProps, "metric" | "years" | "sector"> & {
  rep: Republic;
  period: number;
}) {
  const years = useMemo(() => economicHistory(rep, period), [rep, period]);
  const [metric, setMetric] = useState<Metric>("Annual inflation");
  const [sector, setSector] = useState(0);
  const year = years[t];
  const name = climate(year, t);
  const { pressure } = year;
  const yearText = yearLabel(t);
  return (
    <div className="economicTimeline">
      <div className="economyHeading">
        <h3>
          {tr("National economy")} <span>{span(0, years.length)}</span>
        </h3>
        <div>
          <button
            aria-label={tr("Previous year")}
            disabled={t === 0}
            onClick={() => pickYear(t - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <b>{yearText}</b>
          <button
            aria-label={tr("Next year")}
            disabled={t === years.length - 1}
            onClick={() => pickYear(t + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div
        className="economyMetrics statRow"
        role="group"
        aria-label={tr("Economic indicator")}
      >
        {(Object.keys(metrics) as Metric[]).map((m) => (
          <button
            key={m}
            aria-pressed={metric === m}
            onClick={() => setMetric(m)}
          >
            {tr(m)} <b>{value(m, year, sector)}</b>
          </button>
        ))}
      </div>
      <div className="economyHint">
        {metric === "Sector effect" ? (
          <>
            <select
              aria-label={tr("Investment sector")}
              value={sector}
              onChange={(e) => setSector(Number(e.target.value))}
            >
              {world.sectors.map((name, i) => (
                <option key={name} value={i}>
                  {tr(name)}
                </option>
              ))}
            </select>{" "}
            {tr(
              "Change in expected annual return from the economy, before daily news and trading.",
            )}
          </>
        ) : metric === "Bank rate" ? (
          tr(
            "The bank targets 2% inflation. Higher rates slow demand and cool prices with a delay.",
          )
        ) : metric === "Prices and wages" ? (
          <>
            <span>{tr("Prices")}</span> <span>{tr("Wages")}</span>{" "}
            {tr(
              "Launch year {0} = 100. Wages follow prices with a delay.",
              yearLabel(HISTORY),
            )}
          </>
        ) : metric === "Extra claims costs" ? (
          tr(
            "Percentage points added to claims costs on the affected products, on top of general inflation.",
          )
        ) : metric === "New business demand" ? (
          tr(
            "Change in demand for new policies compared with normal conditions.",
          )
        ) : (
          tr(
            "Annual change in prices. Select a year on the chart or choose an era to compare.",
          )
        )}
      </div>
      <Plot
        years={years}
        t={t}
        pickYear={pickYear}
        era={era}
        metric={metric}
        sector={sector}
      />
      <div className="economyNotes">
        <div>
          <small>{tr("Economic climate · {0}", yearText)}</small>
          <h3>
            <span style={{ color: periods[name][1] }}>{periods[name][0]}</span>{" "}
            {tr(name)}
            {t !== HISTORY && year.since + HISTORY < t && (
              <em>{tr("since {0}", yearLabel(HISTORY + year.since))}</em>
            )}
          </h3>
          <p>
            <b>{rateDecision(year, t === HISTORY)}</b>
          </p>
          {metric === "Sector effect" && (
            <p className="economyContributions">
              <b>{tr(world.sectors[sector])}</b>
              <span>
                {tr("Climate")} {shiftPoints(year.climateReturns[sector])}
              </span>
              <span>
                {tr("Bank rate")} {shiftPoints(year.bank.returns[sector])}
              </span>
              {year.developments
                .filter((e) => e.sector === sector)
                .map((e) => (
                  <span key={e.name}>
                    {tr(e.name)} {shiftPoints(e.shift)}
                  </span>
                ))}
            </p>
          )}
          {t === HISTORY ? (
            <p>
              {tr(
                "Prices and wages start at 100. Inflation and extra claims costs reset at launch.",
              )}
            </p>
          ) : t === 0 ? (
            <p>
              {tr(
                "This is the first year on record. No earlier employment or price reports are available.",
              )}
            </p>
          ) : (
            <p>
              {year.driver &&
                tr(
                  year.risingPressure
                    ? "Last year’s “{0}” period put upward pressure on prices."
                    : "Last year’s “{0}” period eased price pressure.",
                  tr(year.driver),
                )}{" "}
              {tr(
                "Last year’s average provincial unemployment was {0}.",
                pct(year.unemployment),
              )}
            </p>
          )}
          {pressure.points > 0 && (
            <p>
              <b>{tr("Extra claims costs")}</b> · +{points(pressure.points)} ·{" "}
              {products(pressure.lines)}.{" "}
              {pressure.source &&
                tr(
                  "The “{0}” period contributed to higher claims costs on {1}.",
                  tr(pressure.source),
                  products(pressure.related),
                )}
            </p>
          )}
        </div>
        {era && (
          <EraComparison
            era={era}
            years={years}
            metric={metric}
            sector={sector}
          />
        )}
      </div>
    </div>
  );
}
