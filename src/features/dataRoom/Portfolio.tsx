import {
  M,
  costs,
  metricById,
  type Month,
  type Vec,
} from "../../engine/analytics";
import { translator } from "../../lib/i18n";
import { money, rounded } from "../../lib/format";
import { format } from "./format";
import { Kpi } from "./Kpi";
const tr = translator("dataRoom");

export function KeyFigures({
  now,
  before,
  months,
  prior,
  scope,
  filtered,
}: {
  now: Vec;
  before: Vec | null;
  months: Month[];
  prior: Month[];
  scope: number;
  filtered: boolean;
}) {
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
  return (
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
  );
}
