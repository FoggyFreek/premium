import { PartnerLogo } from "../../components/Carrier";
import { ChevronRight } from "lucide-react";
import { Help } from "../../components/Help";
import { money, rounded } from "../../lib/format";
import { world } from "../../engine/model";
import {
  PORTFOLIOS,
  M,
  metricById,
  scorecard,
  type Month,
} from "../../engine/analytics";
import { slots } from "./charts";
import { format } from "./format";
import { Box } from "./Box";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function Scorecard({
  all,
  from,
  pick,
  scope,
}: {
  all: Month[];
  from: number;
  pick: (line: number, partner: number) => void;
  scope: number;
}) {
  const { rows, total: sum } = scorecard(all, from);
  const f = metricById("frequency").value,
    s = metricById("severity").value,
    l = metricById("loss").value,
    p = metricById("premium").value;
  const line = (r: (typeof rows)[number], isTotal = false) => {
    const combined = r.v[M.earned]
      ? (100 * (r.v[M.claimed] + r.costs)) / r.v[M.earned]
      : null;
    const active = r.v[M.active];
    const picked =
      !isTotal && (r.partner < 0 ? r.scope === scope : scope === PORTFOLIOS);
    return (
      <tr
        key={r.key}
        className={(isTotal ? "total " : "") + (picked ? "picked" : "")}
      >
        <td>
          {isTotal ? (
            <b>{tr(r.label)}</b>
          ) : (
            <button type="button" onClick={() => pick(r.scope, r.partner)}>
              {r.partner >= 0 && (
                <PartnerLogo name={world.partners[r.partner].name} size={18} />
              )}
              {r.partner < 0 && (
                <i className="swatch" style={{ background: slots[r.scope] }} />
              )}
              {r.partner >= 0
                ? tr(
                    "{0} — {1}",
                    world.partners[r.partner].name,
                    tr(
                      world.partners[r.partner].rival
                        ? world.lines[r.scope]
                        : world.partners[r.partner].product,
                    ),
                  )
                : tr(r.label)}
              <ChevronRight size={13} />
            </button>
          )}
        </td>
        <td>{rounded(active)}</td>
        <td>{money(r.v[M.earned])}</td>
        <td>{format("money", p(r.v))}</td>
        <td>{rounded(r.v[M.claims])}</td>
        <td>{format("freq", f(r.v))}</td>
        <td>
          {r.change === null ? (
            <em>—</em>
          ) : (
            <span
              className={r.change > 15 ? "bad" : r.change < -15 ? "good" : ""}
            >
              {r.change > 0 ? "+" : ""}
              {r.change.toFixed(0)}%
            </span>
          )}
        </td>
        <td>{format("money", s(r.v))}</td>
        <td className={(l(r.v) ?? 0) > 85 ? "bad" : ""}>
          {format("pct", l(r.v))}
        </td>
        <td>{money(r.costs)}</td>
        <td
          className={
            combined !== null && combined > 100
              ? "bad"
              : combined !== null
                ? "good"
                : ""
          }
        >
          {format("pct", combined)}
        </td>
      </tr>
    );
  };
  return (
    <Box title={tr("Portfolio scorecard")} className="scorecard">
      <div className="table pinnedTable">
        <table>
          <thead>
            <tr>
              {[
                "Product",
                "In force",
                "Earned premium",
                "Avg premium",
                "Claims",
                "Claim freq.",
                "Freq. trend",
                "Avg claim",
                "Loss ratio",
                "Costs",
                "Combined",
              ].map((h) => (
                <th key={h}>{tr(h)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => line(r))}
            {rows.length > 0 && line(sum, true)}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>{tr("No policies yet in this period.")}</p>}
      <p className="vizNote">
        {tr(
          "Select a row to filter. For object and peril details, select only one product.",
        )}
        <Help label={tr("scorecard")}>
          {tr(
            "Frequency compares the last 3 months with the previous 12. Partner rows count toward product totals. Commission goes to the partner book and other costs follow policy-days.",
          )}
        </Help>
      </p>
    </Box>
  );
}
