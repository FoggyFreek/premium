import { LockKeyhole } from "lucide-react";
import { Screen } from "../../lib/screens";
import { Help } from "../../components/Help";
import { money, pct, rounded } from "../../lib/format";
import { go } from "../../stores/game";
import { world, type Game } from "../../engine/model";
import {
  M,
  matrix,
  metricById,
  monthLabel,
  period,
  blank,
  sameFocus,
  type Focus,
  vectors,
  lineTotal,
  type Month,
  type Vec,
} from "../../engine/analytics";
import { featureProject, hasFeature } from "../../engine/systems";
import { perils } from "../../engine/risk";
import { markers } from "./changes";
import { Box } from "./Box";
import { Measures } from "./Measures";
import { Legend, TrendChart } from "./charts";

export function ProductLab({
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
                          {rounded(v[M.claims])} · {v[M.claims] ? money(v[M.claimed] / v[M.claims]) : "—"}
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
          Line total {rounded(lineTotalV[M.claims])} claims over {lineTotalV[M.exposure].toFixed(0)} policy-years.
        </p>
      </Box>
      <Measures g={g} line={line} all={all} />
    </>
  );
}
