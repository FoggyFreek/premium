import { X } from "lucide-react";
import { world } from "../../engine/model";
import { money, pct, rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import {
  ages,
  concentration,
  metrics,
  shareColours,
  smallSample,
  type DemographicData,
  type DemographicFilter,
} from "./demographics";
import { densityRamp } from "./heatmap";
import type { Scope } from "./statistics";

const tr = translator("map");

function sizeLabel(size: number) {
  return size === 1 ? tr("1 person") : tr("{0} people", size);
}

function labels(filter: DemographicFilter) {
  const { metric, line, age, size } = filter;
  switch (metric) {
    case "population":
      return [tr("Residents"), tr("Share of province")];
    case "income":
      return [tr("Total income"), tr("Average income")];
    case "age":
      return [tr("Age {0}", age), tr("Share of households")];
    case "size":
      return [sizeLabel(size), tr("Share of households")];
    case "uninsured":
      return [
        tr("Uninsured · {0}", tr(world.lines[line])),
        tr("Uninsured share"),
      ];
  }
}

function formatValue(value: number, income: boolean, ratio: boolean) {
  if (!Number.isFinite(value)) return "—";
  if (income) return money(value, !ratio);
  return ratio ? pct(value * 100) : rounded(value);
}

export function demographicContext(data: DemographicData, scope: Scope) {
  const { filter } = data;
  const row =
    typeof scope === "number"
      ? data.sites[scope]
      : data.provinces[scope.province];
  const ratio = filter.mode === "concentration";
  const [amount, share] = labels(filter);
  const label = ratio && filter.metric === "income" ? share : amount;
  const value = row.sample
    ? formatValue(
        ratio ? concentration(row) : row.amount,
        filter.metric === "income",
        ratio,
      )
    : tr("No data");
  return [
    label,
    !ratio && row.sample && ["uninsured", "age", "size"].includes(filter.metric)
      ? tr("{0} of {1} sampled", value, rounded(row.sample))
      : value,
    filter.metric !== "population" &&
      smallSample(row.sample) &&
      tr("Small sample"),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function DemographicControls({
  data,
  change,
  close,
}: {
  data: DemographicData;
  change: (filter: DemographicFilter) => void;
  close: () => void;
}) {
  const f = data.filter;
  const { metric, mode } = f;
  const [amount, share] = labels(f);
  const ratio = mode === "concentration" && metric !== "population";
  const options =
    metric === "age"
      ? ages
      : metric === "size"
        ? [1, 2, 3, 4, 5].map(sizeLabel)
        : metric === "uninsured"
          ? world.lines.map((line) => tr(line))
          : [];
  return (
    <div className="timeline demographics">
      <label>
        {tr("Demographics")}
        <select
          value={metric}
          onChange={(e) =>
            change({
              ...f,
              metric: e.target.value as DemographicFilter["metric"],
            })
          }
        >
          {Object.entries(metrics).map(([id, name]) => (
            <option key={id} value={id}>
              {tr(name)}
            </option>
          ))}
        </select>
      </label>
      {options.length > 0 && (
        <label>
          {tr(
            metric === "uninsured"
              ? "Product"
              : metric === "size"
                ? "People"
                : "Age range",
          )}
          <select
            value={
              metric === "age"
                ? ages.indexOf(f.age)
                : metric === "size"
                  ? f.size - 1
                  : f.line
            }
            onChange={(e) => {
              const i = Number(e.target.value);
              change({
                ...f,
                ...(metric === "age"
                  ? { age: ages[i] }
                  : metric === "size"
                    ? { size: i + 1 }
                    : { line: i }),
              });
            }}
          >
            {options.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="modes" role="group" aria-label={tr("Map view")}>
        {(["density", "concentration"] as const).map((mode) => (
          <button
            key={mode}
            className={mode === f.mode ? "on" : ""}
            aria-pressed={mode === f.mode}
            onClick={() => change({ ...f, mode })}
          >
            {tr(mode === "density" ? "Density" : "Concentration")}
          </button>
        ))}
      </div>
      <div className="demographicSummary" aria-live="polite">
        <strong>
          {tr("National")} · {ratio ? share : amount} ·{" "}
          {formatValue(
            ratio ? concentration(data.national) : data.national.amount,
            metric === "income",
            ratio,
          )}
        </strong>
        <span>
          {metric === "population"
            ? tr("Latest published population")
            : metric === "uninsured"
              ? tr(
                  "{0} eligible households in the sample",
                  rounded(data.national.sample),
                )
              : tr("Sample of {0} households", rounded(data.national.sample))}
        </span>
      </div>
      <button
        className="exitDemographics"
        onClick={close}
        title={tr("Return to timeline")}
        aria-label={tr("Return to timeline")}
      >
        <X size={18} />
      </button>
    </div>
  );
}

export function DemographicKey({ data }: { data: DemographicData }) {
  const { filter, min, max } = data;
  const density = filter.mode === "density";
  const income = filter.metric === "income";
  const [amount, share] = labels(filter);
  return (
    <>
      <div className="densityKey">
        <strong>{density ? amount : share}</strong>
        {data.national.sample === 0 ? (
          <span>{tr("No data")}</span>
        ) : density ? (
          <>
            <span>{tr("Low")}</span>
            <div
              style={{ background: `linear-gradient(90deg, ${densityRamp})` }}
            />
            <span>{tr("High")}</span>
          </>
        ) : (
          <section className="shareKey">
            {(min === max ? [shareColours[2]] : shareColours).map(
              (color, i) => {
                const step = i / (shareColours.length - 1);
                const fraction =
                  filter.metric === "population" ? step ** 2 : step;
                return (
                  <span key={color}>
                    <i style={{ background: color }} />
                    {formatValue(min + fraction * (max - min), income, true)}
                  </span>
                );
              },
            )}
          </section>
        )}
      </div>
      {filter.metric === "uninsured" && (
        <div className="sampleNote">
          {tr("Only eligible households with this main product count.")}
        </div>
      )}
      {!density && data.sites.some((row) => smallSample(row.sample)) && (
        <div className="sampleNote">
          {tr("Small halos mark fewer than 10 households.")}
        </div>
      )}
      {data.sites.some((row) => !row.sample) && (
        <div className="sampleNote">
          {tr("No sample for some settlements.")}
        </div>
      )}
    </>
  );
}

export function DemographicReading({
  data,
  scope,
}: {
  data: DemographicData;
  scope: Scope;
}) {
  const { filter } = data;
  const province = typeof scope !== "number";
  const row = province ? data.provinces[scope.province] : data.sites[scope];
  const income = filter.metric === "income";
  const population = filter.metric === "population";
  const [amount, share] = labels(filter);
  return (
    <dl className="siteStats demographicReading" data-mode={filter.mode}>
      <dt>{amount}</dt>
      <dd>
        {row.sample ? formatValue(row.amount, income, false) : tr("No data")}
      </dd>
      <dt>{population && province ? tr("Share of country") : share}</dt>
      <dd>{formatValue(concentration(row), income, true)}</dd>
      {!population && (
        <>
          <dt>
            {tr(
              filter.metric === "uninsured"
                ? "Eligible sample"
                : "Households sampled",
            )}
          </dt>
          <dd>
            {smallSample(row.sample) && (
              <span className="sampleWarning">{tr("Small sample")} · </span>
            )}
            {rounded(row.sample)}
          </dd>
        </>
      )}
    </dl>
  );
}
