import { useMemo } from "react";
import { M, ALL, metricById, blank } from "../../src/engine/analytics";
import { Scorecard } from "../../src/features/dataRoom/Scorecard";
import { ProductLab } from "../../src/features/dataRoom/ProductLab";
import { Radar } from "../../src/features/dataRoom/Radar";
import { ModuleResults } from "../../src/features/dataRoom/ModuleResults";
import { Kpi } from "../../src/features/dataRoom/Kpi";
import { format } from "../../src/features/dataRoom/format";
import { translator } from "../../src/lib/i18n";
import { company, moduleCompany } from "./sample";

const tr = translator("dataRoom");

function KeyFigures({ data }) {
  const { summary, previous, all, from } = data;
  const cost = (months) => months.reduce((sum, m) => sum + m.c, 0);
  const spend = cost(all.slice(from));
  const prior = previous
    ? cost(all.slice(from - (all.length - from), from))
    : 0;
  const combined = (v, c) =>
    v[M.earned] ? (100 * (v[M.claimed] + c)) / v[M.earned] : null;
  const metrics = [
    "active",
    "earned",
    "claims",
    "frequency",
    "severity",
    "loss",
  ].map(metricById);
  metrics.push(
    { id: "cost", label: "Costs allocated", unit: "money", value: (_, c) => c },
    { id: "combined", label: "Combined ratio", unit: "pct", value: combined },
  );
  return (
    <section
      className="kpis statCards statTiles"
      aria-label={tr("Key figures")}
    >
      {metrics.map((m) => {
        const current = m.value(summary, spend),
          before = previous && m.value(previous, prior);
        return (
          <Kpi
            key={m.id}
            label={tr(m.label)}
            value={format(m.unit, current)}
            delta={
              before && current !== null ? 100 * (current / before - 1) : null
            }
            good={["active", "earned"].includes(m.id) ? "up" : "down"}
          />
        );
      })}
    </section>
  );
}

function Modules({ filters, line, from, label }) {
  const g = useMemo(() => moduleCompany(filters, line), [filters, line]);
  return g ? (
    <ModuleResults g={g} line={line} from={from} label={label} />
  ) : (
    <p>
      {tr(
        "No own-book policies in this selection. Coverage modules only track direct business.",
      )}
    </p>
  );
}

export function Reports({
  id,
  data,
  line,
  filters,
  label,
  focus,
  investigate,
  follow,
  choose,
}) {
  const { all, from } = data;
  if (id === "portfolio")
    return (
      <>
        <KeyFigures data={data} />
        <Scorecard
          all={all}
          from={from}
          scope={filters.product?.length === 1 ? filters.product[0] : ALL}
          pick={(product, partner) =>
            choose({
              ...filters,
              product: [product],
              ...(partner >= 0 && { partner: [partner + 1] }),
            })
          }
        />
      </>
    );
  if (id === "radar")
    return (
      <Radar
        g={company}
        all={all}
        open={(f) => follow(f, "object", "frequency")}
      />
    );
  if (id === "modules")
    return <Modules filters={filters} line={line} from={from} label={label} />;
  return (
    <div className="lab" data-panel={id}>
      <ProductLab
        panel={id}
        g={company}
        line={line}
        all={all}
        months={all.slice(from)}
        focus={focus}
        pick={(f) => investigate(f)}
        investigate={(peril, start, end) =>
          investigate({ ...blank(line), peril }, { from: start, to: end })
        }
      />
    </div>
  );
}
