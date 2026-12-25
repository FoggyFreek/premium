import { ArrowUpRight } from "lucide-react";
import {
  monthLabel,
  total,
  metricById,
  type Month,
  type Vec,
  type Dim,
} from "../../engine/analytics";
import { translator } from "../../lib/i18n";
import { dimLabels, format } from "./format";
import { reportName } from "./Questions";
const tr = translator("dataRoom");
const value = (id: string, v: Vec) =>
  format(metricById(id).unit, metricById(id).value(v));
type Series = {
  key: string;
  label: string;
  slot: number;
  i: number;
  v: Vec;
};
export function Comparison({
  heat,
  months,
  series,
  summary,
  dim,
  open,
  split,
  scope,
}: {
  heat: boolean;
  months: Month[];
  series: Series[];
  summary: Vec;
  dim: Dim;
  open: (key: string) => void;
  split: Map<Month, Vec[]>;
  scope: number;
}) {
  const columns = [
    "active",
    "earned",
    "claims",
    "frequency",
    "severity",
    "loss",
  ];

  return (
    <>
      <div className="table reportSheet">
        <table>
          <thead>
            <tr>
              <th>{tr(dimLabels[dim])}</th>
              {heat
                ? months.map((m) => (
                    <th key={m.m}>
                      {tr(monthLabel(m.m)) + (m.live ? " ·" : "")}
                    </th>
                  ))
                : columns.map((key) => (
                    <th key={key}>
                      <button onClick={() => open(key)}>
                        {reportName(key)}
                        <ArrowUpRight size={13} />
                      </button>
                    </th>
                  ))}
            </tr>
          </thead>
          <tbody>
            {[...series, { key: "sum", label: "Total", i: -1, v: summary }].map(
              (s) => (
                <tr key={s.key}>
                  <th>{tr(s.label)}</th>
                  {heat
                    ? months.map((m) => {
                        const v =
                          s.key === "sum"
                            ? total(m, scope)
                            : split.get(m)![s.i];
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
                    : columns.map((key) => (
                        <td key={key}>{value(key, s.v)}</td>
                      ))}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      {heat && (
        <div className="heatKey">
          <span>≤ 80%</span>
          <span>80–100%</span>
          <span>{"> 100%"}</span>
        </div>
      )}
    </>
  );
}
